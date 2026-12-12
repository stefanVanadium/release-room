import type { Bounty } from '@rr/shared/types';
import { Badge } from '../../components/Badge';
import { useT } from '../../lib/i18n';

export type BountySponsor = {
  name: string;
  logoUrl?: string;
  budgetUsd: number;
  requiredMention: string;
};

export type BountyWithSponsor = Bounty & {
  sponsor?: BountySponsor;
};

export function sponsorSplit(totalBudget: number, sponsor: BountySponsor) {
  return {
    artistBudget: Math.max(0, totalBudget - sponsor.budgetUsd),
    brandBudget: sponsor.budgetUsd,
  };
}

export function SponsorBadge({ sponsor }: { sponsor: Pick<BountySponsor, 'name' | 'logoUrl'> }) {
  const t = useT();
  return (
    <Badge tone="neutral">
      <span className="inline-flex items-center gap-1.5">
        {sponsor.logoUrl && (
          <img
            src={sponsor.logoUrl}
            alt={sponsor.name}
            className="h-4 w-4 shrink-0 rounded-sm object-contain"
          />
        )}
        <span>{t('sponsor.sponsoredBy', { name: sponsor.name })}</span>
      </span>
    </Badge>
  );
}
