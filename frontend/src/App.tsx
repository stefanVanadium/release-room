import { useEffect } from 'react';
import { useLang, useT } from './lib/i18n';
import { Route, Routes } from 'react-router';
import { AppShell } from './components/AppShell';
import { Backdrop } from './components/Backdrop';
import { ClipperLayout } from './components/ClipperLayout';
import { CopilotDock } from './components/copilot';
import { EmptyState } from './components/EmptyState';
import { BountiesPage, BountyDetailPage, BountyNewPage } from './pages/bounties';
import { ClipperPage } from './pages/clipper';
import { DropPage } from './pages/drop';
import { HooksPage } from './pages/hooks';
import { HowToPage } from './pages/howto';
import { OverviewPage } from './pages/overview';
import { RadarPage } from './pages/radar';
import { ReportPage } from './pages/report';
import { SettingsPage } from './pages/settings';
import { TimelinePage } from './pages/timeline';
import { TracksPage } from './pages/tracks';

export default function App() {
  const [lang] = useLang();
  const t = useT();
  useEffect(() => { document.documentElement.lang = lang; }, [lang]);
  return (
    <>
      <Backdrop />
      <Routes>
        <Route element={<AppShell copilot={<CopilotDock />} />}>
          <Route index element={<OverviewPage />} />
          <Route path="hooks" element={<HooksPage />} />
          <Route path="bounties" element={<BountiesPage />} />
          <Route path="bounties/new" element={<BountyNewPage />} />
          <Route path="bounties/:id" element={<BountyDetailPage />} />
          <Route path="bounties/:id/report" element={<ReportPage />} />
          <Route path="timeline" element={<TimelinePage />} />
          <Route path="tracks" element={<TracksPage />} />
          <Route path="radar" element={<RadarPage />} />
          <Route path="how-to" element={<HowToPage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="*" element={<EmptyState title={t('app.notFound')} description={t('app.notFoundHelp')} />} />
        </Route>
        <Route element={<ClipperLayout />}>
          <Route path="c/:token" element={<ClipperPage />} />
          <Route path="drop" element={<DropPage />} />
        </Route>
      </Routes>
    </>
  );
}
