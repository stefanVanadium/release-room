import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';

/** Preloads primary Geist latin woff2 fonts in production HTML to avoid webfont swap CLS. */
function preloadPrimaryFonts(): Plugin {
  return {
    name: 'preload-primary-fonts',
    transformIndexHtml: {
      order: 'post',
      handler(html, ctx) {
        if (!ctx.bundle) return html;
        const fonts = Object.keys(ctx.bundle).filter((name) =>
          /geist-latin-(400|500)-normal-.*\.woff2$/.test(name),
        );
        if (fonts.length === 0) return html;
        return {
          html,
          tags: fonts.map((href) => ({
            tag: 'link',
            attrs: { rel: 'preload', as: 'font', type: 'font/woff2', crossorigin: '', href: `/${href}` },
            injectTo: 'head' as const,
          })),
        };
      },
    },
  };
}

export default defineConfig({
  plugins: [react(), preloadPrimaryFonts()],
  server: {
    host: '0.0.0.0',
    port: 5173,
    strictPort: true,
    proxy: { '/api': 'http://localhost:3001' },
  },
});
