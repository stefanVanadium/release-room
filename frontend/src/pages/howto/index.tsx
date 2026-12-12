import { useT } from '../../lib/i18n';
import { Link } from 'react-router';
import { Card } from '../../components/Card';

const link = 'font-medium text-brand hover:underline';
const code = 'rounded-md bg-[var(--glass-2)] px-1.5 py-0.5 font-mono text-xs text-[var(--fg)] ring-1 ring-inset ring-[var(--line-glass)]';



export function HowToPage() {
  const t = useT();
  const steps = [
    {
      title: t("howto.uploadTrack"),
      to: '/tracks',
      screen: t("nav.tracks"),
      text: t("howto.uploadTrackDesc"),
    },
    {
      title: t("howto.pickTheHook"),
      to: '/hooks',
      screen: 'Hook Studio',
      text: t("howto.everySongHasAFewWindows"),
    },
    {
      title: t("howto.generateStarterClips"),
      to: '/hooks',
      screen: 'Hook Studio',
      text: t("howto.generateStarterClipsDesc"),
    },
    {
      title: t("howto.launchTheCampaign"),
      to: '/bounties/new',
      screen: t("howto.newBounty"),
      text: t("howto.setTheBudgetThePlatformsThe"),
    },
    {
      title: t("howto.clippersSendClips"),
      to: '/bounties',
      screen: t("howto.bountyDetail"),
      text: t("howto.eachClipperGetsAPrivateLink"),
    },
    {
      title: t("howto.watchTheNumbersMove"),
      to: '/bounties',
      screen: t("howto.campaignReport"),
      text: t("howto.clipViewsStreamingLiftEffectiveCPM"),
    },
  ];
  const quickLinks = [
    { to: '/', label: t("nav.overview") },
    { to: '/tracks', label: t("nav.tracks") },
    { to: '/hooks', label: 'Hook Studio' },
    { to: '/bounties/new', label: t("howto.newBounty") },
    { to: '/bounties', label: t("nav.bounties") },
    { to: '/radar', label: t("nav.radar") },
    { to: '/timeline', label: t("nav.timeline") },
  ];
  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--fg)]">{t("howto.howItWorks")}</h1>
          <p className="text-sm text-ink-muted">
            {t("howto.extra20")}
          </p>
        </div>
        <nav aria-label={t("howto.quickLinks")} className="flex flex-wrap gap-1.5">
          {quickLinks.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className="rounded-full bg-[var(--glass-2)] px-2.5 py-1 text-xs font-medium text-[var(--fg)] ring-1 ring-inset ring-[var(--line-glass)] transition-colors hover:text-brand"
            >
              {item.label}
            </Link>
          ))}
        </nav>
      </header>

      <Card title={t("howto.theLoop")}>
        <ol className="space-y-3">
          {steps.map((step, i) => (
            <li key={step.title} className="flex gap-3">
              <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-soft font-mono text-xs font-semibold leading-none text-brand tabular-nums">
                {i + 1}
              </span>
              <div>
                <div className="text-sm font-semibold">
                  {step.title}{' '}
                  <Link to={step.to} className={link}>
                    {step.screen}
                  </Link>
                </div>
                <p className="text-sm text-ink-muted">{step.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </Card>

      <div className="grid gap-3 xl:grid-cols-2">
        <Card title={t("howto.ifYouAreTheArtist")}>
          <ul className="list-disc space-y-1 pl-5 text-sm text-ink-muted">
            <li>{t("howto.extra0")}</li>
            <li>{t("howto.extra1")}</li>
            <li>{t("howto.extra2")}</li>
            <li>{t("howto.extra3")}</li>
          </ul>
        </Card>
        <Card title={t("howto.ifYouAreTheClipper")}>
          <ul className="list-disc space-y-1 pl-5 text-sm text-ink-muted">
            <li>{t("howto.extra4")}</li>
            <li>{t("howto.extra5")}</li>
            <li>{t("howto.extra6")}</li>
            <li>{t("howto.extra7")}</li>
          </ul>
        </Card>
      </div>

      <Card title={t("howto.glossary")}>
        <dl className="grid gap-3 text-sm sm:grid-cols-2">
          <div>
            <dt className="font-semibold">Hook</dt>
            <dd className="text-ink-muted">{t("howto.extra8")}</dd>
          </div>
          <div>
            <dt className="font-semibold">{t("howto.starterClipTerm")}</dt>
            <dd className="text-ink-muted">{t("howto.starterClipDesc")}</dd>
          </div>
          <div>
            <dt className="font-semibold">{t('howto.bountyTerm')}</dt>
            <dd className="text-ink-muted">{t("howto.extra9")}</dd>
          </div>
          <div>
            <dt className="font-semibold">{t("howto.sponsorSoundsTerm")}</dt>
            <dd className="text-ink-muted">{t("howto.sponsorSoundsDesc")}</dd>
          </div>
          <div>
            <dt className="font-semibold">{t("howto.estimatedPayout")}</dt>
            <dd className="text-ink-muted">{t("howto.extra10")}</dd>
          </div>
          <div>
            <dt className="font-semibold">{t("howto.payout")}</dt>
            <dd className="text-ink-muted">{t("howto.extra11")}</dd>
          </div>
          <div>
            <dt className="font-semibold">{t("howto.effectiveCPM")}</dt>
            <dd className="text-ink-muted">{t("howto.extra12")}</dd>
          </div>
          <div>
            <dt className="font-semibold">{t("howto.lift")}</dt>
            <dd className="text-ink-muted">
              {t("howto.extra19")}
            </dd>
          </div>
          <div>
            <dt className="font-semibold">{t("howto.botScore")}</dt>
            <dd className="text-ink-muted">{t("howto.extra13")}</dd>
          </div>
          <div>
            <dt className="font-semibold">{t("howto.budgetSpent")}</dt>
            <dd className="text-ink-muted">{t("howto.extra14")}</dd>
          </div>
        </dl>
      </Card>

      <div className="grid gap-3 xl:grid-cols-2">
        <Card title={t("howto.demoData")}>
          <ul className="list-disc space-y-1 pl-5 text-sm text-ink-muted">
            <li>{t("howto.extra15")}</li>
            <li>{t("howto.extra16")}</li>
            <li>{t("howto.extra17")}</li>
            <li>{t("howto.extra18")}</li>
          </ul>
        </Card>
        <Card title={t("howto.runItLocally")}>
          <ol className="list-disc space-y-1.5 pl-5 text-sm text-ink-muted">
            <li>
              <code className={code}>./dev setup</code> — {t("howto.setup")}
            </li>
            <li>
              <code className={code}>./dev start</code> — {t("howto.start")}
            </li>
            <li>
              <code className={code}>./dev reset</code> — {t("howto.reset")}
            </li>
            <li>
              {t("howto.phoneBefore")} <code className={code}>http://&lt;your-lan-ip&gt;:5173</code> {t("howto.phoneAfter")}
            </li>
          </ol>
        </Card>
      </div>
    </div>
  );
}
