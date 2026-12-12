import { Link } from 'react-router';
import { Badge } from '../../components/Badge';
import { Card } from '../../components/Card';

const link = 'font-medium text-brand hover:underline';

const steps = [
  {
    title: 'Pick the hook',
    to: '/hooks',
    screen: 'Hook Studio',
    text: 'Every song has a few windows worth clipping. Listen to each card, compare the server score, then choose one. The chosen hook is what the campaign is built on.',
  },
  {
    title: 'Launch the campaign',
    to: '/bounties/new',
    screen: 'New bounty',
    text: 'Set the budget, the platforms, the rate per 1k views, the minimum views a clip needs and the maximum payout per clip. Title and brief arrive prefilled from the hook.',
  },
  {
    title: 'Clippers send clips',
    to: '/bounties',
    screen: 'Bounty detail',
    text: 'Each clipper gets a private link on their phone. They paste the TikTok, Instagram or YouTube link; views and the estimated payout are pulled in automatically.',
  },
  {
    title: 'Review the clips',
    to: '/bounties',
    screen: 'Bounty detail',
    text: 'Approve or reject each clip. Payout is written only on approve and the budget only counts approved clips; a reject is reversible from the toast.',
  },
  {
    title: 'Watch the numbers move',
    to: '/bounties',
    screen: 'Campaign report',
    text: 'Clip views, streaming lift, effective CPM and the top clippers. Approving a clip updates the views series, so the report reacts in the same minute.',
  },
];

export function HowToPage() {
  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-xl font-semibold">How it works</h1>
          <p className="text-sm text-ink-muted">
            Release Room pays short-form creators to push one song. Five screens, one loop — this page is the tour.
          </p>
        </div>
        <Badge tone="brand">Start here</Badge>
      </header>

      <Card title="The loop">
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
        <Card title="If you are the artist">
          <ul className="list-disc space-y-1 pl-5 text-sm">
            <li>Listen to the hooks and choose the window you want people to clip.</li>
            <li>Decide the budget and how much a thousand views is worth.</li>
            <li>Approve clips you are happy to pay for; reject the rest.</li>
            <li>Read the report after a day: accepted views, lift in streams, cost per thousand views.</li>
          </ul>
        </Card>
        <Card title="If you are the clipper">
          <ul className="list-disc space-y-1 pl-5 text-sm">
            <li>Open the private link your artist sent you — it works on a phone.</li>
            <li>Film a vertical clip with the official sound and post it publicly.</li>
            <li>Paste the link; the app shows views and what the clip is worth so far.</li>
            <li>Approved clips get paid; the estimate becomes the real payout.</li>
          </ul>
        </Card>
      </div>

      <Card title="Glossary">
        <dl className="grid gap-3 text-sm sm:grid-cols-2">
          <div>
            <dt className="font-semibold">Hook</dt>
            <dd className="text-ink-muted">A short window of the song (start–end) that clippers must use.</dd>
          </div>
          <div>
            <dt className="font-semibold">Bounty</dt>
            <dd className="text-ink-muted">The campaign: budget, platforms, rate per 1k views, min views and max payout.</dd>
          </div>
          <div>
            <dt className="font-semibold">Estimated payout</dt>
            <dd className="text-ink-muted">What a clip would earn from its views, before review.</dd>
          </div>
          <div>
            <dt className="font-semibold">Payout</dt>
            <dd className="text-ink-muted">The amount actually owed. Written only when a clip is approved.</dd>
          </div>
          <div>
            <dt className="font-semibold">Effective CPM</dt>
            <dd className="text-ink-muted">Budget spent divided by approved views, per thousand. Lower is better.</dd>
          </div>
          <div>
            <dt className="font-semibold">Lift</dt>
            <dd className="text-ink-muted">
              How much the song streams grew after the campaign started, against the weeks before it.
            </dd>
          </div>
          <div>
            <dt className="font-semibold">Bot score</dt>
            <dd className="text-ink-muted">A flag on suspicious view patterns; a high score means look before you approve.</dd>
          </div>
          <div>
            <dt className="font-semibold">Budget spent</dt>
            <dd className="text-ink-muted">The sum of approved payouts. Rejecting a clip lowers it back.</dd>
          </div>
        </dl>
      </Card>

      <div className="grid gap-3 xl:grid-cols-2">
        <Card title="Demo data">
          <ul className="list-disc space-y-1 pl-5 text-sm">
            <li>One release, four hooks, one active campaign, real-looking clips and views.</li>
            <li>Numbers are generated with a fixed seed, so the same figures appear after every reset.</li>
            <li>Payments are simulated — no card, no money, no external service.</li>
            <li>Everything runs on your machine; the phone reaches the same server over the local network.</li>
          </ul>
        </Card>
        <Card title="Run it locally">
          <ol className="list-disc space-y-1 pl-5 text-sm">
            <li>
              <code className="rounded bg-black/5 px-1 font-mono text-xs">./dev setup</code> — installs and creates the
              database.
            </li>
            <li>
              <code className="rounded bg-black/5 px-1 font-mono text-xs">./dev start</code> — API on :3001, app on
              :5173.
            </li>
            <li>
              <code className="rounded bg-black/5 px-1 font-mono text-xs">./dev reset</code> — wipes the database and
              reseeds it (run this before a demo).
            </li>
            <li>
              On a phone, use <code className="rounded bg-black/5 px-1 font-mono text-xs">http://&lt;your-lan-ip&gt;:5173</code>{' '}
              and open the clipper link you were given.
            </li>
          </ol>
        </Card>
      </div>

      <p className="text-sm text-ink-muted">
        Next: start with the <Link to="/hooks" className={link}>hook</Link>, or jump to the{' '}
        <Link to="/bounties" className={link}>live campaign</Link> and the{' '}
        <Link to="/timeline" className={link}>release checklist</Link>.
      </p>
    </div>
  );
}
