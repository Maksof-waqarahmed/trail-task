import express, { Request, Response, NextFunction, Express } from 'express';
import cors from 'cors';
import { getPhoneNumber } from './smartCache';
import { PhoneNumberInputs } from './types';

const app: Express = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

// Request logging middleware
app.use((req: Request, res: Response, next: NextFunction) => {
  const timestamp = new Date().toISOString();
  console.log(`[${timestamp}] ${req.method} ${req.path}`);
  next();
});

// ============================================================================
// ROUTES
// ============================================================================

/**
 * POST /api/phone-lookup
 * Main endpoint for phone number lookup
 *
 * Body: PhoneNumberInputs (any combination of 9 fields)
 */
app.post('/api/phone-lookup', async (req: Request, res: Response) => {
  const startTime = Date.now();

  try {
    // Validate request body
    if (!req.body || typeof req.body !== 'object') {
      return res.status(400).json({
        success: false,
        error: 'Invalid request body. Expected JSON object with phone lookup inputs.',
        example: {
          first_name: 'John',
          last_name: 'Doe',
          linkedin_profile_url: 'https://linkedin.com/in/johndoe'
        }
      });
    }

    const inputs: PhoneNumberInputs = req.body;

    // Validate at least some identifying information is provided
    const hasData = Object.keys(inputs).length > 0;
    if (!hasData) {
      return res.status(400).json({
        success: false,
        error: 'No input data provided. Please provide at least one field.',
        supportedFields: [
          'first_name', 'last_name', 'linkedin_id', 'linkedin_profile_url',
          'company_name', 'company_website', 'job_title', 'email', 'city'
        ]
      });
    }

    // Perform lookup
    const result = await getPhoneNumber(inputs);
    const duration = Date.now() - startTime;

    // Determine if result came from cache (sub-50ms = likely cached)
    const fromCache = duration < 50;

    // Return response
    res.json({
      success: result.status === 'found',
      data: {
        phone_number: result.phone_number,
        status: result.status,
        confidence: result.confidence
      },
      metadata: {
        cached: fromCache,
        duration_ms: duration,
        timestamp: new Date().toISOString()
      }
    });

  } catch (error) {
    console.error('Error in phone lookup:', error);
    const duration = Date.now() - startTime;

    res.status(500).json({
      success: false,
      error: 'Internal server error',
      message: error instanceof Error ? error.message : 'Unknown error',
      metadata: {
        duration_ms: duration,
        timestamp: new Date().toISOString()
      }
    });
  }
});

/**
 * POST /api/phone-lookup/batch
 * Batch phone number lookup (multiple requests at once)
 *
 * Body: { requests: PhoneNumberInputs[] }
 */
app.post('/api/phone-lookup/batch', async (req: Request, res: Response) => {
  const startTime = Date.now();

  try {
    if (!req.body.requests || !Array.isArray(req.body.requests)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid request. Expected { requests: [...] } array.'
      });
    }

    const requests: PhoneNumberInputs[] = req.body.requests;

    if (requests.length === 0) {
      return res.status(400).json({
        success: false,
        error: 'No requests provided'
      });
    }

    if (requests.length > 100) {
      return res.status(400).json({
        success: false,
        error: 'Too many requests. Maximum 100 per batch.'
      });
    }

    // Process all requests in parallel
    const results = await Promise.all(
      requests.map(async (inputs, index) => {
        try {
          const result = await getPhoneNumber(inputs);
          return {
            index,
            success: true,
            data: {
              phone_number: result.phone_number,
              status: result.status,
              confidence: result.confidence
            }
          };
        } catch (error) {
          return {
            index,
            success: false,
            error: error instanceof Error ? error.message : 'Unknown error'
          };
        }
      })
    );

    const duration = Date.now() - startTime;
    const successCount = results.filter(r => r.success).length;

    res.json({
      success: true,
      results,
      metadata: {
        total_requests: requests.length,
        successful: successCount,
        failed: requests.length - successCount,
        duration_ms: duration,
        avg_duration_ms: Math.round(duration / requests.length),
        timestamp: new Date().toISOString()
      }
    });

  } catch (error) {
    console.error('Error in batch lookup:', error);
    const duration = Date.now() - startTime;

    res.status(500).json({
      success: false,
      error: 'Internal server error',
      message: error instanceof Error ? error.message : 'Unknown error',
      metadata: {
        duration_ms: duration,
        timestamp: new Date().toISOString()
      }
    });
  }
});

app.use((req: Request, res: Response) => {
  res.status(404).json({
    success: false,
    error: 'Endpoint not found',
    path: req.path,
    method: req.method,
    availableEndpoints: [
      'POST /api/phone-lookup',
      'POST /api/phone-lookup/batch',
      'GET /api/cache/stats',
      'DELETE /api/cache'
    ]
  });
});


app.use((err: Error, req: Request, res: Response, next: NextFunction) => {
  console.error('Unhandled error:', err);
  res.status(500).json({
    success: false,
    error: 'Internal server error',
    message: err.message
  });
});


app.listen(PORT, () => {

  console.log('╚════════════════════════════════════════════════════════════╝');
  console.log(`\n🚀 Server running on http://localhost:${PORT}`);
  console.log('\n📖 See postman.collection.json for usage');
  console.log('═══════════════════════════════════════════════════════════\n');
});

export default app;
