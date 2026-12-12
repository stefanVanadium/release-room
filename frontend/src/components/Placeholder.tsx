import type { UseQueryResult } from '@tanstack/react-query';
import { Card } from './Card';
import { ErrorState } from './ErrorState';
import { Skeleton } from './Skeleton';

/** Stub page body: title + short JSON of the query. Page owners replace it. */
export function Placeholder({ title, query }: { title: string; query: UseQueryResult<unknown> }) {
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold">{title}</h1>
      <Card>
        {query.isLoading ? (
          <Skeleton className="h-20" />
        ) : query.isError ? (
          <ErrorState message={query.error.message} onRetry={() => query.refetch()} />
        ) : (
          <pre className="max-h-80 overflow-auto font-mono text-xs">{JSON.stringify(query.data, null, 2).slice(0, 1200)}</pre>
        )}
      </Card>
    </div>
  );
}
