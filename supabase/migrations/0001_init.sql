-- GrowthAspire AI Sales Workforce — initial schema
-- Run via: supabase db push  (or paste into the Supabase SQL editor)

create extension if not exists "pgcrypto";

-- One row per pilot client. Drives both agents — never hardcode client
-- specifics in application code.
create table if not exists client_configs (
  client_id uuid primary key default gen_random_uuid(),
  client_name text not null,
  what_we_sell text not null,
  icp jsonb not null,
  qualification_thresholds jsonb not null default '{
    "priority_qualified": 80,
    "qualified": 65,
    "nurture_investigate": 45,
    "hold": 25
  }'::jsonb,
  strategic_account_exceptions jsonb not null default '[]'::jsonb,
  branding jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- Agent #1 output. One row per research run (a company can be researched
-- more than once over time, so this is append-only, not upserted).
create table if not exists account_intelligence (
  account_id uuid primary key default gen_random_uuid(),
  client_id uuid not null references client_configs(client_id),
  company_name text not null,
  company_website text,
  payload jsonb not null, -- full AccountIntelligenceComplete object
  research_relevance_score int,
  research_confidence_band text,
  created_at timestamptz not null default now()
);

-- Agent #2 output. References the specific account_intelligence run it
-- qualified against — never re-derive research, always point at the source.
create table if not exists opportunity_qualifications (
  qualification_id uuid primary key default gen_random_uuid(),
  account_id uuid not null references account_intelligence(account_id),
  client_id uuid not null references client_configs(client_id),
  payload jsonb not null, -- full OpportunityQualificationComplete object
  status text,
  score int,
  confidence int,
  human_review_required boolean not null default false,
  human_decision text, -- APPROVE | SEND_BACK_FOR_RESEARCH | NURTURE | REJECT | null
  created_at timestamptz not null default now()
);

-- Every tool call either agent makes, for audit and evaluation.
create table if not exists agent_run_logs (
  log_id uuid primary key default gen_random_uuid(),
  client_id uuid references client_configs(client_id),
  account_id uuid references account_intelligence(account_id),
  agent text not null, -- 'account_intelligence' | 'opportunity_qualification'
  step text not null, -- e.g. 'web_search', 'url_fetch', 'score_calculation'
  detail jsonb,
  created_at timestamptz not null default now()
);

alter table client_configs enable row level security;
alter table account_intelligence enable row level security;
alter table opportunity_qualifications enable row level security;
alter table agent_run_logs enable row level security;

-- v1 policy: authenticated users can read/write rows for their own client_id,
-- matched via a client_id claim set on the user's JWT (app_metadata.client_id).
-- For a 1-2 client pilot this is enough; revisit before broader multi-tenant use.
create policy "client reads own config" on client_configs
  for select using (client_id = (auth.jwt() -> 'app_metadata' ->> 'client_id')::uuid);

create policy "client reads own account intelligence" on account_intelligence
  for select using (client_id = (auth.jwt() -> 'app_metadata' ->> 'client_id')::uuid);

create policy "client writes own account intelligence" on account_intelligence
  for insert with check (client_id = (auth.jwt() -> 'app_metadata' ->> 'client_id')::uuid);

create policy "client reads own qualifications" on opportunity_qualifications
  for select using (client_id = (auth.jwt() -> 'app_metadata' ->> 'client_id')::uuid);

create policy "client writes own qualifications" on opportunity_qualifications
  for insert with check (client_id = (auth.jwt() -> 'app_metadata' ->> 'client_id')::uuid);

create policy "client reads own logs" on agent_run_logs
  for select using (client_id = (auth.jwt() -> 'app_metadata' ->> 'client_id')::uuid);
