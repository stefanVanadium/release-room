import { useMemo, useRef, useState } from 'react';
import { Check, Film, ImageIcon, PartyPopper, Upload } from 'lucide-react';
import { Badge } from '../../components/Badge';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { cx } from '../../components/cx';

/** Live show the QR at the venue points to. Release/show data is demo copy (PLAN §1 P2). */
const SHOW = { title: 'Neon Hearts — Live in Bucharest', artist: 'Mara Vane', date: '21 Dec', venue: 'Arenele Romane' };
const MAX_MB = 200;

const fmtSize = (bytes: number) => (bytes >= 1024 * 1024 ? `${(bytes / (1024 * 1024)).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);

function fileProblem(file: File): string | null {
  if (!file.type.startsWith('video/') && !file.type.startsWith('image/')) return 'Only video or photo clips work here.';
  if (file.size > MAX_MB * 1024 * 1024) return `That file is ${fmtSize(file.size)} — keep it under ${MAX_MB} MB.`;
  return null;
}

export function DropPage() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [handle, setHandle] = useState('');
  const [consent, setConsent] = useState(false);
  const [touched, setTouched] = useState(false);
  const [poolCount, setPoolCount] = useState(0);

  const problem = file ? fileProblem(file) : null;
  const ready = Boolean(file) && !problem && consent;
  const isVideo = file?.type.startsWith('video/') ?? false;

  const poolLine = useMemo(
    () => (poolCount === 0 ? 'No clips from this show yet — be the first.' : `${poolCount} ${poolCount === 1 ? 'clip' : 'clips'} from tonight's show already in the pool.`),
    [poolCount],
  );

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
    <div className="mx-auto flex min-h-screen max-w-md flex-col bg-canvas">
      <header className="flex h-row items-center gap-2 border-b border-line bg-white px-4 font-semibold">
        <span className="h-3 w-3 rounded-sm bg-brand" /> Release Room
      </header>

      <main className="flex-1 space-y-4 p-4">
        <div>
          <Badge tone="brand">Live drop</Badge>
          <h1 className="mt-2 text-lg font-semibold leading-tight">{SHOW.title}</h1>
          <p className="text-sm text-ink-muted">
            {SHOW.venue} · {SHOW.date}
          </p>
        </div>

        <Card>
          <p className="text-sm">
            You were in the room. Drop the clip you filmed and it goes straight into tonight's pool for the
            official edit — no app, no account.
          </p>
          <p className="mt-3 text-xs text-ink-muted">{poolLine}</p>
        </Card>

        {poolCount > 0 && (
          <div className="flex items-center gap-2 rounded border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-900">
            <PartyPopper className="h-4 w-4 shrink-0" />
            <span>Got it — your clip is in the pool.</span>
          </div>
        )}

        <form onSubmit={submit} className="space-y-3">
          <Card title="Your clip">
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
                    <div className="text-xs text-ink-muted">{fmtSize(file.size)}</div>
                  </div>
                  <Button type="button" variant="ghost" onClick={() => pick(null)} className="h-9 px-2 text-xs">
                    Change
                  </Button>
                </div>
                {problem && <p className="text-sm text-red-700">{problem}</p>}
              </div>
            ) : (
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                className="flex w-full flex-col items-center gap-2 rounded border border-dashed border-line bg-white px-4 py-8 text-sm text-ink-muted hover:bg-canvas"
              >
                <Upload className="h-5 w-5" />
                Pick a video or photo from your phone
                <span className="text-xs">under {MAX_MB} MB</span>
              </button>
            )}
            {touched && !file && <p className="mt-2 text-sm text-red-700">Choose the clip first.</p>}
          </Card>

          <Card title="Credit (optional)">
            <label className="block text-xs font-medium uppercase tracking-wide text-ink-muted" htmlFor="handle">
              Your @ or name
            </label>
            <input
              id="handle"
              value={handle}
              onChange={(e) => setHandle(e.target.value)}
              autoComplete="off"
              placeholder="@yourname"
              className="mt-1 h-11 w-full rounded border border-line bg-white px-3 text-sm"
            />
            <p className="mt-2 text-xs text-ink-muted">So the team can credit you if your clip makes the edit.</p>
          </Card>

          <Card title="Permission">
            <label className="flex cursor-pointer items-start gap-3 text-sm">
              <input
                type="checkbox"
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
                className="mt-0.5 h-5 w-5 shrink-0 rounded border-line accent-[#0a5fd8]"
              />
              <span>
                I filmed this and I let {SHOW.artist} and the label use it for marketing, on socials and in the
                official edit. Non-exclusive, no payment.
              </span>
            </label>
            {touched && !consent && <p className="mt-2 text-sm text-red-700">We need your permission to use the clip.</p>}
          </Card>

          <Button type="submit" disabled={touched && !ready} className={cx('h-11 w-full', !ready && 'opacity-90')}>
            <Check className="h-4 w-4" /> Drop my clip
          </Button>
          <p className="pb-4 text-center text-xs text-ink-muted">
            Demo: the file stays on this device — the show pool is simulated.
          </p>
        </form>
      </main>
    </div>
  );
}
