# HANDMEOVER

**Good clothes deserve another story.**

HANDMEOVER is a peer-to-peer clothing barter platform where members exchange garments they no longer wear for pieces they genuinely want — with zero monetary checkout, no seller fees, and full exchange transparency.

## Core Features

- **Public Editorial Landing & Legal Pages**: Brand showcase, live available closet preview, category browsing, Exchange Guidelines (`/guidelines`), Privacy Policy (`/privacy`), and Community Terms (`/terms`).
- **Authentication & Onboarding**: Email/password sign up, login, logout, password reset, PKCE auth callback (`/auth/callback`), and guided onboarding (`/onboarding`) with optional skip for non-required fields.
- **Profiles & Preferences**: Public wardrobe profiles (`/u/[username]`) with active listings, real completed swap counts, and verified reviews; private settings (`/settings`) for category-specific sizes (tops, bottoms, dresses, outerwear, shoes), preferred styles/categories, avatar upload, and password management.
- **My Closet (`/closet`)**: Create, edit, pause/unpause, and delete listings with multi-image uploads (up to 5 JPEG/PNG/WebP images via Supabase Storage).
- **Explore & Matching Engine (`/explore`)**: Search by title/description/brand, filter by category, size, condition, style, and city/region, and rank listings with a transparent relevance score (`Recommended for you`, `Matches your size`, `Similar to your style`, `Near you`, `Recently added`).
- **Wishlist (`/wishlist`)**: Save/remove items with live availability status updates.
- **Transactional Exchange System (`/exchanges`)**: Propose swaps using 1+ items from your closet, counter-propose, accept (atomically reserving items with PostgreSQL `FOR UPDATE` row locking), decline/cancel, dual-party confirm, mark handover in progress, dual-party complete, and inspect full activity timelines.
- **Exchange-Scoped Realtime Messaging (`/messages`)**: Private conversations tied strictly to active/pending exchanges with Supabase Realtime updates and unread indicators.
- **In-App Notifications (`/notifications`)**: Database-backed & Realtime notifications for proposals, counter-offers, acceptances, completions, and messages.
- **Reviews & Moderation (`/admin`)**: Post-completion reviews on public profiles, listing/user reporting, and a server-verified moderation console for reviewing reports, removing listings, and suspending accounts.

## Tech Stack

- **Framework**: Next.js 16 (App Router, TypeScript)
- **Styling & UI**: Tailwind CSS v4, Radix UI primitives, Lucide icons, Sonner toasts
- **Typography**: DM Serif Display & Manrope via `next/font/google`
- **Backend**: Supabase (Auth, PostgreSQL, Row Level Security, RPC transactions, Storage, Realtime)
- **Validation**: React Hook Form + Zod
- **Testing**: Vitest (unit/logic) + Playwright (E2E)
- **Hosting Target**: Vercel (free tier) + Supabase (free tier)

## Project Structure

```text
src/
  app/                  Next.js App Router pages & API routes
  components/           Reusable UI primitives, layout, forms, dialogs
  lib/
    supabase/           Browser, server, and server-only admin Supabase clients
    constants.ts        Categories, conditions, size tables, upload limits
    exchange-state.ts   Turn-based proposal and exchange state helpers
    matching.ts         Transparent size/style/location scoring engine
    queries.ts          Server viewer context helper
    rate-limit.ts       Sliding-window rate limiter
    validation.ts       Zod schemas and image validation helpers
  types/                TypeScript database models
  proxy.ts              Next.js 16 session refresh & protected route guard
supabase/
  migrations/
    0001_initial_schema.sql    16 relational tables, constraints, indexes, Realtime
    0002_rls_and_storage.sql   RLS policies, guards, and storage bucket policies
    0003_exchange_rpcs.sql     Transactional exchange RPCs and notification triggers
tests/
  unit/                 Vitest test suites
  e2e/                  Playwright browser test suites
```

## Local Setup

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **Create environment file**:
   Copy `.env.example` to `.env.local` and fill in your Supabase project values:
   ```bash
   cp .env.example .env.local
   ```
   Required variables:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY` (server-only; never expose to the browser)
   - `NEXT_PUBLIC_SITE_URL` (`http://localhost:3000` locally)

3. **Run database migrations in Supabase**:
   Run the three SQL files in `supabase/migrations/` in order (`0001_initial_schema.sql`, `0002_rls_and_storage.sql`, `0003_exchange_rpcs.sql`) via either the Supabase SQL Editor or the Supabase CLI (`supabase db push`).

4. **Verify Storage buckets**:
   `0002_rls_and_storage.sql` automatically creates the `clothing-images` (5MB limit) and `avatars` (2MB limit) buckets with public read and `<user_id>/*` owner write/delete policies.

5. **Configure Supabase Authentication & Google (Gmail) OAuth**:
   In Supabase Dashboard → **Authentication → URL Configuration**:
   - Set **Site URL** to `http://localhost:3000` (or your Vercel production URL).
   - Add **Redirect URLs**:
     - `http://localhost:3000/auth/callback`
     - `https://your-app.vercel.app/auth/callback`

   To enable **Continue with Google (Gmail)**:
   - In Google Cloud Console → **APIs & Services → Credentials**, create an **OAuth 2.0 Client ID** (Web application) and add `https://<your-project-ref>.supabase.co/auth/v1/callback` as an Authorized Redirect URI.
   - In Supabase Dashboard → **Authentication → Providers → Google**, toggle **Enable Sign in with Google** and paste the Client ID and Client Secret.

6. **Grant an initial Admin (optional)**:
   Insert your user's UUID into `public.admin_roles` via the Supabase SQL Editor:
   ```sql
   insert into public.admin_roles (user_id, role)
   values ('YOUR-USER-UUID', 'admin');
   ```

7. **Start development server**:
   ```bash
   npm run dev
   ```

## Testing

- **Typecheck & Lint**:
  ```bash
  npm run typecheck
  npm run lint
  ```
- **Unit & Logic Tests (Vitest)**:
  ```bash
  npm test
  ```
- **End-to-End Tests (Playwright)**:
  ```bash
  npm run build
  npx playwright install chromium
  npm run test:e2e
  ```
  Note: `tests/e2e/exchange-journey.spec.ts` executes the full two-user registration, onboarding, listing upload, proposal, messaging, completion, review, and isolation suite when `.env.local` contains live `NEXT_PUBLIC_SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`.

## Deployment (Vercel + Supabase)

1. Provision a free Supabase project and apply `supabase/migrations/0001..0003`.
2. Push this repository to GitHub/GitLab/Bitbucket and import it into Vercel (free Hobby tier).
3. Configure the environment variables in Vercel Project Settings (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_SITE_URL=https://<your-vercel-domain>`).
4. Add `https://<your-vercel-domain>/auth/callback` to Supabase Auth Redirect URLs.
5. Deploy via Vercel; `npm run build` runs automatically.
