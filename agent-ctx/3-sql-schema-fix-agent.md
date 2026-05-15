# Task 3 - SQL Schema Fix Agent

## Task
Add notes and note_replies tables to supabase-helpers.ts SQL schema

## Work Completed

### 1. Added NOTES_SQL constant
- Added `NOTES_SQL` constant after `STORIES_SQL` in `/src/lib/supabase-helpers.ts`
- Contains: notes table, note_replies table, RLS policies, indexes, realtime, triggers, cleanup function

### 2. Added notes drop tables to MIGRATION_SQL
- `DROP TABLE IF EXISTS public.note_replies CASCADE;`
- `DROP TABLE IF EXISTS public.notes CASCADE;`

### 3. Added music_video_id to stories table
- Added `music_video_id TEXT` column after `music_thumbnail` in STORIES_SQL

### 4. Updated SetupResult interface
- Added `notes: SQLExecutionResult` field

### 5. Updated setupDatabase method
- Added `const notes = await runStep('Notes', NOTES_SQL)` step
- Updated success count check from 8 to 9
- Added `notes` to return object

### 6. Updated getSchemaSQL
- Added `NOTES_SQL` to the schema array

## Lint Result
- ESLint passes with zero errors
