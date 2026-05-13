import { NextResponse } from 'next/server'
import { SupabaseSetup } from '@/lib/supabase-helpers'

// GET /api/sql-schema — Return the full SQL schema as plain text for copy-paste
export async function GET() {
  const setup = new SupabaseSetup()
  const sql = setup.getSchemaSQL()
  return new NextResponse(sql, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'no-cache',
    },
  })
}
