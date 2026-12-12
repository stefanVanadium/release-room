import { useParams } from 'react-router';
import { useReport } from '../../api';
import { Placeholder } from '../../components/Placeholder';

export function ReportPage() {
  const { id = '' } = useParams();
  return <Placeholder title="Campaign report" query={useReport(id)} />;
}
