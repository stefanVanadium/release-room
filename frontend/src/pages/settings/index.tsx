import { useLang, useT, type Lang } from '../../lib/i18n';
import { Check } from 'lucide-react';
import { Card } from '../../components/Card';
import { cx } from '../../components/cx';
import { CURRENCIES, formatMoney, useCurrency } from '../../lib/currency';

export function SettingsPage() {
  const t = useT();
  const [lang, setLang] = useLang();
  const [currency, setCurrency] = useCurrency();
  const langs: { code: Lang; label: string }[] = [
    { code: 'ro', label: 'RO' },
    { code: 'en', label: 'EN' },
  ];

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight text-[var(--fg)]">{t('nav.settings')}</h1>
        <p className="text-sm text-[var(--fg-2)]">{t('settings.intro')}</p>
      </header>

      <Card className="p-6">
        <div className="mb-5 flex max-w-xs items-center justify-between gap-4 text-sm font-semibold">
          <span className="text-[var(--fg)]">{t('shell.language')}</span>
          <div
            role="radiogroup"
            aria-label={t('shell.language')}
            className="inline-flex h-9 items-center rounded-lg border border-[var(--line-glass)] bg-[var(--glass-2)] p-0.5"
          >
            {langs.map(({ code, label }) => {
              const active = lang === code;
              return (
                <button
                  key={code}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setLang(code)}
                  className={cx(
                    'h-full rounded-md px-3 text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--acc)]',
                    active
                      ? 'bg-[var(--acc)] font-semibold text-[var(--onacc)]'
                      : 'font-medium text-[var(--fg-2)] hover:text-[var(--fg)]',
                  )}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>
        <div className="space-y-4">
          <div>
            <h2 className="text-sm font-semibold text-[var(--fg)]">{t('settings.currency')}</h2>
            <p className="mt-1 text-xs text-[var(--fg-2)]">
              {t('settings.currencyHelp')}
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-3" role="radiogroup" aria-label={t('settings.currency')}>
            {CURRENCIES.map((code) => {
              const active = currency === code;
              return (
                <button
                  key={code}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setCurrency(code)}
                  className={cx(
                    'flex items-start justify-between rounded-xl px-4 py-3.5 text-left transition',
                    active
                      ? 'text-[var(--fg)]'
                      : 'bg-[var(--glass-2)] text-[var(--fg-2)] ring-1 ring-inset ring-[var(--line-glass)] hover:bg-[var(--row-hover,var(--glass-2))] hover:text-[var(--fg)]',
                  )}
                  style={
                    active
                      ? {
                          background: 'color-mix(in srgb, var(--acc) 16%, transparent)',
                          boxShadow: 'inset 0 0 0 1px color-mix(in srgb, var(--acc) 35%, transparent)',
                        }
                      : undefined
                  }
                >
                  <div>
                    <div className="text-sm font-semibold text-[var(--fg)]">{code}</div>
                    <div className="text-xs text-[var(--fg-2)]">{t(`settings.currency.${code}`)}</div>
                    <div className="mt-2 text-xs font-medium tabular-nums text-[var(--fg-3)]">
                      {formatMoney(1250, { currency: code })}
                    </div>
                  </div>
                  {active && (
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[var(--acc)] text-[var(--onacc)]">
                      <Check className="h-3 w-3" />
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-4 border-t border-[var(--line-glass)] pt-4 text-xs text-[var(--fg-2)]">
            <span className="text-[var(--fg-3)]">{t('settings.preview')}</span>
            <span className="font-medium tabular-nums text-[var(--fg)]">{t('settings.budget', { amount: formatMoney(2500, { currency }) })}</span>
            <span className="font-medium tabular-nums text-[var(--fg)]">{t('settings.payout', { amount: formatMoney(42.5, { currency }) })}</span>
          </div>
        </div>
      </Card>
    </div>
  );
}
