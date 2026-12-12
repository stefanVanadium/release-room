import { useHooks } from '../../api';
import { Placeholder } from '../../components/Placeholder';

export function HooksPage() {
  return <Placeholder title="Hook Studio" query={useHooks()} />;
}
