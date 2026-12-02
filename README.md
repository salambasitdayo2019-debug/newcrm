# Orders CRM

React + TypeScript + Tailwind + Supabase.

## Run locally
    npm install
    npm run dev

`.env` already points at the `commercial-crm` Supabase project (publishable key only).

## First-time setup (Supabase dashboard)
1. Authentication > Sign In / Providers: turn OFF "Allow new users to sign up".
2. Authentication > Users > Add user: create the admin (the first account becomes admin automatically).
3. Authentication > URL Configuration: add your site URL (e.g. http://localhost:5173) to Redirect URLs so password-reset emails work.

## Database migrations
Apply the SQL files in `supabase/migrations` to the configured Supabase project in filename order before deploying. The checkout reliability migration enables `pg_cron` and schedules abandoned-checkout processing every five minutes.

## Phase 2 contents
- Login, active-user gating (deactivated users are signed out live), password reset flow
- Sidebar layout (mobile drawer), admin-only routes
- User Management: create staff, edit name, activate/deactivate, reset access (email link or temp password)
- Edge Function `manage-staff` (service role stays server-side)

## Phase 3 contents
- Products & Order Forms (admin): products with image upload, multiple NGN packages, activate/deactivate
- Order forms: unique public link, custom title/description, choose offered packages, live preview, copy link, WhatsApp share
- Public page `/order/:slug`: no login, live total, validation, honeypot; price is always re-read from the database on submit

## Deploying
Any static host works. `vercel.json` and `public/_redirects` make `/order/:slug` links work on Vercel / Netlify.
Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in the host's environment settings.

## Phase 4 contents
- Dashboard: 8 live summary cards (computed in the database via get_order_stats, Lagos-time "today") + orders table
- Orders table: search (name / phone / order ID), filter by product, status and date range, newest/oldest sort, pagination (25/page), inline coloured status change, mobile card layout
- Admins can select and permanently delete orders; orders whose customer name contains "test" (case-insensitive) remain visible for about 10 minutes, then are automatically deleted.
- Deleted orders are archived with a snapshot, deletion time, reason, and deleting user; admins can open the archive from the dashboard or navigation.
- Order detail: full view, edit all fields (price editable by admins only), status history, activity log with before/after values, last editor
- Realtime: new orders, status changes and edits sync to every signed-in user; a toast announces new orders

## Phase 5 contents
- Customers: auto-grouped by phone, search, total orders, total ordered (excl. cancelled), most recent order, full purchase history per customer
- Reports & Analytics (admin only, enforced in the database): date presets + custom range, summary cards, daily/weekly/monthly sales (delivered revenue or order count), best sellers, status distribution, staff activity
