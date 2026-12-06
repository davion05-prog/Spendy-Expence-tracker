# Spendy

A responsive personal finance dashboard for Kenyan shillings. Explore sample data locally or sign in by email to manage a private ledger.

## Run locally

Use Node.js 22 or newer. Run `npm ci`, then `npm run dev`. Open http://localhost:3000. The sample workspace stays in browser storage. Private accounts start empty.

## Connect Supabase

Use a dedicated new Supabase project. Apply `supabase/migrations/202612060001_spendy.sql` before creating users. Set the project URL and publishable key in `.env.local` using `.env.example`. Enable email sign-in and configure the production site URL and permitted development redirect URLs in Supabase Auth.

## Deploy

Import the repository into Vercel using the Next.js preset. Set both public environment variables for the desired environments and deploy. Run `npm run build` to check a production build locally.

## Ledger conventions

Balance includes income less expenses through the selected month. Savings represents the recorded contributions across goals. Monthly recurring expenses post when the signed-in ledger opens, including any missed months. Short months use the last day and retain the original billing day for subsequent months. Reports and date defaults use the Nairobi calendar. CSV exports include the selected period and, on the Transactions page, the current search filter.
