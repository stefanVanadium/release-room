import { useParams } from 'react-router';
import { useBounties, useBounty } from '../../api';
import { Placeholder } from '../../components/Placeholder';

export function BountiesPage() {
  return <Placeholder title="Bounties" query={useBounties()} />;
}

export function BountyNewPage() {
  return <Placeholder title="New bounty" query={useBounties()} />;
}

export function BountyDetailPage() {
  const { id = '' } = useParams();
  return <Placeholder title="Bounty" query={useBounty(id)} />;
}
