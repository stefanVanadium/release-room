import { useEffect, useState, type ReactNode } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { ArrowLeft, ArrowRight, Check } from 'lucide-react';
import type { PlatformRate } from '@rr/shared/types';
import { useBounties, useCreateBounty, useHooks, useRelease } from '../../../api';
import { Button } from '../../../components/Button';
import { Card } from '../../../components/Card';
import { EmptyState } from '../../../components/EmptyState';
import { ErrorState } from '../../../components/ErrorState';
import { Skeleton } from '../../../components/Skeleton';
import { cx } from '../../../components/cx';
import { fmtMoney, fmtNumber, fmtWindow } from '../../../components/format';
import {
  DEFAULT_RATES, PLATFORM_LABEL, RULE_PRESETS, minPayout, validPlatformRow,
} from './fields';

const STEPS = ['Model', 'Details', 'Platforms', 'Rules', 'Budget'] as const;
const MIN_BUDGET = 50;
const DAY = 24 * 60 * 60 * 1000;

type Model = 'cpm' | 'target-view';

export function BountyNewPage() {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const step = Math.min(5, Math.max(1, Number(params.get('step')) || 1));

  const release = useRelease();
  const hooks = useHooks();
  const create = useCreateBounty();

  const [model, setModel] = useState<Model>('cpm');
  const [title, setTitle] = useState('');
  const [brief, setBrief] = useState('');
  const [platforms, setPlatforms] = useState<PlatformRate[]>(() => DEFAULT_RATES.map((r) => ({ ...r })));
  const [enabled, setEnabled] = useState<Record<string, boolean>>({ tiktok: true, instagram: false, youtube: false });
  const [rules, setRules] = useState<string[]>([]);
  const [customRule, setCustomRule] = useState('');
  const [budget, setBudget] = useState(1000);
  const [clipperCount, setClipperCount] = useState(30);
  const [startDate, setStartDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [endDate, setEndDate] = useState(() => new Date(Date.now() + 14 * DAY).toISOString().slice(0, 10));
  const [submitError, setSubmitError] = useState<string | null>(null);

  const chosen = hooks.data?.find((h) => h.chosen);

  useEffect(() => {
    if (!chosen) return;
    const track = release.data?.title ?? 'Release';
    const windowStr = fmtWindow(chosen.startSec, chosen.endSec);
    setTitle((prev) => (prev ? prev : `${track} — ${chosen.label} ${windowStr}`));
    setBrief((prev) =>
      prev
        ? prev
        : `Use the official sound (${chosen.label}, ${windowStr}) around "${chosen.lyricLine}". Original vertical clip, official audio required.`,
    );
  }, [chosen, release.data?.title]);

  const go = (next: number) => setParams({ step: String(next) });

  if (hooks.isLoading) return <Skeleton className="h-64" />;
  if (hooks.isError) return <ErrorState message={hooks.error.message} onRetry={() => hooks.refetch()} />;

  if (!chosen) {
    return (
      <div className="space-y-4">
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">New bounty</h1>
        <EmptyState
          title="Choose a hook first"
          description="Every bounty is built around the hook you picked. Pick one in Hook Studio, then come back."
          action={<Link to="/hooks" className="inline-flex h-control items-center justify-center rounded-full bg-[var(--acc)] px-4 text-sm font-medium text-[var(--onacc)] transition hover:brightness-105">Go to Hook Studio</Link>}
        />
      </div>
    );
  }

  const activePlatforms = platforms.filter((p) => enabled[p.platform]);
  const maxPayout = Math.max(0, ...activePlatforms.map((p) => p.maxPayout));
  const maxBudget = maxPayout * clipperCount;
  const totalMin = activePlatforms.reduce((sum, p) => sum + minPayout(p), 0);
  // No views in the contract for a not-yet-run bounty; use a neutral mock like the seed does.
  const avgViews = 12000;
  const clipCapacity = activePlatforms.length
    ? activePlatforms.reduce((sum, p) => sum + budget / ((p.minViews / 1000) * p.ratePer1k), 0) / activePlatforms.length
    : 0;

  const stepError = ((): string | null => {
    if (step === 2 && (title.trim().length < 3 || title.trim().length > 80)) return 'Title must be 3–80 characters.';
    if (step === 2 && (brief.trim().length < 10 || brief.trim().length > 400)) return 'Brief must be 10–400 characters.';
    if (step === 3 && activePlatforms.length === 0) return 'Enable at least one platform.';
    if (step === 3 && !activePlatforms.every(validPlatformRow)) return 'Rate $0.5–10 /1k, min views > 0, max payout ≥ $1.';
    if (step === 4 && rules.length > 6) return 'At most 6 rules.';
    if (step === 5 && (!startDate || !endDate || endDate < startDate)) return 'Choose a start date and an end date on or after it.';
    if (step === 5 && budget < MIN_BUDGET) return `Budget must be at least $${MIN_BUDGET}.`;
    if (step === 5 && budget < maxPayout) return 'Budget must cover the largest max payout.';
    if (step === 5 && activePlatforms.length > 0 && budget < totalMin) return 'Budget must cover the cheapest approval per platform.';
    return null;
  })();

  const updatePlatform = (platform: PlatformRate['platform'], patch: Partial<PlatformRate>) =>
    setPlatforms((rows) => rows.map((r) => (r.platform === platform ? { ...r, ...patch } : r)));

  const toggleRule = (rule: string) =>
    setRules((rs) => (rs.includes(rule) ? rs.filter((r) => r !== rule) : rs.length < 6 ? [...rs, rule] : rs));

  const submit = () => {
    if (stepError || !release.data) return;
    setSubmitError(null);
    const body = {
      releaseId: release.data.id,
      hookId: chosen.id,
      title: title.trim(),
      brief: brief.trim(),
      status: 'active' as const,
      platforms: activePlatforms,
      rules,
      budget,
      startsAt: new Date(startDate).toISOString(),
      endsAt: new Date(new Date(endDate).getTime() + DAY - 1).toISOString(),
    };
    create.mutate(body, {
      onSuccess: (b) => navigate(`/bounties/${b.id}`),
      onError: (e) => setSubmitError(e.message),
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">New bounty</h1>
        <Link to="/bounties" className="text-sm text-ink-muted hover:text-ink">All bounties</Link>
      </div>

      <ol className="flex flex-wrap gap-2 text-sm">
        {STEPS.map((label, i) => {
          const n = i + 1;
          const done = n < step;
          return (
            <li
              key={label}
              aria-current={n === step ? 'step' : undefined}
              className={cx(
                'flex items-center gap-2 rounded-full border px-3 h-control',
                n === step ? 'border-brand bg-brand-soft text-brand' : 'border-line bg-[var(--glass-2)] text-ink-muted',
              )}
            >
              <span className="font-mono">{done ? <Check className="h-3.5 w-3.5" /> : n}</span>
              {label}
            </li>
          );
        })}
      </ol>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <Card title={STEPS[step - 1]}>
          {step === 1 && (
            <div className="space-y-4">
              <p className="text-sm text-ink-muted">How do you want to pay creators?</p>
              <div className="grid gap-3 sm:grid-cols-2">
                <ModelOption
                  active={model === 'cpm'}
                  title="Pay per 1k views"
                  detail="A rate per 1,000 views, capped per post."
                  onClick={() => setModel('cpm')}
                />
                <ModelOption
                  active={model === 'target-view'}
                  title="Target a view goal"
                  detail="Set the views you want and the budget follows."
                  onClick={() => setModel('target-view')}
                />
              </div>
              <div className="text-sm">
                <div className="text-xs uppercase tracking-wide text-ink-muted">Chosen hook</div>
                <div className="mt-1">
                  {chosen.label} · <span className="font-mono">{fmtWindow(chosen.startSec, chosen.endSec)}</span> ·{' '}
                  <span className="font-mono font-semibold">{chosen.score}/100</span>
                </div>
                <p className="mt-1 italic text-ink-muted">“{chosen.lyricLine}”</p>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <Field label="Title" hint={`${title.length}/80`}>
                <input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  maxLength={80}
                  placeholder="e.g. Neon Hearts — hook drop challenge"
                  className="h-control w-full rounded-lg border border-line bg-[var(--glass-2)] px-3 text-sm"
                />
              </Field>
              <Field label="Brief" hint={`${brief.length}/400`}>
                <textarea
                  value={brief}
                  onChange={(e) => setBrief(e.target.value)}
                  maxLength={400}
                  rows={5}
                  placeholder="What should the clip feel like? What should creators avoid?"
                  className="w-full rounded-lg border border-line bg-[var(--glass-2)] p-3 text-sm"
                />
              </Field>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-3">
              <p className="text-sm text-ink-muted">Pick platforms and set the rate per 1,000 views.</p>
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {platforms.map((r) => (
                  <fieldset key={r.platform} className="min-w-0 rounded-lg border border-line bg-[var(--glass-2)] p-3">
                    <legend className="px-1 text-sm font-medium">{PLATFORM_LABEL[r.platform]}</legend>
                    <label className="flex items-center gap-2 text-sm">
                      <input type="checkbox" className="h-5 w-5 accent-brand" checked={!!enabled[r.platform]}
                        onChange={(e) => setEnabled((en) => ({ ...en, [r.platform]: e.target.checked }))} />
                      Enable {PLATFORM_LABEL[r.platform]}
                    </label>
                    <div className="mt-3 grid grid-cols-1 gap-2">
                      <NumInput label="Rate $/1k" value={r.ratePer1k} disabled={!enabled[r.platform]} onChange={(v) => updatePlatform(r.platform, { ratePer1k: v })} />
                      <NumInput label="Min views" value={r.minViews} disabled={!enabled[r.platform]} onChange={(v) => updatePlatform(r.platform, { minViews: v })} />
                      <NumInput label="Max payout" value={r.maxPayout} disabled={!enabled[r.platform]} onChange={(v) => updatePlatform(r.platform, { maxPayout: v })} />
                    </div>
                  </fieldset>
                ))}
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-2">
                {RULE_PRESETS.map((rule) => (
                  <button
                    key={rule}
                    type="button"
                    onClick={() => toggleRule(rule)}
                    aria-pressed={rules.includes(rule)}
                    className={cx(
                      'rounded-full border px-3 py-1.5 text-sm',
                      rules.includes(rule) ? 'border-brand bg-brand-soft text-brand' : 'border-line bg-white text-ink',
                    )}
                  >
                    {rule}
                  </button>
                ))}
              </div>
              <div className="flex gap-2">
                <input
                  value={customRule}
                  onChange={(e) => setCustomRule(e.target.value)}
                  placeholder="Add your own rule"
                  className="h-control min-w-0 flex-1 rounded-lg border border-line bg-[var(--glass-2)] px-3 text-sm"
                />
                <Button
                  variant="secondary"
                  disabled={customRule.trim().length < 3 || rules.length >= 6}
                  onClick={() => {
                    setRules((rs) => [...rs, customRule.trim()]);
                    setCustomRule('');
                  }}
                >
                  Add
                </Button>
              </div>
              <p className="text-xs text-ink-muted">{rules.length}/6 rules</p>
            </div>
          )}

          {step === 5 && (
            <div className="space-y-4">
              <div className="space-y-1">
                <label className="block text-sm font-medium">
                  Target clippers
                  <input
                    type="number"
                    min={1}
                    step={1}
                    value={clipperCount}
                    onChange={(e) => setClipperCount(Math.max(1, Math.floor(Number(e.target.value))))}
                    className="ml-2 h-control w-24 rounded-lg border border-line bg-[var(--glass-2)] px-2"
                  />
                </label>
                <div className="text-sm font-medium">Total budget</div>
                <div className="flex flex-wrap items-center gap-3">
                  <input
                    type="range"
                    aria-label="Total budget slider"
                    min={MIN_BUDGET}
                    max={Math.max(maxBudget, MIN_BUDGET)}
                    step={0.01}
                    value={Math.min(budget, maxBudget)}
                    onChange={(e) => setBudget(Number(e.target.value))}
                    className="min-w-0 flex-1 accent-brand"
                  />
                  <div className="flex h-control items-center rounded-lg border border-line bg-[var(--glass-2)] px-3">
                    <span className="text-ink-muted">$</span>
                    <input
                      type="number"
                      aria-label="Total budget in dollars"
                      inputMode="decimal"
                      value={budget}
                      min={MIN_BUDGET}
                      onChange={(e) => setBudget(Number(e.target.value))}
                      className="w-24 bg-transparent text-right font-mono tabular-nums outline-none"
                    />
                  </div>
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="space-y-1 text-sm font-medium">
                  <span className="block">Start date</span>
                  <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="h-control w-full rounded-lg border border-line bg-[var(--glass-2)] px-2" />
                </label>
                <label className="space-y-1 text-sm font-medium">
                  <span className="block">End date</span>
                  <input type="date" value={endDate} min={startDate} onChange={(e) => setEndDate(e.target.value)} className="h-control w-full rounded-lg border border-line bg-[var(--glass-2)] px-2" />
                </label>
              </div>
              {budget < totalMin && (
                <p className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm text-amber-300 [[data-theme='light']_&]:text-amber-800">
                  Cheapest approval across your platforms costs {fmtMoney(totalMin, true)} — budget is below that.
                </p>
              )}
              {submitError && <ErrorState message={submitError} onRetry={submit} />}
            </div>
          )}

          {stepError && <p className="mt-4 text-sm text-rose-300 [[data-theme='light']_&]:text-rose-700">{stepError}</p>}

          <div className="mt-6 flex items-center justify-between gap-3">
            <Button
              variant="secondary"
              disabled={step === 1 || create.isPending}
              onClick={() => go(step - 1)}
            >
              <ArrowLeft className="h-4 w-4" /> Back
            </Button>
            {step < 5 ? (
              <Button disabled={!!stepError} onClick={() => go(step + 1)}>
                Continue <ArrowRight className="h-4 w-4" />
              </Button>
            ) : (
              <Button disabled={!!stepError || create.isPending} onClick={submit}>
                {create.isPending ? 'Launching…' : 'Launch bounty'}
              </Button>
            )}
          </div>
        </Card>

        <Card title="Preview" className="h-fit">
          <div className="space-y-3 text-sm">
            <div className="font-semibold">{title.trim() || 'Untitled bounty'}</div>
            <p className="text-ink-muted">{brief.trim() || 'No brief yet.'}</p>
            <dl className="grid grid-cols-2 gap-2">
              <dt className="text-ink-muted">Budget</dt>
              <dd className="text-right font-mono">{fmtMoney(budget)}</dd>
              <dt className="text-ink-muted">Platforms</dt>
              <dd className="text-right">{activePlatforms.length ? activePlatforms.map((p) => PLATFORM_LABEL[p.platform]).join(', ') : '—'}</dd>
              <dt className="text-ink-muted">≈ clips at min views</dt>
              <dd className="text-right font-mono">{fmtNumber(Math.floor(clipCapacity))}</dd>
              <dt className="text-ink-muted">Avg views / clip</dt>
              <dd className="text-right font-mono">{fmtNumber(avgViews)}</dd>
            </dl>
          </div>
        </Card>
      </div>
    </div>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block space-y-1">
      <span className="flex items-center justify-between text-sm font-medium">
        {label}
        {hint && <span className="text-xs font-normal text-ink-muted">{hint}</span>}
      </span>
      {children}
    </label>
  );
}

function ModelOption({ active, title, detail, onClick }: { active: boolean; title: string; detail: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cx(
        'rounded-xl border p-4 text-left transition',
        active ? 'border-brand bg-brand-soft' : 'border-line bg-[var(--glass-2)] hover:bg-[var(--glass)]',
      )}
    >
      <div className="text-sm font-semibold">{title}</div>
      <div className="mt-1 text-sm text-ink-muted">{detail}</div>
    </button>
  );
}

function NumInput({ label, value, onChange, disabled }: { label: string; value: number; onChange: (v: number) => void; disabled: boolean }) {
  return (
    <label className="min-w-0 space-y-1 text-xs text-ink-muted">
      <span>{label}</span>
      <input type="number" inputMode="decimal" value={value} disabled={disabled} min={0}
        onChange={(e) => onChange(Number(e.target.value))}
        className="h-control w-full min-w-0 rounded-lg border border-line bg-[var(--glass-2)] px-2 text-right font-mono tabular-nums text-ink disabled:bg-canvas disabled:text-ink-muted" />
    </label>
  );
}
