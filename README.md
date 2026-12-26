# JobFinder

Multi-user SaaS platform for automated job discovery, founder/recruiter contact extraction, Gmail outreach drafts, and free WhatsApp / Email / Google Sheets alerts.

## Features

- **Post-Login Intake & Resume Parsing:** Drag-and-drop `.pdf`, `.docx`, `.txt`, or `.md` resume upload auto-fills skills, headline, links, and target roles.
- **Multi-Source Discovery:** Scans LinkedIn, Internshala, Naukri, Wellfound, Hacker News *Who's Hiring*, RemoteOK, Remotive, Arbeitnow, The Muse, Greenhouse/Lever/Ashby ATS boards, and web search.
- **Contact Enrichment:** Extracts hiring contact names, LinkedIn profiles, direct emails (with DNS MX verification), and WhatsApp/phone numbers.
- **Outreach Draft Studio:** Prepares tailored outreach emails per job with 1-click **Open in Gmail**, **Save to Gmail Drafts (IMAP)**, or **Send via SMTP**.
- **Delivery Channels:** Free **CallMeBot** / Meta Cloud / Twilio WhatsApp, Gmail SMTP digests, and free **Google Sheets Apps Script** webhook sync + CSV export.
- **Admin Console & Load Control:** Role-based access (`admin` / `user`) where admins approve which user role profiles can run external queries and scheduled scans.

## Local Development

```bash
cp .env.example .env
npm install
npm run dev
```

Open `http://localhost:3000`.

## Deploying on Vercel (Recommended)

This repository includes `vercel.json` with a daily cron job (`/api/cron/run` at `0 9 * * *`, compatible with Vercel Hobby & Pro plans).

1. **Database (Neon PostgreSQL — free tier):**
   - Create a free database on [Neon](https://neon.tech) (or add **Neon Postgres** directly via Vercel Storage) and copy your `DATABASE_URL` (`postgresql://...?sslmode=require`).
2. **Import to Vercel:**
   - Go to [vercel.com/new](https://vercel.com/new) and import `ashishgupta-products/jobfinder`.
   - Add **Environment Variables**:
     - `DATABASE_URL` (automatically injected if using Vercel Storage Neon, or paste from Neon)
     - `AUTH_SECRET` (random 32+ char string)
     - `CRON_SECRET` (random bearer secret; Vercel Cron sends `Authorization: Bearer <CRON_SECRET>` automatically)
     - `GOOGLE_CLIENT_ID` & `GOOGLE_CLIENT_SECRET`
     - `NEXT_PUBLIC_APP_URL` (`https://<your-project>.vercel.app`)
     - `COOKIE_SECURE="true"`
3. **Google OAuth Redirect URI:**
   - In Google Cloud Console → **Credentials → JobFinder Local**, add `https://<your-project>.vercel.app/api/auth/google/callback` under **Authorized redirect URIs** and `https://<your-project>.vercel.app` under **Authorized JavaScript origins**.

## Deploying on AWS Amplify (WEB_COMPUTE)

This repository includes `amplify.yml` configured for Next.js SSR on AWS Amplify.

1. **Database (Turso libSQL — free tier works with Amplify SSR):**
   - Create a database on [Turso](https://turso.tech) and copy your `DATABASE_URL` (`libsql://...`) and `DATABASE_AUTH_TOKEN`.
   - *(Note: Local `file:./data/jobfinder.db` SQLite files do not persist across Amplify serverless invocations; use Turso `libsql://` in production.)*
2. **AWS Amplify Console:**
   - Connect your GitHub repository → select branch `main` (Amplify auto-detects `amplify.yml` and Next.js SSR).
   - Add **Environment Variables** in Amplify Hosting → **Hosting → Environment variables**:
     - `DATABASE_URL`
     - `DATABASE_AUTH_TOKEN`
     - `AUTH_SECRET` (random 32+ char string)
     - `CRON_SECRET` (random bearer secret)
     - `GOOGLE_CLIENT_ID` & `GOOGLE_CLIENT_SECRET`
     - `NEXT_PUBLIC_APP_URL` (`https://<your-branch>.<app-id>.amplifyapp.com`)
     - `COOKIE_SECURE="true"`
3. **Google OAuth Redirect URI:**
   - In Google Cloud Console → **Credentials → JobFinder Local** (or your prod OAuth client), add `https://<your-amplify-domain>/api/auth/google/callback` under **Authorized redirect URIs** and `https://<your-amplify-domain>` under **Authorized JavaScript origins**.
4. **Scheduled Background Scans (AWS EventBridge):**
   - Create an EventBridge Scheduler rule (e.g., `rate(6 hours)`) calling `POST https://<your-amplify-domain>/api/cron/run` with header `Authorization: Bearer <CRON_SECRET>`.
