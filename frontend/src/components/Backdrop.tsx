import { useEffect, useRef } from 'react';

const VERTEX_SHADER = 'attribute vec2 p;void main(){gl_Position=vec4(p,0,1);}';
const FRAGMENT_SHADER = `precision highp float;
uniform vec2 r;
uniform float t;
uniform vec3 c1,c2,c3,c4;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*n(p);p=p*2.02+vec2(1.7,9.2);a*=.5;}return v;}
void main(){
  vec2 uv=gl_FragCoord.xy/r;
  vec2 p=uv*vec2(r.x/r.y,1.)*1.6;
  float T=t*.025;
  vec2 q=vec2(fbm(p+T),fbm(p+vec2(5.2,1.3)-T));
  float f=fbm(p+2.2*q+vec2(T*1.5,-T));
  vec3 col=mix(c1,c2,smoothstep(.25,.75,f));
  col=mix(col,c3,smoothstep(.55,.95,f*q.x*1.6)*.75);
  col=mix(col,c4,smoothstep(.7,1.,q.y*f*1.5)*.35);
  col=mix(c1,col,smoothstep(1.15,.2,length(uv-vec2(.35,.9))*1.1)*.9+.1);
  gl_FragColor=vec4(col,1.);
}`;

const SCALE = 0.33;

function readPalette(): [number[], number[], number[], number[]] {
  const s = getComputedStyle(document.documentElement);
  const parse = (k: string) => s.getPropertyValue(k).split(',').map((v) => Number(v.trim()) || 0);
  return [parse('--c1'), parse('--c2'), parse('--c3'), parse('--c4')];
}

export function Backdrop() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Clear-glass lens under fine pointer for .glass surfaces (excluding [data-still])
  useEffect(() => {
    if (
      !window.matchMedia('(hover: hover) and (pointer: fine)').matches ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }
    let current: HTMLElement | null = null;
    const clear = () => {
      if (!current) return;
      current.removeAttribute('data-lit');
      current = null;
    };
    const onMove = (e: PointerEvent) => {
      const el = (e.target as Element | null)?.closest<HTMLElement>('.glass:not([data-still])') ?? null;
      if (el !== current) {
        clear();
        if (!el) return;
        current = el;
        el.setAttribute('data-lit', '');
      }
      if (!el) return;
      const rect = el.getBoundingClientRect();
      el.style.setProperty('--mx', `${e.clientX - rect.left}px`);
      el.style.setProperty('--my', `${e.clientY - rect.top}px`);
    };
    document.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerleave', clear);
    window.addEventListener('blur', clear);
    return () => {
      clear();
      document.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerleave', clear);
      window.removeEventListener('blur', clear);
    };
  }, []);

  // WebGL fbm lilac light shader at 1/3 resolution, ~30fps, static on reduced-motion
  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return;
    const gl = cv.getContext('webgl');
    if (!gl) return;

    const compile = (type: number, src: string) => {
      const sh = gl.createShader(type);
      if (!sh) return null;
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      return sh;
    };

    const vs = compile(gl.VERTEX_SHADER, VERTEX_SHADER);
    const fs = compile(gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
    const pr = gl.createProgram();
    if (!vs || !fs || !pr) return;

    gl.attachShader(pr, vs);
    gl.attachShader(pr, fs);
    gl.linkProgram(pr);
    gl.useProgram(pr);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(pr, 'p');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    const uniforms = {
      r: gl.getUniformLocation(pr, 'r'),
      t: gl.getUniformLocation(pr, 't'),
      c1: gl.getUniformLocation(pr, 'c1'),
      c2: gl.getUniformLocation(pr, 'c2'),
      c3: gl.getUniformLocation(pr, 'c3'),
      c4: gl.getUniformLocation(pr, 'c4'),
    };

    let cols = readPalette();
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let rafId = 0;
    let last = 0;

    const draw = (timeSec: number) => {
      gl.uniform2f(uniforms.r, cv.width, cv.height);
      gl.uniform1f(uniforms.t, timeSec);
      gl.uniform3fv(uniforms.c1, cols[0]);
      gl.uniform3fv(uniforms.c2, cols[1]);
      gl.uniform3fv(uniforms.c3, cols[2]);
      gl.uniform3fv(uniforms.c4, cols[3]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };

    const resize = () => {
      const w = cv.clientWidth || window.innerWidth;
      const h = cv.clientHeight || window.innerHeight;
      cv.width = Math.max(1, Math.floor(w * SCALE));
      cv.height = Math.max(1, Math.floor(h * SCALE));
      gl.viewport(0, 0, cv.width, cv.height);
      if (still) draw(20);
    };

    resize();
    window.addEventListener('resize', resize);
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    ro?.observe(cv);

    const observer = new MutationObserver(() => {
      cols = readPalette();
      if (still) draw(20);
    });
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

    const onVisibility = () => {
      last = 0;
    };
    document.addEventListener('visibilitychange', onVisibility);

    if (still) {
      draw(20);
    } else {
      const frame = (ms: number) => {
        rafId = requestAnimationFrame(frame);
        if (ms - last < 33) return;
        last = ms;
        draw(ms / 1000 + 20);
      };
      rafId = requestAnimationFrame(frame);
    }

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      ro?.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      observer.disconnect();
    };
  }, []);

  return (
    <>
      <canvas
        ref={canvasRef}
        id="fx"
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 h-full w-full"
        style={{ opacity: 'var(--int)' }}
      />
      <div className="grain" aria-hidden="true" />
    </>
  );
}
