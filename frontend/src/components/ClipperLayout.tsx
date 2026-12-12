import { Outlet } from 'react-router';

/** Mobile layout for /c/:token: no sidebar, single column, large touch targets. */
export function ClipperLayout() {
  return (
    <div className="mx-auto min-h-screen max-w-md bg-canvas">
      <header className="flex h-row items-center gap-2 border-b border-line bg-white px-4 font-semibold">
        <span className="h-3 w-3 rounded-sm bg-brand" /> Release Room
      </header>
      <main className="p-4">
        <Outlet />
      </main>
    </div>
  );
}
