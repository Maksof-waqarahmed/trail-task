import { PhoneNumberInputs, NormalizedInputs } from './types';
import * as crypto from 'crypto';

export function generateCacheKeys(inputs: PhoneNumberInputs): string[] {
  const normalized = normalizeInputs(inputs);
  const keys: string[] = [];

  if (normalized.linkedinId) {
    keys.push(`linkedin:${normalized.linkedinId}`);
  }

  if (normalized.email) {
    keys.push(`email:${normalized.email}`);
  }

  if (normalized.firstName && normalized.lastName && normalized.companyDomain) {
    keys.push(`person:${normalized.firstName}|${normalized.lastName}|${normalized.companyDomain}`);
  }

  if (normalized.firstName && normalized.lastName) {
    keys.push(`name:${normalized.firstName}|${normalized.lastName}`);
  }

  if (keys.length === 0) {
    keys.push(generateFallbackKey(inputs));
  }

  return keys;
}

export function getPrimaryCacheKey(inputs: PhoneNumberInputs): string {
  const keys = generateCacheKeys(inputs);
  return keys[0];
}

function normalizeInputs(inputs: PhoneNumberInputs): NormalizedInputs {
  const normalized: NormalizedInputs = {};

  if (inputs.first_name) {
    normalized.firstName = inputs.first_name.toLowerCase().trim();
  }
  if (inputs.last_name) {
    normalized.lastName = inputs.last_name.toLowerCase().trim();
  }

  if (inputs.linkedin_profile_url) {
    normalized.linkedinId = extractLinkedInId(inputs.linkedin_profile_url);
  } else if (inputs.linkedin_id) {
    normalized.linkedinId = inputs.linkedin_id.toLowerCase().trim();
  }

  if (inputs.company_website) {
    normalized.companyDomain = extractDomain(inputs.company_website);
  }

  if (inputs.email) {
    normalized.email = inputs.email.toLowerCase().trim();
  }

  return normalized;
}

function extractLinkedInId(url: string): string {
  const normalized = url.toLowerCase().trim();
  const match = normalized.match(/linkedin\.com\/in\/([^\/\?]+)/);
  return match ? match[1] : normalized;
}

function extractDomain(url: string): string {
  let domain = url.toLowerCase().trim();
  domain = domain.replace(/^https?:\/\//, '');
  domain = domain.replace(/^www\./, '');
  domain = domain.split('/')[0].split('?')[0];
  return domain;
}

function generateFallbackKey(inputs: PhoneNumberInputs): string {
  const sortedKeys = Object.keys(inputs).sort();
  const stableString = sortedKeys
    .map(key => `${key}:${(inputs as any)[key]}`)
    .join('|');

  const hash = crypto
    .createHash('sha256')
    .update(stableString)
    .digest('hex')
    .substring(0, 16);

  return `hash:${hash}`;
}
