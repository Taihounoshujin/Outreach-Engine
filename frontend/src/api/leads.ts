import { apiFetch } from './client';
import type { CreateLeadRequest, LeadResponse, Page } from './types';

export function listLeads(page: number, size = 25): Promise<Page<LeadResponse>> {
  const params = new URLSearchParams({
    page: String(page),
    size: String(size),
    sort: 'createdAt,desc',
  });
  return apiFetch<Page<LeadResponse>>(`/api/leads?${params}`);
}

export function createLead(request: CreateLeadRequest): Promise<LeadResponse> {
  return apiFetch<LeadResponse>('/api/leads', {
    method: 'POST',
    body: JSON.stringify(request),
  });
}

export function deleteLead(id: string): Promise<void> {
  return apiFetch<void>(`/api/leads/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export const MAX_BATCH_SIZE = 500;

export function createLeadsBatch(requests: CreateLeadRequest[]): Promise<LeadResponse[]> {
  return apiFetch<LeadResponse[]>('/api/leads/batch', {
    method: 'POST',
    body: JSON.stringify(requests),
  });
}