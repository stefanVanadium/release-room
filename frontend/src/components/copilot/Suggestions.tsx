import { useT, type Translate } from '../../lib/i18n';
import { Sparkles } from 'lucide-react';

function getSuggestionsForRoute(route: string, t: Translate): string[] {
  if (route.startsWith('/hooks')) {
    return [
      t('prompt.hook'),
      t('prompt.choose'),
      t('prompt.create'),
    ];
  }
  if (route.includes('/report')) {
    return [
      t('prompt.report'),
      t('prompt.clips'),
      t('prompt.next'),
    ];
  }
  if (route.startsWith('/bounties')) {
    return [
      t('prompt.approve'),
      t('prompt.create'),
      t('prompt.showReport'),
    ];
  }
  if (route.startsWith('/timeline')) {
    return [
      t('prompt.today'),
      t('prompt.tasks'),
      t('prompt.date'),
    ];
  }
  if (route.startsWith('/radar')) {
    return [
      t('prompt.radar'),
      t('prompt.trendHook'),
      t('prompt.today'),
    ];
  }
  return [
    t('prompt.today'),
    t('prompt.hook'),
    t('prompt.report'),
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
  const t = useT();
  const items = getSuggestionsForRoute(route, t);

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center gap-1.5 px-1 text-[11px] font-medium text-[var(--fg-3)]">
        <Sparkles className="h-3 w-3 text-[var(--acc)]" />
        <span>{t('copilot.suggestions')}</span>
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
