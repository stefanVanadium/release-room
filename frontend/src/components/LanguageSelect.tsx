import { useLang, useT, type Lang } from '../lib/i18n';

export function LanguageSelect() {
  const [lang, setLang] = useLang();
  const t = useT();
  return (
    <select
      aria-label={t('shell.language')}
      value={lang}
      onChange={(event) => setLang(event.target.value as Lang)}
      className="w-full rounded-lg bg-[var(--glass-2)] px-2 py-2 text-xs font-medium text-[var(--fg)]"
    >
      <option value="en" lang="en">EN</option>
      <option value="ro" lang="ro">RO</option>
    </select>
  );
}
