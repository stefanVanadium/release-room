import { Outlet } from 'react-router';

/** Mobile layout for /c/:token: no sidebar, single column, large touch targets. Sky band on top (fan-facing page). */
export function ClipperLayout() {
  return (
    <div className="mx-auto min-h-screen max-w-md">
      <header className="sky-vivid flex h-24 items-end gap-2 px-4 pb-3 font-semibold text-on-sky">
        <span className="h-3 w-3 rounded-sm bg-brand" /> Release Room
      </header>
      <main className="p-4">
        <Outlet />
      </main>
    </div>
  );
}
