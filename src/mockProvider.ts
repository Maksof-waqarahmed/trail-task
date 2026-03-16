import { PhoneNumberInputs, ProviderResponse } from './types';

export async function fetchFromProvider(inputs: PhoneNumberInputs): Promise<ProviderResponse> {
  console.log('📞 Calling expensive 3rd-party provider...', JSON.stringify(inputs));

  await new Promise(resolve => setTimeout(resolve, 2000));

  const mockPhoneNumber = generateMockPhone(inputs);

  const response: ProviderResponse = {
    phone_number: mockPhoneNumber,
    status: mockPhoneNumber ? 'found' : 'not_found',
    confidence: mockPhoneNumber ? Math.random() * 0.3 + 0.7 : undefined,
    timestamp: Date.now()
  };

  console.log('✅ Provider responded:', response);
  return response;
}

function generateMockPhone(inputs: PhoneNumberInputs): string | null {
  const seed = [
    inputs.linkedin_id,
    inputs.linkedin_profile_url,
    inputs.first_name,
    inputs.last_name,
    inputs.email,
    inputs.company_website,
    inputs.city,
    inputs.job_title,
    inputs.company_name
  ].filter(Boolean).join('|');

  if (!seed) {
    return null;
  }

  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = ((hash << 5) - hash) + seed.charCodeAt(i);
    hash = hash & hash;
  }

  const phoneNum = Math.abs(hash) % 9000000000 + 1000000000;
  return `+1${phoneNum}`.substring(0, 12);
}
