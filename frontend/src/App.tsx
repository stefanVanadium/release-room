import { Route, Routes } from 'react-router';
import { AppShell } from './components/AppShell';
import { ClipperLayout } from './components/ClipperLayout';
import { BountiesPage, BountyDetailPage, BountyNewPage } from './pages/bounties';
import { ClipperPage } from './pages/clipper';
import { DropPage } from './pages/drop';
import { HooksPage } from './pages/hooks';
import { HowToPage } from './pages/howto';
import { OverviewPage } from './pages/overview';
import { RadarPage } from './pages/radar';
import { ReportPage } from './pages/report';
import { TimelinePage } from './pages/timeline';

export default function App() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route index element={<OverviewPage />} />
        <Route path="hooks" element={<HooksPage />} />
        <Route path="bounties" element={<BountiesPage />} />
        <Route path="bounties/new" element={<BountyNewPage />} />
        <Route path="bounties/:id" element={<BountyDetailPage />} />
        <Route path="bounties/:id/report" element={<ReportPage />} />
        <Route path="timeline" element={<TimelinePage />} />
        <Route path="radar" element={<RadarPage />} />
        <Route path="how-to" element={<HowToPage />} />
      </Route>
      <Route element={<ClipperLayout />}>
        <Route path="c/:token" element={<ClipperPage />} />
      </Route>
      <Route path="drop" element={<DropPage />} />
    </Routes>
  );
}
