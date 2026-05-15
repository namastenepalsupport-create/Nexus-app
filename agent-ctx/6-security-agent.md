# Task 6 - Security Agent

## Task: Security Hardening and Production Readiness

## Summary of Changes

### 1. Rate Limiting (`/src/lib/rate-limit.ts`) - NEW FILE
- Simple in-memory Map-based rate limiter
- `rateLimit(identifier, limit, windowMs)` returns `{ allowed, remaining, resetAt }`
- `getIdentifierFromRequest(req)` extracts IP from x-forwarded-for or x-real-ip headers
- Auto-cleanup of expired entries every 60 seconds

### 2. Search API Sanitization (`/src/app/api/search/route.ts`)
- Added `sanitizeSearchQuery()` to trim, limit to 100 chars, and escape `%`, `_`, `\` characters
- Added rate limiting (30 requests/minute per IP)
- Query variable renamed from `query` to `rawQuery` for clarity, then sanitized before use

### 3. Messages API Validation (`/src/app/api/messages/route.ts`)
- Added rate limiting (30 req/min per IP)
- UUID format validation for `sender_id` and `receiver_id`
- Sender existence verification against profiles table (returns 401 if not found)
- Message content HTML stripping via `stripHtml()` (prevents stored XSS)
- Message length cap at 5000 characters
- Uses sanitized message in `insertMessage()` instead of raw input

### 4. Posts API Validation (`/src/app/api/posts/route.ts`)
- Added rate limiting on POST (20 req/min per IP)
- UUID format validation for `user_id` on POST and DELETE
- User existence verification against profiles table
- Caption length cap at 2000 characters
- Media type allowlist validation (must be 'image', 'video', or 'text')
- DELETE: User existence verification before allowing deletion

### 5. Sensitive Key Removal (`/src/lib/supabase-helpers.ts`)
- Removed hardcoded `SUPABASE_SERVICE_ROLE_KEY` JWT token
- Removed hardcoded `SUPABASE_ANON_KEY` JWT token
- Now reads from `process.env.SUPABASE_SERVICE_ROLE_KEY` and `process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `PROJECT_REF` derived dynamically from `SUPABASE_URL` instead of hardcoded

### 6. Security Headers Middleware (`/src/middleware.ts`) - NEW FILE
- X-Content-Type-Options: nosniff
- X-Frame-Options: DENY
- X-XSS-Protection: 1; mode=block
- Referrer-Policy: strict-origin-when-cross-origin
- Applied to all routes except static assets

## Lint Status
- `bun run lint` passes with no errors
