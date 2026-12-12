import { useT, useLang, locale } from '../../lib/i18n';
import { useState } from 'react';
import type { SoundSnapshot } from '@rr/shared/types';
import { Card } from '../../components/Card';
import { fmtCompact } from '../../components/format';

interface Props {
  sounds: SoundSnapshot[];
  currentArtist?: string;
  onSelectSound?: (soundId: string) => void;
}

const W = 800;
const H = 300;
const PAD = { top: 24, right: 32, bottom: 42, left: 56 };
const INNER_W = W - PAD.left - PAD.right;
const INNER_H = H - PAD.top - PAD.bottom;

function pct24h(s: SoundSnapshot): number {
  return s.uses > 0 ? (s.delta24h / s.uses) * 100 : 0;
}

export function SoundMap({ sounds, currentArtist, onSelectSound }: Props) {
  const [lang] = useLang();
  const fmtNumber = (n: number) => new Intl.NumberFormat(locale(lang)).format(Math.round(n));
  const fmtCompact = (n: number) => new Intl.NumberFormat(locale(lang), { notation: 'compact', maximumFractionDigits: 1 }).format(n);

  const t = useT();
  const [activeId, setActiveId] = useState<string | null>(null);

  if (sounds.length === 0) return null;

  const logVals = sounds.map((s) => Math.log10(Math.max(1, s.uses)));
  const minLogRaw = Math.min(...logVals);
  const maxLogRaw = Math.max(...logVals);
  const logSpan = Math.max(0.5, maxLogRaw - minLogRaw);
  const minLog = minLogRaw - logSpan * 0.12;
  const maxLog = maxLogRaw + logSpan * 0.12;

  const pctVals = sounds.map(pct24h);
  const minPctRaw = Math.min(0, ...pctVals);
  const maxPctRaw = Math.max(5, ...pctVals);
  const pctSpan = Math.max(5, maxPctRaw - minPctRaw);
  const minPct = minPctRaw - pctSpan * 0.15;
  const maxPct = maxPctRaw + pctSpan * 0.15;

  const maxAbsDelta = Math.max(1, ...sounds.map((s) => Math.abs(s.delta24h)));

  const xScale = (uses: number) => {
    const lv = Math.log10(Math.max(1, uses));
    return PAD.left + ((lv - minLog) / (maxLog - minLog)) * INNER_W;
  };
  const yScale = (pct: number) => {
    return PAD.top + INNER_H - ((pct - minPct) / (maxPct - minPct)) * INNER_H;
  };
  const rScale = (delta: number) => {
    const norm = Math.sqrt(Math.abs(delta) / maxAbsDelta);
    return 8 + norm * 20;
  };

  const xTicks = [0, 1, 2, 3, 4].map((i) => {
    const lv = minLog + (i / 4) * (maxLog - minLog);
    return { lv, val: Math.round(10 ** lv), x: PAD.left + (i / 4) * INNER_W };
  });

  const yTicks = [0, 1, 2, 3, 4].map((i) => {
    const val = minPct + (i / 4) * (maxPct - minPct);
    return { val, y: PAD.top + INNER_H - (i / 4) * INNER_H };
  });

  const isCurrent = (artist: string) =>
    Boolean(currentArtist && artist.trim().toLowerCase() === currentArtist.trim().toLowerCase());

  const points = sounds
    .map((sound) => {
      const pct = pct24h(sound);
      return {
        sound,
        pct,
        cx: xScale(sound.uses),
        cy: yScale(pct),
        r: rScale(sound.delta24h),
        mine: isCurrent(sound.artist),
      };
    })
    .sort((a, b) => b.r - a.r);

  const active = points.find((p) => p.sound.id === activeId) ?? null;
  const zeroY = minPct < 0 && maxPct > 0 ? yScale(0) : null;

  return (
    <Card
      title={t("radar.soundMap")}
      actions={
        <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--fg-2)]">
          {currentArtist && (
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[var(--acc)]" />
              {currentArtist}
            </span>
          )}
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[var(--fg-2)] opacity-60" />
            {t("radar.otherSounds")}
          </span>
          <span className="text-[var(--fg-3)]">{t("radar.size24hDelta")}</span>
        </div>
      }
    >
      <div className="relative">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="h-auto w-full select-none overflow-visible"
          role="img"
          aria-label={t("radar.bubbleChartOfSoundsByTotal")}
        >
          {/* Horizontal grid + Y ticks */}
          {yTicks.map((t, i) => (
            <g key={i}>
              <line
                x1={PAD.left}
                x2={W - PAD.right}
                y1={t.y}
                y2={t.y}
                stroke="var(--edge)"
                strokeDasharray="3 4"
              />
              <text
                x={PAD.left - 8}
                y={t.y + 4}
                textAnchor="end"
                fontSize="11"
                fill="var(--fg-3)"
                className="font-mono tabular-nums"
              >
                {t.val >= 0 ? `+${Math.round(t.val)}%` : `${Math.round(t.val)}%`}
              </text>
            </g>
          ))}

          {/* Zero baseline */}
          {zeroY !== null && (
            <line
              x1={PAD.left}
              x2={W - PAD.right}
              y1={zeroY}
              y2={zeroY}
              stroke="var(--fg-3)"
              strokeOpacity={0.5}
              strokeWidth={1}
            />
          )}

          {/* Vertical grid + X ticks */}
          {xTicks.map((t, i) => (
            <g key={i}>
              <line
                x1={t.x}
                x2={t.x}
                y1={PAD.top}
                y2={H - PAD.bottom}
                stroke="var(--edge)"
                strokeOpacity={0.6}
                strokeDasharray="3 4"
              />
              <text
                x={t.x}
                y={H - PAD.bottom + 16}
                textAnchor="middle"
                fontSize="11"
                fill="var(--fg-3)"
                className="font-mono tabular-nums"
              >
                {fmtCompact(t.val)}
              </text>
            </g>
          ))}

          {/* Axis labels */}
          <text
            x={PAD.left + INNER_W / 2}
            y={H - 6}
            textAnchor="middle"
            fontSize="11"
            fill="var(--fg-2)"
          >
            {t("radar.totalUsesLog")}
          </text>
          <text
            x={14}
            y={PAD.top + INNER_H / 2}
            textAnchor="middle"
            fontSize="11"
            fill="var(--fg-2)"
            transform={`rotate(-90 14 ${PAD.top + INNER_H / 2})`}
          >
            {t("radar.24hGrowth")}
          </text>

          {/* Bubbles */}
          {points.map((p) => {
            const hovered = activeId === p.sound.id;
            const color = p.mine ? 'var(--acc)' : 'var(--fg-2)';
            return (
              <g
                key={p.sound.id}
                tabIndex={0}
                role="button"
                aria-label={t("radar.point", { name: p.sound.soundName, artist: p.sound.artist, uses: fmtNumber(p.sound.uses), percent: `${p.pct >= 0 ? '+' : ''}${Math.round(p.pct)}` })}
                className="cursor-pointer"
                onMouseEnter={() => setActiveId(p.sound.id)}
                onMouseLeave={() => setActiveId((id) => (id === p.sound.id ? null : id))}
                onFocus={() => setActiveId(p.sound.id)}
                onBlur={() => setActiveId((id) => (id === p.sound.id ? null : id))}
                onClick={() => onSelectSound?.(p.sound.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectSound?.(p.sound.id);
                  }
                }}
              >
                <circle
                  cx={p.cx}
                  cy={p.cy}
                  r={hovered ? p.r + 2 : p.r}
                  fill={color}
                  fillOpacity={p.mine ? (hovered ? 0.55 : 0.34) : hovered ? 0.42 : 0.2}
                  stroke={color}
                  strokeWidth={hovered ? 2.5 : p.mine ? 2 : 1.5}
                  className="transition-all duration-150"
                />
              </g>
            );
          })}
        </svg>

        {active && (
          <div
            role="tooltip"
            className="pointer-events-none absolute z-10 w-52 -translate-x-1/2 -translate-y-full rounded-xl border border-[var(--edge)] px-3 py-2 text-xs shadow-lg backdrop-blur-md"
            style={{
              backgroundColor: 'rgb(var(--surface) / 0.96)',
              color: 'var(--fg)',
              left: `${Math.min(84, Math.max(16, (active.cx / W) * 100))}%`,
              top: `${Math.max(12, ((active.cy - active.r - 8) / H) * 100)}%`,
            }}
          >
            <div className="truncate font-semibold">{active.sound.soundName}</div>
            <div className="truncate text-[var(--fg-2)]">{active.sound.artist}</div>
            <div className="mt-1.5 flex items-center justify-between gap-2 font-mono tabular-nums">
              <span>{fmtNumber(active.sound.uses)} {t("radar.uses")}</span>
              <span
                className={
                  active.sound.delta24h >= 0
                    ? 'text-emerald-400 [[data-theme=light]_&]:text-emerald-700'
                    : 'text-rose-400 [[data-theme=light]_&]:text-rose-700'
                }
              >
                {active.sound.delta24h >= 0 ? '+' : '−'}
                {fmtNumber(Math.abs(active.sound.delta24h))} ({active.pct >= 0 ? '+' : ''}
                {Math.round(active.pct)}%)
              </span>
            </div>
          </div>
        )}
      </div>
    </Card>
  );
}
