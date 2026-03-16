export interface PhoneNumberInputs {
  first_name?: string;
  last_name?: string;
  linkedin_id?: string;
  linkedin_profile_url?: string;
  company_name?: string;
  company_website?: string;
  job_title?: string;
  email?: string;
  city?: string;
}

export interface ProviderResponse {
  phone_number: string | null;
  status: 'found' | 'not_found' | 'error';
  confidence?: number;
  timestamp?: number;
}

export interface CachedRecord {
  data: ProviderResponse;
  cachedAt: number;
  inputs: PhoneNumberInputs;
}

export interface NormalizedInputs {
  firstName?: string;
  lastName?: string;
  linkedinId?: string;
  companyDomain?: string;
  email?: string;
}

export interface PersonRecord {
  id: string;
  phone_number: string | null;
  status: 'found' | 'not_found' | 'error';
  confidence?: number;
  linkedinIds: string[];
  emails: string[];
  firstNames: string[];
  lastNames: string[];
  companyDomains: string[];
  companyNames: string[];
  cachedAt: number;
  lastUpdated: number;
}
