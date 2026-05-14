# Task 2-api: Add DELETE endpoint to /api/messages/route.ts

## Summary
Added DELETE handler and `deleted_for` column support to the messages API route.

## Changes Made

### File: `/src/app/api/messages/route.ts`

1. **`addMissingMessageColumns()`** — Extended to handle `deleted_for` column:
   - Return type now includes `deleted_for: boolean`
   - Added `deleted_for` to `columnsToAdd` check
   - Column definition: `TEXT DEFAULT NULL`
   - Uses `colDefs` map for consistent column type definitions across RPC and Management API paths

2. **GET handler** — Added `deleted_for` filtering:
   - Checks if `deleted_for` column exists via `checkColumnExists()`
   - Includes `deleted_for` in dynamic select string
   - Post-query filter: splits `deleted_for` by comma, excludes messages where current user's ID is present
   - Uses `filteredMessages` for all downstream processing (profiles, enrichment)

3. **DELETE handler** — New exported function with two modes:
   - **`unsend`**: Verifies ownership (sender_id === user_id, 403 if not), sets `is_deleted = true`, deletes all `message_reactions`, returns `{ success: true }`
   - **`delete_for_me`**: Checks `deleted_for` column existence; if available, appends user_id to comma-separated list; falls back to `is_deleted = true` if column unavailable or update fails

## Lint Status
Passes clean with no errors.
