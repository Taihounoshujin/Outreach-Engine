export interface UserResponse {
  id: string;
  email: string;
  displayName: string;
}

export interface AuthResponse {
  token: string;
  tokenType: string;
  user: UserResponse;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  email: string;
  password: string;
  displayName: string;
}

// GlobalExceptionHandler 
export interface ApiErrorBody {
  timestamp: string;
  status: number;
  error: string;
  message: string;
  path: string;
  details?: string[] | null;
}

// campaigns

export type CampaignStatus = 'DRAFT' | 'RUNNING' | 'PAUSED' | 'ARCHIVED';

export interface CampaignResponse {
  id: string;
  name: string;
  status: CampaignStatus;
  fromName: string;
  fromEmail: string;
  dailyCap: number;
  timeZone: string;
  createdAt: string; 
}

export interface CreateCampaignRequest {
  name: string;
  fromName: string;
  fromEmail: string;
  dailyCap?: number;
  timeZone?: string;
}

// sequence steps

export interface SequenceStepResponse {
  id: string;
  stepOrder: number;
  delayDays: number;
  subjectTemplate: string;
  bodyTemplate: string;
}

export interface CreateSequenceStepRequest {
  stepOrder: number;
  delayDays: number;
  subjectTemplate: string;
  bodyTemplate: string;
}

// leads

export type LeadSource = 'MANUAL' | 'CSV_IMPORT' | 'PLACES_API' | 'ENRICHMENT_API';

export interface LeadResponse {
  id: string;
  email: string;
  contactName: string | null;
  companyName: string | null;
  website: string | null;
  industry: string | null;
  city: string | null;
  region: string | null;
  source: LeadSource;
  createdAt: string;
}

export interface CreateLeadRequest {
  email: string;
  contactName?: string;
  companyName?: string;
  website?: string;
  industry?: string;
  city?: string;
  region?: string;
}

export interface Page<T> {
  content: T[];
  totalElements: number;
  totalPages: number;
  number: number; 
  size: number;
}

// enrollments

export type EnrollmentStatus =
  | 'PENDING'
  | 'ACTIVE'
  | 'COMPLETED'
  | 'REPLIED'
  | 'BOUNCED'
  | 'UNSUBSCRIBED'
  | 'FAILED';

export interface EnrollmentResponse {
  id: string;
  campaignId: string;
  leadId: string;
  leadEmail: string;
  status: EnrollmentStatus;
  currentStepOrder: number; 
  nextActionAt: string | null;
  endReason: string | null;
}