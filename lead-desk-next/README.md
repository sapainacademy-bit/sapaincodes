# sapAIn Lead Desk (Next.js + Vercel + Supabase)

The Lead Desk as a website: lead follow-ups, CRM sheet, daily reports, Counselor Reminder, Insights, team monitor and Nyx.

- **Frontend:** Next.js 16 (App Router). The Lead Desk screens run inside the `/desk` page.
- **Backend:** Vercel serverless functions in `app/api/` (Nyx, invites, roles).
- **Database and login:** Supabase (Postgres with row-level security, live updates, email login).

## How it fits together

| Part | Where | What it does |
|---|---|---|
| Login pages | `app/login`, `app/set-password`, `app/auth/callback` | Email and password login, invites, password reset |
| Lead Desk | `app/desk`, `components/Desk.jsx`, `public/desk/app.js` | All the screens |
| Adapter | `lib/desk/adapter.js` | Connects the screens to Supabase (live data), the signed-in person, Nyx and downloads |
| Nyx | `app/api/nyx` | Calls the Claude API on the server and streams the answer |
| Team | `app/api/invite`, `app/api/members` | Invite counsellors by email; make someone team head; remove access |
| Database | `supabase/migrations/0001_lead_desk.sql` | Tables, roles and access rules |
| Login guard | `proxy.js` | Keeps the login fresh and sends signed-out people to `/login` |

**Who can do what is enforced by the database**, not just the screens:
- **Team heads (admins):** everything.
- **Counsellors:** work on leads and daily reports and set their own name. They can't change settings, read the secret codes or delete leads.
- **People not on the team:** see nothing.

## Set it up (about 20 minutes)

### 1. Supabase
1. Create a project at [supabase.com](https://supabase.com). Choose the **Mumbai (ap-south-1)** region.
2. Open **SQL Editor**, and run `supabase/migrations/0001_lead_desk.sql`, then `0002_private_helpers.sql`.
3. **Authentication → URL Configuration:**
   - Set **Site URL** to your website address, for example `https://sapain-lead-desk.vercel.app`.
   - Under **Redirect URLs**, add `https://<your-site>/auth/callback`.
4. **Authentication → Email Templates** (recommended, so invite links work in every browser):
   - **Invite user**: make the link `{{ .SiteURL }}/auth/callback?token_hash={{ .TokenHash }}&type=invite`
   - **Reset password**: make the link `{{ .SiteURL }}/auth/callback?token_hash={{ .TokenHash }}&type=recovery`
5. For real use, set up your own email sender under **Project Settings → Authentication → SMTP**. Supabase's built-in sender only sends a few emails an hour.
6. Copy your keys from **Project Settings → API**: the Project URL, the `anon` key and the `service_role` key.

### 2. Vercel
1. Import the GitHub repository at [vercel.com/new](https://vercel.com/new).
2. Set **Root Directory** to `lead-desk-next`.
3. Add the environment variables from `.env.example`:
   - `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
   - `NEXT_PUBLIC_SITE_URL`: your site address
   - `ANTHROPIC_API_KEY`: from [console.anthropic.com](https://console.anthropic.com), for Nyx
4. Deploy.

### 3. Make yourself the admin
1. Open the site and choose **First-time setup**. Create your account, then confirm it from the email.
2. Press **Set me up as the first admin**. Only the very first person can do this.
3. In Supabase, go to **Authentication → Sign In / Providers → Email** and turn off **Allow new users to sign up**. From now on, people join only by invite.

### 4. Bring in your existing data
```bash
cd lead-desk-next
npm install
SUPABASE_URL=https://xxxx.supabase.co SUPABASE_SERVICE_ROLE_KEY=your-service-role-key \
  npm run import-data -- data/leaddesk-export.json
```
This brings over your leads, settings and secret codes. Daily reports come too, once any have been sent.

### 5. Add your team
1. In the Lead Desk, use **Link a counsellor name** under your name to link yourself to your counsellor name. Your existing leads are under it.
2. Go to **Setup → Team**, add each counsellor's email, then press **Save setup** and **Send invite**. They get an email, choose a password, and they're in.
3. To give someone admin access, press **Make team head** next to their name.

## Work on it locally
```bash
cp .env.example .env.local   # fill in your keys
npm install
npm run dev                  # http://localhost:3000
npm test                     # adapter tests
```

## Changing the screens
The screens come from the single-file Lead Desk (`../lead-desk/public/index.html`). The same code also runs on claude.ai. After changing it, copy it in again:
```bash
node scripts/sync-legacy.mjs ../lead-desk/public/index.html
```

## Coming next
These parts still run only in the claude.ai version: Gmail lead intake, the live Google Sheet and the morning calendar reminders. They need a Google Cloud project with sign-in set up. Until then, use **Export Excel CRM** on the Dashboard.
