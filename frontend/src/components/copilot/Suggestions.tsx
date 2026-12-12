import { Sparkles } from 'lucide-react';

function getSuggestionsForRoute(route: string): string[] {
  if (route.startsWith('/hooks')) {
    return [
      'Care hook e cel mai bun pentru TikTok?',
      'Alege hook-ul recomandat',
      'Lansează un bounty de 500 € pe TikTok și Reels',
    ];
  }
  if (route.includes('/report')) {
    return [
      'Cum merge campania?',
      'Ce clipuri au adus cele mai multe views?',
      'Ce ar trebui să schimbăm pentru următorul bounty?',
    ];
  }
  if (route.startsWith('/bounties')) {
    return [
      'Aprobă clipurile peste 10k views',
      'Lansează un bounty de 500 € pe TikTok și Reels',
      'Arată-mi raportul campaniei',
    ];
  }
  if (route.startsWith('/timeline')) {
    return [
      'Ce am de făcut azi pentru lansare?',
      'Care sunt task-urile restante?',
      'Cum stăm față de data lansării?',
    ];
  }
  if (route.startsWith('/radar')) {
    return [
      'Ce trenduri merg pe Sound Radar?',
      'Ce hook se potrivește cu trendul actual?',
      'Ce am de făcut azi pentru lansare?',
    ];
  }
  return [
    'Ce am de făcut azi pentru lansare?',
    'Care hook e cel mai bun pentru TikTok?',
    'Cum merge campania?',
  ];
}

export function Suggestions({
  route,
  disabled,
  onPick,
}: {
  route: string;
  disabled?: boolean;
  onPick: (prompt: string) => void;
}) {
  const items = getSuggestionsForRoute(route);

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center gap-1.5 px-1 text-[11px] font-medium text-[var(--fg-3)]">
        <Sparkles className="h-3 w-3 text-[var(--acc)]" />
        <span>Sugestii pentru ecranul curent</span>
      </div>
      {items.map((prompt) => (
        <button
          key={prompt}
          type="button"
          disabled={disabled}
          onClick={() => onPick(prompt)}
          className="rounded-xl border border-[var(--line-glass)] bg-[var(--glass-2)] px-3 py-2 text-left text-xs text-[var(--fg-2)] transition-colors hover:border-[var(--edge)] hover:text-[var(--fg)] disabled:opacity-50"
        >
          {prompt}
        </button>
      ))}
    </div>
  );
}
