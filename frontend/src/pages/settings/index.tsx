import { Check } from 'lucide-react';
import { Card } from '../../components/Card';
import { cx } from '../../components/cx';
import { CURRENCIES, formatMoney, useCurrency, type Currency } from '../../lib/currency';

const CURRENCY_META: Record<Currency, { name: string; sample: number }> = {
  USD: { name: 'US Dollar', sample: 1250 },
  EUR: { name: 'Euro', sample: 1250 },
  RON: { name: 'Romanian Leu', sample: 1250 },
};

export function SettingsPage() {
  const [currency, setCurrency] = useCurrency();

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight text-[var(--fg)]">Settings</h1>
        <p className="text-sm text-[var(--fg-2)]">Display preferences for your workspace.</p>
      </header>

      <Card className="p-6">
        <div className="space-y-4">
          <div>
            <h2 className="text-sm font-semibold text-[var(--fg)]">Display currency</h2>
            <p className="mt-1 text-xs text-[var(--fg-2)]">
              Choose the currency shown across budgets, payouts, and reports. Amounts are displayed as-is without exchange-rate conversion.
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-3" role="radiogroup" aria-label="Display currency">
            {CURRENCIES.map((code) => {
              const active = currency === code;
              const meta = CURRENCY_META[code];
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
                    <div className="text-xs text-[var(--fg-2)]">{meta.name}</div>
                    <div className="mt-2 text-xs font-medium tabular-nums text-[var(--fg-3)]">
                      {formatMoney(meta.sample, { currency: code })}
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
            <span className="text-[var(--fg-3)]">Preview:</span>
            <span className="font-medium tabular-nums text-[var(--fg)]">Budget {formatMoney(2500, { currency })}</span>
            <span className="font-medium tabular-nums text-[var(--fg)]">Payout {formatMoney(42.5, { currency })}</span>
          </div>
        </div>
      </Card>
    </div>
  );
}
