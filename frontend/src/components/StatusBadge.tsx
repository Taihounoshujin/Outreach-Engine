import type { CampaignStatus } from '../api/types';

const LABELS: Record<CampaignStatus, string> = {
  DRAFT: 'Draft',
  RUNNING: 'Running',
  PAUSED: 'Paused',
  ARCHIVED: 'Archived',
};

export function StatusBadge({ status }: { status: CampaignStatus }) {
  return <span className={`badge badge-${status.toLowerCase()}`}>{LABELS[status]}</span>;
}
