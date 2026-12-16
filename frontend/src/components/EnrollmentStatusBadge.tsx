import type { EnrollmentStatus } from '../api/types';

const LABELS: Record<EnrollmentStatus, string> = {
  PENDING: 'Pending',
  ACTIVE: 'Active',
  COMPLETED: 'Completed',
  REPLIED: 'Replied',
  BOUNCED: 'Bounced',
  UNSUBSCRIBED: 'Unsubscribed',
  FAILED: 'Failed',
};

const TONE: Record<EnrollmentStatus, string> = {
  PENDING: 'draft',
  ACTIVE: 'running',
  COMPLETED: 'archived',
  REPLIED: 'running',
  BOUNCED: 'paused',
  UNSUBSCRIBED: 'archived',
  FAILED: 'paused',
};

export function EnrollmentStatusBadge({ status }: { status: EnrollmentStatus }) {
  return <span className={`badge badge-${TONE[status]}`}>{LABELS[status]}</span>;
}
