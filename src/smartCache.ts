import { PhoneNumberInputs, ProviderResponse } from './types';
import { fetchFromProvider } from './mockProvider';
import { personStore } from './personStore';

class InFlightTracker {
  private inFlight: Map<string, Promise<ProviderResponse>> = new Map();

  has(key: string): boolean { return this.inFlight.has(key); }
  get(key: string): Promise<ProviderResponse> | undefined { return this.inFlight.get(key); }

  set(key: string, promise: Promise<ProviderResponse>): void {
    this.inFlight.set(key, promise);
    promise.finally(() => this.inFlight.delete(key));
  }
}

const inFlightTracker = new InFlightTracker();

function makeInFlightKey(inputs: PhoneNumberInputs): string {
  return [
    inputs.linkedin_id,
    inputs.linkedin_profile_url,
    inputs.email,
    inputs.first_name,
    inputs.last_name,
    inputs.company_website,
    inputs.company_name,
  ].filter(Boolean).join('|') || JSON.stringify(inputs);
}

export async function getPhoneNumber(inputs: PhoneNumberInputs): Promise<ProviderResponse> {
  const match = personStore.findMatch(inputs);
  if (match) {
    personStore.enrichRecord(match.record, inputs);
    return {
      phone_number: match.record.phone_number,
      status: match.record.status,
      confidence: match.record.confidence,
      timestamp: match.record.cachedAt,
    };
  }

  const inFlightKey = makeInFlightKey(inputs);
  if (inFlightTracker.has(inFlightKey)) {
    return await inFlightTracker.get(inFlightKey)!;
  }

  const providerPromise = fetchFromProvider(inputs).then(result => {
    personStore.createRecord(inputs, result);
    return result;
  });

  inFlightTracker.set(inFlightKey, providerPromise);
  return await providerPromise;
}
