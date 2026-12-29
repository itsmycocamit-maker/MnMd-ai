import { ModulePlaceholder } from '../components/ModulePlaceholder';

export function CreatorPage() {
  return (
    <ModulePlaceholder
      moduleCode="Module B"
      title="Creator Platform"
      phase="Foundation Ready"
      description="Give Indian and global creators a private workspace for profiles, authorised social connections, campaign applications, and verified INR earnings."
      dataBoundary="Public discovery projections strip contactEmail, baseRatePaise, and earnings totals. Only the owning creator (or authorised admin) can access private creator fields."
      provenanceDefaults={['self_reported', 'verified', 'live']}
      capabilities={[
        {
          title: 'Creator profiles & handle uniqueness',
          detail: 'Schema prepared with separate public vs owner-only API response projections.',
          status: 'Schema Ready',
        },
        {
          title: 'Authorised social account connections',
          detail:
            'social_accounts table tracks OAuth status, lastSyncedAt, and followerProvenance.',
          status: 'Schema Ready',
        },
        {
          title: 'Campaign applications & INR fee proposals',
          detail: 'Structured application schema using integer paise and approval tracking.',
          status: 'Schema Ready',
        },
        {
          title: 'Audience insights & verified payouts',
          detail: 'Will strictly require authorised APIs — zero fabricated influencer stats.',
          status: 'Planned',
        },
      ]}
    />
  );
}
