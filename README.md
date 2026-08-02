# Household Grocery List

A mobile-friendly React + Vite + Supabase app for tracking what is currently at home and what needs to be bought next, grouped by household.

## Features

- First screen for choosing or creating a household
- Two shared lists per household: `At Home` and `Shopping List`
- Household-specific location labels with a `Create new location` option
- Items can belong to multiple locations at once
- Quantity plus unit labels such as `bottles`, `packages`, `kg`, and `lb`
- Quick `-` and `+` quantity controls for `At Home`
- Quantity automatically moves an item to `Shopping List` when it reaches `0`
- Edit, delete, `Finished`, and `Bought` actions
- Helpful loading, error, and empty states
- Responsive, tap-friendly layout designed for phones first

## Tech Stack

- React
- Vite
- Supabase

## Setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Create a local environment file:

   ```bash
   cp .env.example .env
   ```

   On Windows PowerShell:

   ```powershell
   Copy-Item .env.example .env
   ```

3. Add your Supabase project values to `.env` or `.env.local`:

   ```env
   VITE_SUPABASE_URL=your-project-url
   VITE_SUPABASE_ANON_KEY=your-anon-key
   ```

4. Run the SQL in [supabase/setup.sql](/C:/Users/02bij/Grocery-list/household-grocery-list/supabase/setup.sql) in the Supabase SQL Editor.

   This creates or updates:

   - `public.households`
   - `public.household_locations`
   - `public.items`
   - `household_id`, `location`, `locations`, and `quantity_unit` columns
   - grants and row-level security policies for anon access

5. Start the app:

   ```bash
   npm run dev
   ```

## Build

Run:

```bash
npm run build
```

## Notes

- The app reads and writes from `public.households`, `public.household_locations`, and `public.items`.
- Existing items are assigned to a default `Shared Home` household when the migration runs.
- Supabase keys are loaded from Vite environment variables only.
- If environment variables or schema updates are missing, the UI shows a helpful message instead of crashing.
