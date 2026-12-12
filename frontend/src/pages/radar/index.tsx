import { useRadar } from '../../api';
import { Placeholder } from '../../components/Placeholder';

export function RadarPage() {
  return <Placeholder title="Sound Radar" query={useRadar()} />;
}
