import { PhoneNumberInputs, ProviderResponse } from './types';
import { fetchFromProvider } from './mockProvider';
import { generateCacheKeys } from './cacheKeyGenerator';
import { cacheStorage } from './cacheStorage';

class InFlightTracker {
  private inFlightRequests: Map<string, Promise<ProviderResponse>> = new Map();

  has(key: string): boolean {
    return this.inFlightRequests.has(key);
  }

  get(key: string): Promise<ProviderResponse> | undefined {
    return this.inFlightRequests.get(key);
  }

  set(key: string, promise: Promise<ProviderResponse>): void {
    this.inFlightRequests.set(key, promise);
    promise.finally(() => {
      this.inFlightRequests.delete(key);
    });
  }
}

const inFlightTracker = new InFlightTracker();

export async function getPhoneNumber(inputs: PhoneNumberInputs): Promise<ProviderResponse> {
  const requestId = Math.random().toString(36).substring(7);
  console.log(`\n🔍 [${requestId}] Request received:`, JSON.stringify(inputs));

  const cacheKeys = generateCacheKeys(inputs);
  const primaryKey = cacheKeys[0];

  console.log(`🔑 [${requestId}] Generated cache keys:`, cacheKeys);

  const cachedResult = cacheStorage.getFromAnyKey(cacheKeys);
  if (cachedResult) {
    console.log(`⚡ [${requestId}] Returning cached result (instant)`);
    return cachedResult.record.data;
  }

  console.log(`❌ [${requestId}] Cache MISS`);

  if (inFlightTracker.has(primaryKey)) {
    console.log(`⏳ [${requestId}] Waiting for existing in-flight request...`);
    const existingPromise = inFlightTracker.get(primaryKey)!;
    const result = await existingPromise;
    console.log(`✅ [${requestId}] Received result from in-flight request`);
    return result;
  }

  console.log(`🚀 [${requestId}] Initiating new provider request...`);

  const providerPromise = fetchFromProvider(inputs);
  inFlightTracker.set(primaryKey, providerPromise);

  try {
    const result = await providerPromise;
    cacheStorage.setMultiple(cacheKeys, result, inputs);
    console.log(`✅ [${requestId}] Provider call completed and cached`);
    return result;
  } catch (error) {
    console.error(`❌ [${requestId}] Provider call failed:`, error);
    throw error;
  }
}

