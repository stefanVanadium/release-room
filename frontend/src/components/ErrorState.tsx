import { AlertTriangle } from 'lucide-react';
import { useT } from '../lib/i18n';
import { Button } from './Button';

export function ErrorState({ message, onRetry }: { message?: string; onRetry?: () => void }) {
  const t = useT();
  return (
    <div className="flex flex-col items-center gap-2 rounded border border-red-200 bg-red-50 px-6 py-8 text-center">
      <AlertTriangle className="h-5 w-5 text-red-600" />
      <div className="text-sm font-semibold text-red-800">{t('shared.error')}</div>
      {message && <p className="text-sm text-red-700">{message}</p>}
      {onRetry && <Button variant="secondary" onClick={onRetry}>{t('shared.retry')}</Button>}
    </div>
  );
}
