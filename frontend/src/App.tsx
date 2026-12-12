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

export default function App() {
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
          <Route path="radar" element={<RadarPage />} />
          <Route path="how-to" element={<HowToPage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="*" element={<EmptyState title="Page not found" description="This address does not exist. Use the menu to go back to the release." />} />
        </Route>
        <Route element={<ClipperLayout />}>
          <Route path="c/:token" element={<ClipperPage />} />
          <Route path="drop" element={<DropPage />} />
        </Route>
      </Routes>
    </>
  );
}
