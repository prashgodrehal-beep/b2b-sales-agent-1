# GrowthAspire AI Sales Workforce

Pilot-grade multi-agent sales intelligence platform. v1 ships two agents:

1. **Account Intelligence Agent** — turns a company name/website into a structured research brief
2. **Opportunity Qualification Agent** — consumes that brief and decides whether it's worth active sales investment

See the scope document you already have (`growthaspire-ai-sales-workforce-v1-scope.md`) for full architecture and data contracts. This README only covers running and deploying what exists so far.

**Status:** Milestone 0 (scaffold) complete. Agent logic (Milestones 2 and 4) not yet built.

## Local setup

```bash
npm install
cp .env.example .env.local
# fill in .env.local with real values (see below)
npm run dev
```

Open http://localhost:3000 — you should see the scaffold status page.

## Required environment variables

| Variable | Where to get it |
|---|---|
| `ANTHROPIC_API_KEY` | console.anthropic.com |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project → Settings → API |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase project → Settings → API |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase project → Settings → API (server-only, never commit) |
| `RESEND_API_KEY` | optional, only if emailing briefs |

## Database setup (Supabase)

1. Create the project in Supabase if you haven't already.
2. Run the migration — either via the Supabase CLI:
   ```bash
   supabase link --project-ref <your-project-ref>
   supabase db push
   ```
   or paste `supabase/migrations/0001_init.sql` directly into the Supabase SQL editor.
3. Seed the LeadSoc pilot config — **edit the `TODO` fields in `supabase/seed/leadsoc_client_config.sql` first** (LeadSoc's actual ICP: target industry, geography, personas, deal-size floor), then run it the same way as the migration.
4. For each pilot user, set `app_metadata.client_id` on their Supabase auth user to LeadSoc's `client_id` (the row-level security policies key off this claim).

## Deploying to Vercel

```bash
git init
git add .
git commit -m "Milestone 0: project scaffold"
git remote add origin <your-github-repo-url>
git push -u origin main

# then, with Vercel CLI installed and logged in:
vercel link
vercel env add ANTHROPIC_API_KEY
vercel env add NEXT_PUBLIC_SUPABASE_URL
vercel env add NEXT_PUBLIC_SUPABASE_ANON_KEY
vercel env add SUPABASE_SERVICE_ROLE_KEY
vercel deploy --prod
```

(Or connect the GitHub repo in the Vercel dashboard and set the same env vars under Project Settings → Environment Variables — equivalent to the CLI steps above.)

## Project structure

```
src/
  app/                        # Next.js routes (UI screens land here in later milestones)
  lib/
    db/supabase.ts            # Supabase client helpers (browser + server)
    agents/
      shared/types.ts         # ClientConfig, AccountIntelligenceComplete, OpportunityQualificationComplete
      account-intelligence/   # Agent #1 logic — Milestone 2
      qualification/          # Agent #2 logic — Milestone 4
supabase/
  migrations/0001_init.sql    # client_configs, account_intelligence, opportunity_qualifications, agent_run_logs
  seed/leadsoc_client_config.sql
```

## Next milestone

**Milestone 1:** confirm LeadSoc's real ICP details, run the seed script, verify RLS policies work end-to-end with a real pilot user login.
