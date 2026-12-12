import { useT, useLang, locale } from '../../lib/i18n';
import { useRef, useState } from 'react';
import { Check, Film, ImageIcon, PartyPopper, Upload } from 'lucide-react';
import { Badge } from '../../components/Badge';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { cx } from '../../components/cx';

/** Live show the QR at the venue points to. Release/show data is demo copy (PLAN §1 P2). */
const SHOW = { title: 'Neon Hearts — Live in Bucharest', artist: 'Mara Vane', date: '2026-12-21T12:00:00', venue: 'Arenele Romane' };
const MAX_MB = 200;

const fmtSize = (bytes: number, lang: ReturnType<typeof useLang>[0]) => bytes >= 1024 * 1024 ? `${new Intl.NumberFormat(locale(lang), { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(bytes / (1024 * 1024))} MB` : `${new Intl.NumberFormat(locale(lang)).format(Math.max(1, Math.round(bytes / 1024)))} KB`;

function fileProblem(file: File, t: ReturnType<typeof useT>, lang: ReturnType<typeof useLang>[0]): string | null {
  if (!file.type.startsWith('video/') && !file.type.startsWith('image/')) return t('drop.typeError');
  if (file.size > MAX_MB * 1024 * 1024) return t('drop.sizeError', { size: fmtSize(file.size, lang), max: MAX_MB });
  return null;
}

export function DropPage() {
  const t = useT();
  const [lang] = useLang();
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [handle, setHandle] = useState('');
  const [consent, setConsent] = useState(false);
  const [touched, setTouched] = useState(false);
  const [poolCount, setPoolCount] = useState(0);

  const problem = file ? fileProblem(file, t, lang) : null;
  const ready = Boolean(file) && !problem && consent;
  const isVideo = file?.type.startsWith('video/') ?? false;

  const poolLine = poolCount === 0 ? t('drop.poolEmpty') : t(poolCount === 1 ? 'drop.poolOne' : 'drop.poolMany', { count: poolCount });

  const pick = (picked: File | null) => {
    setTouched(true);
    if (preview) URL.revokeObjectURL(preview);
    setFile(picked);
    setPreview(picked && picked.type.startsWith('image/') ? URL.createObjectURL(picked) : null);
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (!ready) return;
    // Demo: the file stays on the device; the show pool is the campaign's UGC intake.
    setPoolCount((n) => n + 1);
    setFile(null);
    setPreview(null);
    setHandle('');
    setConsent(false);
    setTouched(false);
  };

  return (
    <div className="space-y-4">
      <div>
        <Badge tone="brand">{t('drop.live')}</Badge>
        <h1 className="mt-2 text-2xl font-semibold leading-tight">{SHOW.title}</h1>
        <p className="text-sm text-ink-muted">
          {SHOW.venue} · {new Date(SHOW.date).toLocaleDateString(locale(lang), { day: 'numeric', month: 'short' })}
        </p>
      </div>

      <Card>
        <p className="text-sm">
          {t('drop.intro')}
        </p>
        <p className="mt-3 text-xs text-ink-muted">{poolLine}</p>
      </Card>

      {poolCount > 0 && (
        <div className="glass flex items-center gap-2.5 rounded-[16px] border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-400 [[data-theme=light]_&]:text-emerald-700">
          <PartyPopper className="h-4 w-4 shrink-0" />
          <span>{t('drop.received')}</span>
        </div>
      )}

      <form onSubmit={submit} className="space-y-3">
        <Card title={t('drop.clip')}>
          <input
            ref={inputRef}
            type="file"
            accept="video/*,image/*"
            className="hidden"
            onChange={(e) => pick(e.target.files?.[0] ?? null)}
          />
          {file ? (
            <div className="space-y-3">
              <div className="flex items-center gap-3">
                {preview ? (
                  <img src={preview} alt="" className="h-14 w-14 rounded object-cover" />
                ) : (
                  <div className="flex h-14 w-14 items-center justify-center rounded bg-brand-soft text-brand">
                    {isVideo ? <Film className="h-5 w-5" /> : <ImageIcon className="h-5 w-5" />}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium">{file.name}</div>
                  <div className="text-xs text-ink-muted">{fmtSize(file.size, lang)}</div>
                </div>
                <Button type="button" variant="ghost" onClick={() => pick(null)} className="h-11 px-3 text-sm">
                  {t('drop.change')}
                </Button>
              </div>
              {problem && <p className="text-sm text-rose-400 [[data-theme=light]_&]:text-rose-700">{problem}</p>}
            </div>
          ) : (
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="flex min-h-[120px] w-full flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-[var(--edge)] bg-[var(--glass-2)] px-4 py-8 text-sm text-[var(--fg-2)] transition-colors hover:bg-[var(--row-hover)] hover:text-[var(--fg)]"
            >
              <Upload className="h-5 w-5 text-[var(--acc)]" />
              {t('drop.pick')}
              <span className="text-xs text-[var(--fg-3)]">{t('drop.under', { max: MAX_MB })}</span>
            </button>
          )}
          {touched && !file && <p className="mt-2 text-sm text-rose-400 [[data-theme=light]_&]:text-rose-700">{t('drop.choose')}</p>}
        </Card>

        <Card title={t('drop.credit')}>
          <label className="block text-xs font-medium text-[var(--fg-2)]" htmlFor="handle">
            {t('drop.name')}
          </label>
          <input
            id="handle"
            value={handle}
            onChange={(e) => setHandle(e.target.value)}
            autoComplete="off"
            placeholder={t('drop.handlePlaceholder')}
            className="mt-1.5 h-11 w-full rounded-xl border border-[var(--line-glass)] bg-[var(--glass-2)] px-3 text-sm text-[var(--fg)] placeholder:text-[var(--fg-3)] focus:border-[var(--acc)] focus:outline-none"
          />
          <p className="mt-2 text-xs text-[var(--fg-2)]">{t('drop.creditDesc')}</p>
        </Card>

        <Card title={t('drop.permission')}>
          <label className="flex min-h-[44px] cursor-pointer items-start gap-3 text-sm text-[var(--fg)]">
            <input
              type="checkbox"
              checked={consent}
              onChange={(e) => setConsent(e.target.checked)}
              className="mt-0.5 h-5 w-5 shrink-0 rounded border-[var(--line-glass)] accent-[var(--acc)]"
            />
            <span>
              {t('drop.permissionText', { artist: SHOW.artist })}
            </span>
          </label>
          {touched && !consent && <p className="mt-2 text-sm text-rose-400 [[data-theme=light]_&]:text-rose-700">{t('drop.permissionError')}</p>}
        </Card>

        <Button type="submit" disabled={touched && !ready} className={cx('h-11 w-full', !ready && 'opacity-90')}>
          <Check className="h-4 w-4" /> {t('drop.submit')}
        </Button>
        <p className="pb-4 text-center text-xs text-ink-muted">
          {t('drop.demo')}
        </p>
      </form>
    </div>
  );
}
