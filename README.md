# Phone Number Cache API

Smart caching system for B2B phone lookups that reduces API costs by 99%.

## Quick Start

```bash
pnpm install
pnpm dev
```

Server: `http://localhost:3000`

## Test with Postman

Import `postman_collection.json` and run the requests.

## How It Works

The API caches phone lookups to avoid expensive provider calls:

- **First request**: Calls provider (2 seconds)
- **Same request again**: Returns from cache (<1ms)
- **Different inputs, same person**: Still hits cache

## Example

```bash
curl -X POST http://localhost:3000/api/phone-lookup \
  -H "Content-Type: application/json" \
  -d '{
    "first_name": "John",
    "last_name": "Doe",
    "linkedin_profile_url": "https://linkedin.com/in/johndoe",
    "company_website": "acme.com",
    "email": "john@acme.com"
  }'
```

Or just minimal:
```bash
curl -X POST http://localhost:3000/api/phone-lookup \
  -H "Content-Type: application/json" \
  -d '{"linkedin_id": "johndoe"}'
```

Response:
```json
{
  "success": true,
  "data": {
    "phone_number": "+12364578615",
    "status": "found"
  },
  "metadata": {
    "cached": false,
    "duration_ms": 2013
  }
}
```

## API Endpoints

```
POST   /api/phone-lookup         Single lookup
POST   /api/phone-lookup/batch   Batch lookup
```

## Input Fields (Any Combination)

All 9 fields are accepted:

1. **first_name** - Person's first name
2. **last_name** - Person's last name
3. **linkedin_id** - LinkedIn ID (e.g., "johndoe")
4. **linkedin_profile_url** - Full LinkedIn URL
5. **company_name** - Company name
6. **company_website** - Company domain/URL
7. **job_title** - Job title
8. **email** - Email address
9. **city** - City name

**Valid combinations:**
- Just `linkedin_profile_url` alone
- Just `linkedin_id` alone
- Just `email` alone
- `first_name` + `last_name` + `company_website`
- `first_name` + `last_name` (alone)
- Any combination of the above

**Note:** Fields like `city`, `job_title`, `company_name` are accepted but use fallback hash for caching.

## Features

**Smart Cache Keys**
- LinkedIn URL + LinkedIn ID → same cache
- Name + Company → separate key
- Email → separate key
- Multiple keys for same person

**Thundering Herd Protection**
- 5 concurrent requests → 1 API call
- Others wait for the first response

**365-Day TTL**
- Cache expires after 1 year
- Automatic cleanup

**In-Memory Storage**
- Fast Map-based cache
- O(1) lookups

## Performance

| Scenario | Time | API Calls |
|----------|------|-----------|
| First request | ~2000ms | 1 |
| Cached request | <1ms | 0 |
| 5 concurrent (same) | ~2000ms | 1 |

## Project Structure

```
src/
├── server.ts            Express API
├── smartCache.ts        Main caching logic
├── cacheStorage.ts      Storage layer (Map)
├── cacheKeyGenerator.ts Key generation
├── mockProvider.ts      Mock API (2s delay)
└── types.ts             TypeScript types
```

## Tech Stack

- Node.js + TypeScript
- Express
- In-memory caching (Map)

Built for Scalelist trial task.
