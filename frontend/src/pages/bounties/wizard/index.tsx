import { locale, useLang, useT } from '../../../lib/i18n';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { ArrowLeft, ArrowRight, Check } from 'lucide-react';
import type { CreateBountyBody, PlatformRate } from '@rr/shared/types';
import { useCreateBounty, useHooks, useRelease } from '../../../api';
import { Badge } from '../../../components/Badge';
import { Button, ButtonLink } from '../../../components/Button';
import { Card } from '../../../components/Card';
import { EmptyState } from '../../../components/EmptyState';
import { ErrorState } from '../../../components/ErrorState';
import { Skeleton } from '../../../components/Skeleton';
import { cx } from '../../../components/cx';
import { fmtMoney, fmtNumber, fmtWindow } from '../../../components/format';
import { buildBountySoundsFromHooks, type BountySound } from '../sounds';
import { SponsorBadge, sponsorSplit, type BountySponsor } from '../sponsor';
import {
  DEFAULT_RATES, PLATFORM_LABEL, RULE_PRESETS, minPayout, validPlatformRow,
} from './fields';

const MIN_BUDGET = 10;
const BUDGET_STEPS = [10, 25, 50, 100, 250, 500, 1000, 2500, 5000, 10000, 25000, 50000];
const budgetStepIndex = (v: number) => BUDGET_STEPS.reduce((best, s, i) => (Math.abs(s - v) < Math.abs(BUDGET_STEPS[best] - v) ? i : best), 0);
const DEFAULT_BUDGET = 1000;
const DEFAULT_CLIPPER_COUNT = 30;
const DAY = 24 * 60 * 60 * 1000;

type RateFields = Omit<PlatformRate, 'platform'>;

type Model = 'cpm' | 'target-view';

function localDate(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

export function BountyNewPage() {
  const t = useT();
  const [lang] = useLang();
  const currencySymbol = new Intl.NumberFormat(locale(lang), { style: 'currency', currency: 'USD', currencyDisplay: 'narrowSymbol' })
    .formatToParts(0).find((part) => part.type === 'currency')?.value ?? 'USD';
  const today = localDate(new Date());
  const STEPS = [t('wizard.model'), t('wizard.details'), t('wizard.platforms'), t('wizard.rules'), t('wizard.budget')];
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const step = Math.min(5, Math.max(1, Number(params.get('step')) || 1));
  const selectedCity = params.get('city')?.trim() || '';

  const release = useRelease();
  const hooks = useHooks();
  const create = useCreateBounty();

  const [model, setModel] = useState<Model>('cpm');
  const [title, setTitle] = useState(() => (selectedCity ? t('wizard.cityBountyTitle', { city: selectedCity }) : ''));
  const [brief, setBrief] = useState('');
  const [youtubeUrl, setYoutubeUrl] = useState('');
  const soundPresets = useMemo(
    () => buildBountySoundsFromHooks(hooks.data, release.data),
    [hooks.data, release.data],
  );
  const presetKey = soundPresets.map((s) => s.id).join(',');
  const [selectedSoundIds, setSelectedSoundIds] = useState<string[]>(() =>
    soundPresets.slice(0, Math.min(3, soundPresets.length)).map((s) => s.id),
  );
  useEffect(() => {
    setSelectedSoundIds(soundPresets.slice(0, Math.min(3, soundPresets.length)).map((s) => s.id));
  }, [presetKey]);
  const [rateInputs, setRateInputs] = useState<Partial<Record<PlatformRate['platform'], Partial<RateFields>>>>({});
  const [enabled, setEnabled] = useState<Record<string, boolean>>({ tiktok: true, instagram: false, youtube: false });
  const [rules, setRules] = useState<string[]>([]);
  const [customRule, setCustomRule] = useState('');
  const [budgetInput, setBudgetInput] = useState<number>();
  const [clipperCountInput, setClipperCountInput] = useState<number>();
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState(() => {
    const date = new Date();
    date.setDate(date.getDate() + 14);
    return localDate(date);
  });
  const [sponsorEnabled, setSponsorEnabled] = useState(false);
  const [sponsorName, setSponsorName] = useState('');
  const [sponsorLogoUrl, setSponsorLogoUrl] = useState('');
  const [sponsorBudgetInput, setSponsorBudgetInput] = useState<number>();
  const [sponsorMention, setSponsorMention] = useState('');
  const [submitError, setSubmitError] = useState<string | null>(null);

  const chosen = hooks.data?.find((h) => h.chosen);

  const go = (next: number) => setParams(selectedCity ? { step: String(next), city: selectedCity } : { step: String(next) });

  if (hooks.isLoading) return <Skeleton className="h-64" />;
  if (hooks.isError) return <ErrorState message={hooks.error.message} onRetry={() => hooks.refetch()} />;

  if (!chosen) {
    return (
      <div className="space-y-4">
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{t('wizard.new')}</h1>
        <EmptyState
          title={t('wizard.choose')}
          description={t('wizard.chooseDesc')}
          action={<ButtonLink to="/hooks">{t('wizard.goHooks')}</ButtonLink>}
        />
      </div>
    );
  }

  const track = release.data?.title ?? t('wizard.release');
  const windowStr = fmtWindow(chosen.startSec, chosen.endSec);
  const titleSuggestion = `${track} — ${chosen.label} ${windowStr}`.slice(0, 80);
  const lyric = chosen.lyricLine?.trim();
  const briefSuggestion = (lyric
    ? t('wizard.briefSuggestion', { label: chosen.label, window: windowStr, lyric })
    : t('wizard.briefSuggestionNoLyric', { label: chosen.label, window: windowStr })
  ).slice(0, 400);
  const effectiveTitle = title.trim() || titleSuggestion;
  const effectiveBrief = brief.trim() || briefSuggestion;
  const selectedSounds = soundPresets.filter((s) => selectedSoundIds.includes(s.id));
  const budget = budgetInput ?? DEFAULT_BUDGET;
  const clipperCount = clipperCountInput ?? DEFAULT_CLIPPER_COUNT;
  const activePlatforms = DEFAULT_RATES.filter((r) => enabled[r.platform]).map((r) => ({
    platform: r.platform,
    ratePer1k: rateInputs[r.platform]?.ratePer1k ?? r.ratePer1k,
    minViews: rateInputs[r.platform]?.minViews ?? r.minViews,
    maxPayout: rateInputs[r.platform]?.maxPayout ?? r.maxPayout,
  }));
  const maxPayout = Math.max(0, ...activePlatforms.map((p) => p.maxPayout));
  const totalMin = activePlatforms.reduce((sum, p) => sum + minPayout(p), 0);
  // No views in the contract for a not-yet-run bounty; use a neutral mock like the seed does.
  const avgViews = 12000;
  const clipCapacity = activePlatforms.length
    ? activePlatforms.reduce((sum, p) => sum + budget / ((p.minViews / 1000) * p.ratePer1k), 0) / activePlatforms.length
    : 0;

  const pastStart = step === 5 && !!startDate && startDate < today;
  const trimmedSponsorName = sponsorName.trim();
  const trimmedSponsorLogoUrl = sponsorLogoUrl.trim();
  const trimmedSponsorMention = sponsorMention.trim();
  const sponsorBudgetValid = typeof sponsorBudgetInput === 'number' && Number.isFinite(sponsorBudgetInput) && sponsorBudgetInput > 0;
  const sponsorExceedsBudget = sponsorEnabled && sponsorBudgetValid && sponsorBudgetInput > budget;
  const sponsorPreview: BountySponsor | null =
    sponsorEnabled && trimmedSponsorName
      ? {
          name: trimmedSponsorName,
          logoUrl: trimmedSponsorLogoUrl || undefined,
          budgetUsd: sponsorBudgetValid ? sponsorBudgetInput : 0,
          requiredMention: trimmedSponsorMention,
        }
      : null;
  const previewSplit = sponsorPreview && sponsorPreview.budgetUsd > 0 ? sponsorSplit(budget, sponsorPreview) : null;
  const stepError = ((): string | null => {
    if (step === 2 && (effectiveTitle.length < 3 || effectiveTitle.length > 80)) return t('wizard.titleError');
    if (step === 2 && (effectiveBrief.length < 10 || effectiveBrief.length > 400)) return t('wizard.briefError');
    if (step === 2 && (selectedSounds.length < 2 || selectedSounds.length > 3)) return t('wizard.soundsError');
    if (step === 3 && activePlatforms.length === 0) return t('wizard.platformError');
    if (step === 3 && !activePlatforms.every(validPlatformRow)) return t('wizard.rateError');
    if (step === 4 && rules.length > 6) return t('wizard.rulesError');
    if (pastStart) return t('wizard.pastStartError');
    if (step === 5 && (!startDate || !endDate || endDate < startDate)) return t('wizard.dateError');
    if (step === 5 && budget < MIN_BUDGET) return t('wizard.budgetError', { amount: MIN_BUDGET });
    if (step === 5 && budget < maxPayout) return t('wizard.maxError', { amount: maxPayout });
    if (step === 5 && activePlatforms.length > 0 && budget < totalMin) return t('wizard.minError');
    if (step === 5 && sponsorEnabled && !trimmedSponsorName) return t('wizard.sponsorNameError');
    if (step === 5 && sponsorEnabled && !sponsorBudgetValid) return t('wizard.sponsorBudgetError');
    if (step === 5 && sponsorExceedsBudget) return t('wizard.sponsorExceedsError', { budget: fmtMoney(budget) });
    if (step === 5 && sponsorEnabled && !trimmedSponsorMention) return t('wizard.sponsorMentionError');
    return null;
  })();

  const updatePlatform = (platform: PlatformRate['platform'], field: keyof RateFields, value: number | undefined) =>
    setRateInputs((rows) => ({ ...rows, [platform]: { ...rows[platform], [field]: value } }));

  const toggleRule = (rule: string) =>
    setRules((rs) => (rs.includes(rule) ? rs.filter((r) => r !== rule) : rs.length < 6 ? [...rs, rule] : rs));

  const submit = () => {
    if (stepError || !release.data) return;
    setSubmitError(null);
    const sponsor: BountySponsor | undefined =
      sponsorEnabled && trimmedSponsorName && trimmedSponsorMention && sponsorBudgetValid
        ? {
            name: trimmedSponsorName,
            logoUrl: trimmedSponsorLogoUrl || undefined,
            budgetUsd: sponsorBudgetInput,
            requiredMention: trimmedSponsorMention,
          }
        : undefined;
    const trimmedYoutubeUrl = youtubeUrl.trim();
    const body = {
      releaseId: release.data.id,
      hookId: chosen.id,
      title: effectiveTitle,
      brief: effectiveBrief,
      status: 'active' as const,
      platforms: activePlatforms,
      rules,
      budget,
      startsAt: new Date(startDate).toISOString(),
      endsAt: new Date(new Date(endDate).getTime() + DAY - 1).toISOString(),
      sounds: selectedSounds,
      ...(trimmedYoutubeUrl ? { youtubeUrl: trimmedYoutubeUrl } : {}),
      ...(sponsor ? { sponsor } : {}),
    };
    create.mutate(body as CreateBountyBody & { sounds: BountySound[] }, {
      onSuccess: (b) => navigate(`/bounties/${b.id}`),
      onError: (e) => setSubmitError(e.message),
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{t('wizard.new')}</h1>
        <Link to="/bounties" className="text-sm text-ink-muted hover:text-ink">{t('wizard.all')}</Link>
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
              {selectedCity && (
                <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
                  <Badge tone="hot">{selectedCity}</Badge>
                  <span>{t('wizard.cityPrefilled', { city: selectedCity })}</span>
                </div>
              )}
              <p className="text-sm text-ink-muted">{t('wizard.payQuestion')}</p>
              <div className="grid gap-3 sm:grid-cols-2">
                <ModelOption
                  active={model === 'cpm'}
                  title={t('wizard.payViews')}
                  detail={t('wizard.payViewsDesc')}
                  onClick={() => setModel('cpm')}
                />
                <ModelOption
                  active={model === 'target-view'}
                  title={t('wizard.targetViews')}
                  detail={t('wizard.targetViewsDesc')}
                  onClick={() => setModel('target-view')}
                />
              </div>
              <div className="text-sm">
                <div className="text-xs uppercase tracking-wide text-ink-muted">{t('wizard.chosenHook')}</div>
                <div className="mt-1">
                  {chosen.label} · <span className="font-mono">{fmtWindow(chosen.startSec, chosen.endSec)}</span> ·{' '}
                  <span className="font-mono font-semibold">{chosen.score}/100</span>
                </div>
                {chosen.lyricLine?.trim() && <p className="mt-1 italic text-ink-muted">“{chosen.lyricLine}”</p>}
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <Field label={t('wizard.title')} hint={`${effectiveTitle.length}/80`}>
                <input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  maxLength={80}
                  placeholder={titleSuggestion}
                  className="h-control w-full rounded-lg border border-line bg-[var(--glass-2)] px-3 text-sm"
                />
              </Field>
              <Field label={t('wizard.brief')} hint={`${effectiveBrief.length}/400`}>
                <textarea
                  value={brief}
                  onChange={(e) => setBrief(e.target.value)}
                  maxLength={400}
                  rows={5}
                  placeholder={briefSuggestion}
                  className="w-full rounded-lg border border-line bg-[var(--glass-2)] p-3 text-sm"
                />
              </Field>
              <Field label={t('wizard.youtubeUrl')}>
                <input
                  type="url"
                  value={youtubeUrl}
                  onChange={(e) => setYoutubeUrl(e.target.value)}
                  placeholder="https://youtu.be/..."
                  className="h-control w-full rounded-lg border border-line bg-[var(--glass-2)] px-3 text-sm"
                />
              </Field>
              <div className="space-y-2 rounded-xl border border-line bg-[var(--glass-2)] p-3">
                <div className="flex items-center justify-between gap-2 text-sm font-medium">
                  <span>{t('wizard.soundsTitle')}</span>
                  <span className="text-xs font-normal text-ink-muted tabular-nums">
                    {t('wizard.soundsSelected', { count: selectedSounds.length })}
                  </span>
                </div>
                <div className="space-y-1.5">
                  {soundPresets.map((sound) => {
                    const checked = selectedSoundIds.includes(sound.id);
                    return (
                      <label
                        key={sound.id}
                        className="flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-line bg-[var(--glass)] px-3 py-2 text-sm"
                      >
                        <span className="flex min-w-0 items-center gap-2.5">
                          <input
                            type="checkbox"
                            className="h-4 w-4 shrink-0 accent-brand"
                            checked={checked}
                            onChange={() =>
                              setSelectedSoundIds((ids) =>
                                ids.includes(sound.id)
                                  ? ids.filter((id) => id !== sound.id)
                                  : ids.length < 3
                                    ? [...ids, sound.id]
                                    : ids,
                              )
                            }
                          />
                          <span className="truncate font-medium">{sound.title}</span>
                        </span>
                        <span className="shrink-0 text-xs text-ink-muted">{sound.artist}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-3">
              <p className="text-sm text-ink-muted">{t('wizard.platformDesc')}</p>
              <div className="grid grid-cols-1 gap-3">
                {DEFAULT_RATES.map((r) => (
                  <fieldset key={r.platform} className="min-w-0 rounded-lg border border-line bg-[var(--glass-2)] p-3">
                    <legend className="px-1 text-sm font-medium">{PLATFORM_LABEL[r.platform]}</legend>
                    <label className="flex items-center gap-2 whitespace-nowrap text-sm">
                      <input type="checkbox" className="h-5 w-5 accent-brand" checked={!!enabled[r.platform]}
                        onChange={(e) => setEnabled((en) => ({ ...en, [r.platform]: e.target.checked }))} />
                      {t('wizard.enable', { platform: PLATFORM_LABEL[r.platform] })}
                    </label>
                    <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                      <NumInput label={t('wizard.rate').replace('$', currencySymbol)} value={rateInputs[r.platform]?.ratePer1k} placeholder={r.ratePer1k} disabled={!enabled[r.platform]} onChange={(v) => updatePlatform(r.platform, 'ratePer1k', v)} />
                      <NumInput label={t('wizard.minViews')} value={rateInputs[r.platform]?.minViews} placeholder={r.minViews} disabled={!enabled[r.platform]} onChange={(v) => updatePlatform(r.platform, 'minViews', v)} />
                      <NumInput label={t('wizard.maxPayout')} value={rateInputs[r.platform]?.maxPayout} placeholder={r.maxPayout} disabled={!enabled[r.platform]} onChange={(v) => updatePlatform(r.platform, 'maxPayout', v)} />
                    </div>
                  </fieldset>
                ))}
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-2">
                {RULE_PRESETS.map((rule, i) => (
                  <button
                    key={rule}
                    type="button"
                    onClick={() => toggleRule(rule)}
                    aria-pressed={rules.includes(rule)}
                    className={cx(
                      'rounded-full border px-3 py-1.5 text-sm',
                      rules.includes(rule) ? 'border-brand bg-brand-soft text-brand' : 'border-line bg-[var(--glass-2)] text-ink',
                    )}
                  >
                    {t(`wizard.rule${i}` as 'wizard.rule0')}
                  </button>
                ))}
              </div>
              <div className="flex gap-2">
                <input
                  value={customRule}
                  onChange={(e) => setCustomRule(e.target.value)}
                  aria-label={t('wizard.ownRule')}
                  placeholder={t('wizard.ownRule')}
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
                  {t('wizard.add')}
                </Button>
              </div>
              <p className="text-xs text-ink-muted">{t('wizard.ruleCount', { count: rules.length })}</p>
            </div>
          )}

          {step === 5 && (
            <div className="space-y-4">
              <div className="space-y-1">
                <label className="block text-sm font-medium">
                  {t('wizard.targetClippers')}
                  <input
                    type="number"
                    min={1}
                    step={1}
                    value={clipperCountInput ?? ''}
                    placeholder={String(DEFAULT_CLIPPER_COUNT)}
                    onChange={(e) => setClipperCountInput(e.target.value ? Math.max(1, Math.floor(e.target.valueAsNumber)) : undefined)}
                    className="ml-2 h-control w-24 rounded-lg border border-line bg-[var(--glass-2)] px-2"
                  />
                </label>
                <div className="text-sm font-medium">{t('wizard.totalBudget')}</div>
                <div className="flex flex-wrap items-center gap-3">
                  <input
                    type="range"
                    aria-label={t('wizard.budgetSlider')}
                    min={0}
                    max={BUDGET_STEPS.length - 1}
                    step={1}
                    value={budgetStepIndex(budget)}
                    aria-valuetext={`${currencySymbol}${budget}`}
                    onChange={(e) => setBudgetInput(BUDGET_STEPS[e.target.valueAsNumber])}
                    className="min-w-0 flex-1 accent-brand"
                  />
                  <div className="flex h-control items-center rounded-lg border border-line bg-[var(--glass-2)] px-3">
                    <span className="text-ink-muted">{currencySymbol}</span>
                    <input
                      type="number"
                      aria-label={t('wizard.budgetDollars')}
                      inputMode="numeric"
                      value={budgetInput ?? ''}
                      placeholder={String(DEFAULT_BUDGET)}
                      min={MIN_BUDGET}
                      step={1}
                      onChange={(e) => setBudgetInput(e.target.value ? Math.round(e.target.valueAsNumber) : undefined)}
                      className="w-24 bg-transparent text-right font-mono tabular-nums"
                    />
                  </div>
                </div>
              </div>
              {budget > BUDGET_STEPS[BUDGET_STEPS.length - 1] && <p className="text-sm text-ink-muted">{t('wizard.customAmount')}</p>}
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="space-y-1 text-sm font-medium">
                  <span className="block">{t('wizard.start')}</span>
                  <input type="date" value={startDate} min={today} aria-invalid={pastStart} aria-describedby={pastStart ? 'wizard-start-error' : undefined} onChange={(e) => {
                    const value = e.target.value;
                    setStartDate(value);
                    if (value && endDate && value > endDate) setEndDate(value);
                  }} className="h-control w-full rounded-lg border border-line bg-[var(--glass-2)] px-2" />
                  {pastStart && <span id="wizard-start-error" className="block text-sm text-rose-300 [[data-theme='light']_&]:text-rose-700">{stepError}</span>}
                </label>
                <label className="space-y-1 text-sm font-medium">
                  <span className="block">{t('wizard.end')}</span>
                  <input type="date" value={endDate} min={startDate} onChange={(e) => setEndDate(e.target.value)} className="h-control w-full rounded-lg border border-line bg-[var(--glass-2)] px-2" />
                </label>
              </div>
              {budget < totalMin && (
                <p className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm text-amber-300 [[data-theme='light']_&]:text-amber-800">
                  {t('wizard.cheapest', { amount: fmtMoney(totalMin, true) })}
                </p>
              )}
              <div className="rounded-xl border border-line bg-[var(--glass-2)] p-4">
                <label className="flex cursor-pointer items-center gap-2 text-sm font-medium">
                  <input
                    type="checkbox"
                    className="h-4 w-4 accent-brand"
                    checked={sponsorEnabled}
                    onChange={(e) => setSponsorEnabled(e.target.checked)}
                  />
                  <span>{t('wizard.sponsorToggle')}</span>
                </label>
                {sponsorEnabled && (
                  <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    <Field label={t('wizard.sponsorName')}>
                      <input
                        type="text"
                        value={sponsorName}
                        onChange={(e) => setSponsorName(e.target.value)}
                        placeholder="Acme Audio"
                        className="h-control w-full rounded-lg border border-line bg-[var(--glass)] px-3 text-sm"
                      />
                    </Field>
                    <Field label={t('wizard.sponsorLogoUrl')}>
                      <input
                        type="url"
                        value={sponsorLogoUrl}
                        onChange={(e) => setSponsorLogoUrl(e.target.value)}
                        placeholder="https://example.com/logo.png"
                        className="h-control w-full rounded-lg border border-line bg-[var(--glass)] px-3 text-sm"
                      />
                    </Field>
                    <Field label={t('wizard.sponsorBudget')}>
                      <input
                        type="number"
                        inputMode="decimal"
                        min={1}
                        max={budget}
                        step={1}
                        value={sponsorBudgetInput ?? ''}
                        onChange={(e) => setSponsorBudgetInput(e.target.value ? e.target.valueAsNumber : undefined)}
                        placeholder="250"
                        className="h-control w-full rounded-lg border border-line bg-[var(--glass)] px-3 text-right font-mono tabular-nums text-sm"
                      />
                    </Field>
                    <Field label={t('wizard.sponsorMention')}>
                      <input
                        type="text"
                        value={sponsorMention}
                        onChange={(e) => setSponsorMention(e.target.value)}
                        placeholder={t('wizard.sponsorMentionPlaceholder')}
                        className="h-control w-full rounded-lg border border-line bg-[var(--glass)] px-3 text-sm"
                      />
                    </Field>
                    {sponsorExceedsBudget && (
                      <p className="sm:col-span-2 text-xs text-rose-300 [[data-theme='light']_&]:text-rose-700">
                        {t('wizard.sponsorExceedsInline', {
                          sponsorBudget: fmtMoney(sponsorBudgetInput!),
                          budget: fmtMoney(budget),
                        })}
                      </p>
                    )}
                  </div>
                )}
              </div>
              {submitError && <ErrorState message={submitError} onRetry={submit} />}
            </div>
          )}

          {stepError && !pastStart && <p className="mt-4 text-sm text-rose-300 [[data-theme='light']_&]:text-rose-700">{stepError}</p>}

          <div className="mt-6 flex items-center justify-between gap-3">
            <Button
              variant="secondary"
              disabled={step === 1 || create.isPending}
              onClick={() => go(step - 1)}
            >
              <ArrowLeft className="h-4 w-4" /> {t('wizard.back')}
            </Button>
            {step < 5 ? (
              <Button disabled={!!stepError} onClick={() => go(step + 1)}>
                {t('wizard.continue')} <ArrowRight className="h-4 w-4" />
              </Button>
            ) : (
              <Button disabled={!!stepError || create.isPending} onClick={submit}>
                {create.isPending ? t('wizard.launching') : t('wizard.launch')}
              </Button>
            )}
          </div>
        </Card>

        <Card title={t('wizard.preview')} className="h-fit">
          <div className="space-y-3 text-sm">
            {sponsorPreview && <SponsorBadge sponsor={sponsorPreview} />}
            <div className="font-semibold">{effectiveTitle}</div>
            <p className="text-ink-muted">{effectiveBrief}</p>
            <dl className="grid grid-cols-2 gap-2">
              <dt className="text-ink-muted">{t('wizard.budget')}</dt>
              <dd className="text-right font-mono tabular-nums">{fmtMoney(budget)}</dd>
              {previewSplit && (
                <>
                  <dt className="text-ink-muted">{t('wizard.artistBrandSplit')}</dt>
                  <dd className="text-right font-mono tabular-nums text-xs">
                    {fmtMoney(previewSplit.artistBudget)} / {fmtMoney(previewSplit.brandBudget)}
                  </dd>
                </>
              )}
              {sponsorPreview?.requiredMention && (
                <>
                  <dt className="text-ink-muted">{t('wizard.mention')}</dt>
                  <dd className="truncate text-right" title={sponsorPreview.requiredMention}>{sponsorPreview.requiredMention}</dd>
                </>
              )}
              <dt className="text-ink-muted">{t('wizard.platforms')}</dt>
              <dd className="text-right">{activePlatforms.length ? activePlatforms.map((p) => PLATFORM_LABEL[p.platform]).join(', ') : '—'}</dd>
              <dt className="text-ink-muted">{t('wizard.soundsLabel')}</dt>
              <dd className="text-right font-mono tabular-nums">{selectedSounds.length}</dd>
              <dt className="text-ink-muted">{t('wizard.clipsMin')}</dt>
              <dd className="text-right font-mono">{fmtNumber(Math.floor(clipCapacity))}</dd>
              <dt className="text-ink-muted">{t('wizard.avgViews')}</dt>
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

function NumInput({ label, value, placeholder, onChange, disabled }: {
  label: string;
  value: number | undefined;
  placeholder: number;
  onChange: (value: number | undefined) => void;
  disabled: boolean;
}) {
  return (
    <label className="min-w-0 space-y-1 text-xs text-ink-muted">
      <span className="flex min-h-8 items-end">{label}</span>
      <input type="number" inputMode="decimal" value={value ?? ''} placeholder={String(placeholder)} disabled={disabled} min={0} step="any"
        onChange={(e) => onChange(e.target.value ? e.target.valueAsNumber : undefined)}
        className="h-control w-full min-w-0 rounded-lg border border-line bg-[var(--glass-2)] px-2 text-right font-mono tabular-nums text-ink [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none disabled:bg-[var(--glass)] disabled:opacity-50" />
    </label>
  );
}
