import { PersonRecord, PhoneNumberInputs, ProviderResponse } from './types';
import * as crypto from 'crypto';

function generateId(): string {
  return crypto.randomBytes(8).toString('hex');
}

function addUnique(arr: string[], value: string): void {
  if (value && !arr.includes(value)) arr.push(value);
}

function extractLinkedInId(input: string): string | null {
  const normalized = input.toLowerCase().trim();
  const urlMatch = normalized.match(/linkedin\.com\/in\/([^\/\?&#]+)/);
  if (urlMatch) return urlMatch[1];
  if (!input.includes(' ') && !input.includes('@')) return normalized;
  return null;
}

function extractNameFromLinkedInId(id: string): { first: string; last: string } | null {
  const parts = id.split('-').filter(p => p.length > 0 && !/^\d+$/.test(p));
  if (parts.length >= 2) {
    return { first: parts[0], last: parts[parts.length - 1] };
  }
  return null;
}

function extractNameFromEmail(email: string): { first: string; last: string } | null {
  const local = email.split('@')[0].toLowerCase();
  const parts = local.split(/[._-]/).filter(p => p.length > 1 && !/^\d+$/.test(p));
  if (parts.length >= 2) {
    return { first: parts[0], last: parts[1] };
  }
  return null;
}

function extractDomain(input: string): string | null {
  if (!input) return null;
  let d = input.toLowerCase().trim();
  d = d.replace(/^https?:\/\//, '').replace(/^www\./, '');
  d = d.split('/')[0].split('?')[0];
  return d || null;
}

interface ParsedInputs {
  linkedinId: string | null;
  email: string | null;
  firstName: string | null;
  lastName: string | null;
  companyDomain: string | null;
  companyName: string | null;
  nameFromLinkedIn: { first: string; last: string } | null;
  nameFromEmail: { first: string; last: string } | null;
}

function parseInputs(inputs: PhoneNumberInputs): ParsedInputs {
  let linkedinId: string | null = null;
  if (inputs.linkedin_profile_url) {
    linkedinId = extractLinkedInId(inputs.linkedin_profile_url);
  } else if (inputs.linkedin_id) {
    linkedinId = extractLinkedInId(inputs.linkedin_id);
  }

  const email = inputs.email ? inputs.email.toLowerCase().trim() : null;
  const firstName = inputs.first_name ? inputs.first_name.toLowerCase().trim() : null;
  const lastName = inputs.last_name ? inputs.last_name.toLowerCase().trim() : null;
  const companyDomain = inputs.company_website ? extractDomain(inputs.company_website) : null;
  const companyName = inputs.company_name ? inputs.company_name.toLowerCase().trim() : null;

  return {
    linkedinId,
    email,
    firstName,
    lastName,
    companyDomain,
    companyName,
    nameFromLinkedIn: linkedinId ? extractNameFromLinkedInId(linkedinId) : null,
    nameFromEmail: email ? extractNameFromEmail(email) : null,
  };
}

export class PersonStore {
  private persons: Map<string, PersonRecord> = new Map();
  private linkedinIndex: Map<string, string> = new Map();
  private emailIndex: Map<string, string> = new Map();
  private nameIndex: Map<string, string[]> = new Map();

  private nameKey(first: string, last: string): string {
    return `${first}|${last}`;
  }

  private indexRecord(record: PersonRecord): void {
    for (const lid of record.linkedinIds) {
      this.linkedinIndex.set(lid, record.id);
    }
    for (const em of record.emails) {
      this.emailIndex.set(em, record.id);
    }
    for (const fn of record.firstNames) {
      for (const ln of record.lastNames) {
        const key = this.nameKey(fn, ln);
        const ids = this.nameIndex.get(key) ?? [];
        if (!ids.includes(record.id)) {
          ids.push(record.id);
          this.nameIndex.set(key, ids);
        }
      }
    }
  }

  findMatch(inputs: PhoneNumberInputs): { record: PersonRecord; matchedBy: string } | null {
    const p = parseInputs(inputs);

    if (p.linkedinId) {
      const id = this.linkedinIndex.get(p.linkedinId);
      if (id) return { record: this.persons.get(id)!, matchedBy: 'linkedin_id' };
    }

    if (p.email) {
      const id = this.emailIndex.get(p.email);
      if (id) return { record: this.persons.get(id)!, matchedBy: 'email' };
    }

    if (p.nameFromEmail) {
      const result = this.lookupByName(p.nameFromEmail.first, p.nameFromEmail.last, p);
      if (result) return { record: result, matchedBy: 'email_name_extraction' };
    }

    if (p.nameFromLinkedIn) {
      const result = this.lookupByName(p.nameFromLinkedIn.first, p.nameFromLinkedIn.last, p);
      if (result) return { record: result, matchedBy: 'linkedin_name_extraction' };
    }

    if (p.firstName && p.lastName) {
      const result = this.lookupByName(p.firstName, p.lastName, p);
      if (result) return { record: result, matchedBy: 'name' };
    }

    return null;
  }

  private lookupByName(first: string, last: string, p: ParsedInputs): PersonRecord | null {
    const ids = this.nameIndex.get(this.nameKey(first, last));
    if (!ids || ids.length === 0) return null;

    if ((p.companyDomain || p.companyName) && ids.length > 1) {
      for (const pid of ids) {
        const rec = this.persons.get(pid)!;
        if (p.companyDomain && rec.companyDomains.includes(p.companyDomain)) return rec;
        if (p.companyName && rec.companyNames.includes(p.companyName)) return rec;
      }
    }

    return this.persons.get(ids[0])!;
  }

  createRecord(inputs: PhoneNumberInputs, response: ProviderResponse): PersonRecord {
    const record: PersonRecord = {
      id: generateId(),
      phone_number: response.phone_number,
      status: response.status,
      confidence: response.confidence,
      linkedinIds: [],
      emails: [],
      firstNames: [],
      lastNames: [],
      companyDomains: [],
      companyNames: [],
      cachedAt: Date.now(),
      lastUpdated: Date.now(),
    };
    this.applyParsed(record, parseInputs(inputs));
    this.persons.set(record.id, record);
    this.indexRecord(record);
    return record;
  }

  enrichRecord(record: PersonRecord, inputs: PhoneNumberInputs): void {
    this.applyParsed(record, parseInputs(inputs));
    record.lastUpdated = Date.now();
    this.indexRecord(record);
  }

  private applyParsed(record: PersonRecord, p: ParsedInputs): void {
    if (p.linkedinId) addUnique(record.linkedinIds, p.linkedinId);
    if (p.email) addUnique(record.emails, p.email);
    if (p.firstName) addUnique(record.firstNames, p.firstName);
    if (p.lastName) addUnique(record.lastNames, p.lastName);
    if (p.nameFromLinkedIn) {
      addUnique(record.firstNames, p.nameFromLinkedIn.first);
      addUnique(record.lastNames, p.nameFromLinkedIn.last);
    }
    if (p.nameFromEmail) {
      addUnique(record.firstNames, p.nameFromEmail.first);
      addUnique(record.lastNames, p.nameFromEmail.last);
    }
    if (p.companyDomain) addUnique(record.companyDomains, p.companyDomain);
    if (p.companyName) addUnique(record.companyNames, p.companyName);
  }

  size(): number {
    return this.persons.size;
  }
}

export const personStore = new PersonStore();
