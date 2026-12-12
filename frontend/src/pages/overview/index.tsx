import { useRelease } from '../../api';
import { Placeholder } from '../../components/Placeholder';

export function OverviewPage() {
  return <Placeholder title="Overview" query={useRelease()} />;
}
