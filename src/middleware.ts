import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

/**
 * Middleware that adds security-related HTTP headers to every response.
 * These headers help protect against common web vulnerabilities:
 *
 * - X-Content-Type-Options: nosniff  → prevents MIME-type sniffing
 * - X-Frame-Options: DENY           → prevents clickjacking via iframes
 * - X-XSS-Protection: 1; mode=block → triggers XSS filter in older browsers
 * - Referrer-Policy: strict-origin-when-cross-origin → limits referrer leakage
 */
export function middleware(request: NextRequest) {
  const response = NextResponse.next()

  response.headers.set('X-Content-Type-Options', 'nosniff')
  response.headers.set('X-Frame-Options', 'DENY')
  response.headers.set('X-XSS-Protection', '1; mode=block')
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin')

  return response
}

// Apply to all routes except static assets and Next.js internals
export const config = {
  matcher: [
    /*
     * Match all request paths except:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - public folder assets
     */
    '/((?!_next/static|_next/image|favicon\\.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}
