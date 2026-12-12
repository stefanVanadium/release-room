import { useTimeline } from '../../api';
import { Placeholder } from '../../components/Placeholder';

export function TimelinePage() {
  return <Placeholder title="Timeline" query={useTimeline()} />;
}
