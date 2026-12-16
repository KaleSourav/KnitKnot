import '@testing-library/jest-dom/vitest';

// Route file-based fallback storage into the temp directory so tests never
// write into the repository (mirrors the Vercel serverless behaviour).
process.env.VERCEL = process.env.VERCEL || '1';
// Blank (not delete) the Redis vars: dotenv skips keys that already exist, so
// this guarantees tests always use the local fallback and never a live Redis.
process.env.UPSTASH_REDIS_REST_URL = '';
process.env.UPSTASH_REDIS_REST_TOKEN = '';
process.env.KV_REST_API_URL = '';
process.env.KV_REST_API_TOKEN = '';
