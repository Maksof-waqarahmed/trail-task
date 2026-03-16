import { CachedRecord, ProviderResponse, PhoneNumberInputs } from './types';

export class CacheStorage {
  private cache: Map<string, CachedRecord> = new Map();
  private readonly TTL_MS = 365 * 24 * 60 * 60 * 1000;

  get(key: string): CachedRecord | null {
    const record = this.cache.get(key);

    if (!record) {
      return null;
    }

    const age = Date.now() - record.cachedAt;
    if (age > this.TTL_MS) {
      console.log(`🕒 Cache EXPIRED for key: ${key} (age: ${Math.floor(age / 86400000)} days)`);
      this.cache.delete(key);
      return null;
    }

    console.log(`✨ Cache HIT for key: ${key}`);
    return record;
  }

  getFromAnyKey(keys: string[]): { key: string; record: CachedRecord } | null {
    for (const key of keys) {
      const record = this.get(key);
      if (record) {
        return { key, record };
      }
    }
    return null;
  }

  set(key: string, data: ProviderResponse, inputs: PhoneNumberInputs): void {
    const record: CachedRecord = {
      data,
      cachedAt: Date.now(),
      inputs
    };

    this.cache.set(key, record);
    console.log(`💾 Cached result for key: ${key}`);
  }

  setMultiple(keys: string[], data: ProviderResponse, inputs: PhoneNumberInputs): void {
    for (const key of keys) {
      this.set(key, data, inputs);
    }
  }

}

export const cacheStorage = new CacheStorage();
