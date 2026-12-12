import { useParams } from 'react-router';
import { useClipperHome } from '../../api';
import { Placeholder } from '../../components/Placeholder';

export function ClipperPage() {
  const { token = '' } = useParams();
  return <Placeholder title="Clipper" query={useClipperHome(token)} />;
}
