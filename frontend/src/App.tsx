import { lazy, useEffect } from 'react';
import { useLang, useT } from './lib/i18n';
import { Route, Routes } from 'react-router';
import { AppShell } from './components/AppShell';
import { Backdrop } from './components/Backdrop';
import { ClipperLayout } from './components/ClipperLayout';
import { CopilotDock } from './components/copilot';
import { EmptyState } from './components/EmptyState';
const BountiesPage = lazy(() => import('./pages/bounties').then((module) => ({ default: module.BountiesPage })));
const BountyDetailPage = lazy(() => import('./pages/bounties/detail').then((module) => ({ default: module.BountyDetailPage })));
const BountyNewPage = lazy(() => import('./pages/bounties/wizard').then((module) => ({ default: module.BountyNewPage })));
const ClipperPage = lazy(() => import('./pages/clipper').then((module) => ({ default: module.ClipperPage })));
const DropPage = lazy(() => import('./pages/drop').then((module) => ({ default: module.DropPage })));
const HooksPage = lazy(() => import('./pages/hooks').then((module) => ({ default: module.HooksPage })));
const HowToPage = lazy(() => import('./pages/howto').then((module) => ({ default: module.HowToPage })));
const OverviewPage = lazy(() => import('./pages/overview').then((module) => ({ default: module.OverviewPage })));
const RadarPage = lazy(() => import('./pages/radar').then((module) => ({ default: module.RadarPage })));
const ReportPage = lazy(() => import('./pages/report').then((module) => ({ default: module.ReportPage })));
const SettingsPage = lazy(() => import('./pages/settings').then((module) => ({ default: module.SettingsPage })));
const TimelinePage = lazy(() => import('./pages/timeline').then((module) => ({ default: module.TimelinePage })));
const TracksPage = lazy(() => import('./pages/tracks').then((module) => ({ default: module.TracksPage })));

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
