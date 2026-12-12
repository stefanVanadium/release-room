import { AlertTriangle } from 'lucide-react';
import { Button } from './Button';

export function ErrorState({ message, onRetry }: { message?: string; onRetry?: () => void }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded border border-red-200 bg-red-50 px-6 py-8 text-center">
      <AlertTriangle className="h-5 w-5 text-red-600" />
      <div className="text-sm font-semibold text-red-800">Something went wrong</div>
      {message && <p className="text-sm text-red-700">{message}</p>}
      {onRetry && <Button variant="secondary" onClick={onRetry}>Retry</Button>}
    </div>
  );
}
