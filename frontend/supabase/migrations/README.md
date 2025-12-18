# Supabase Database Migrations

This directory contains SQL migration files for the OpeningSignal database.

## How to Apply Migrations

### Option 1: Using Supabase Dashboard (Recommended for Quick Setup)

1. Go to your Supabase project dashboard: https://app.supabase.com/project/ophczyptgannnsfpiylm
2. Navigate to **SQL Editor** in the left sidebar
3. Click **New Query**
4. Copy the contents of the migration file (e.g., `add_sos_columns_to_restaurants.sql`)
5. Paste it into the SQL editor
6. Click **Run** to execute the migration

### Option 2: Using Supabase CLI

If you have the Supabase CLI installed:

```bash
# Navigate to the frontend directory
cd /Users/davidyang/Desktop/cs/openingsignal/frontend

# Link to your Supabase project (first time only)
supabase link --project-ref ophczyptgannnsfpiylm

# Run migrations
supabase db push
```

### Option 3: Manual SQL Execution

You can also connect directly to your Supabase database using a PostgreSQL client and execute the SQL files manually.

## Migration Files

- `add_sos_columns_to_restaurants.sql` - Adds SOS (Secretary of State) business filing data columns to the restaurants table

## New Columns Added

The following columns have been added to the `restaurants` table:

| Column | Type | Description |
|--------|------|-------------|
| `business_description` | TEXT | Business description from SOS purpose statement |
| `authorized_employees` | JSONB | Array of authorized agent employees with names/addresses |
| `management_structure` | TEXT | How the LLC is managed (e.g., "Member-Managed") |
| `sos_filing_date` | DATE | Date when business was filed with Secretary of State |
| `sos_status` | TEXT | Current SOS status (e.g., "Active", "Suspended") |
| `sos_last_updated` | TIMESTAMP | Last updated timestamp from SOS |

**Note:** People data including organizers, managers, agents, and signatories from CA SOS documents is stored in the existing `people` column. Each person entry includes:
- `name` - Person's name
- `role` - Their role (Organizer, Manager, Agent, etc.)
- `address` - Their address (if available)
- `source` - Data source (e.g., "ca_sos")
- `document_type` - Type of SOS document (e.g., "Initial Filing", "Statement of Information")
- `document_date` - Date of the document (e.g., "10/1/2024")

## Frontend Integration

These columns are already integrated into the frontend:

- **TypeScript types**: Updated in `src/lib/api.ts`
- **API routes**: Updated to include new columns in responses
- **UI components**:
  - Restaurant cards display `restaurant_type` as "Service Type"
  - Restaurant cards display `business_description` as "Specialty"
  - SOS data is shown in an expandable "SOS Business Filing" section
