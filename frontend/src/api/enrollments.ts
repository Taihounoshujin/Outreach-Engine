import { apiFetch } from './client';
import type { EnrollmentResponse } from './types';

const base = (campaignId: string) => `/api/campaigns/${encodeURIComponent(campaignId)}/enrollments`;

export function listEnrollments(campaignId: string): Promise<EnrollmentResponse[]> {
  return apiFetch<EnrollmentResponse[]>(base(campaignId));
}
export function enrollLeads(campaignId: string, leadIds: string[]): Promise<EnrollmentResponse[]> {
  return apiFetch<EnrollmentResponse[]>(base(campaignId), {
    method: 'POST',
    body: JSON.stringify({ leadIds }),
  });
}

export function markReplied(campaignId: string, enrollmentId: string): Promise<EnrollmentResponse> {
  return apiFetch<EnrollmentResponse>(
    `${base(campaignId)}/${encodeURIComponent(enrollmentId)}/replied`,
    { method: 'POST' },
  );
}