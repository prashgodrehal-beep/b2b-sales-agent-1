-- Agent #3: Prospecting Brief storage.
-- One row per generated brief. References the specific qualification run it
-- was approved against, since eligibility is tied to that qualification's
-- human_decision, not the account in general.

create table if not exists prospecting_briefs (
  brief_id uuid primary key default gen_random_uuid(),
  account_id uuid not null references account_intelligence(account_id),
  qualification_id uuid not null references opportunity_qualifications(qualification_id),
  client_id uuid not null references client_configs(client_id),
  payload jsonb not null, -- full ProspectingBriefComplete object
  recommended_channel text,
  confidence int,
  created_at timestamptz not null default now()
);

alter table prospecting_briefs enable row level security;

create policy "client reads own prospecting briefs" on prospecting_briefs
  for select using (client_id = (auth.jwt() -> 'app_metadata' ->> 'client_id')::uuid);

create policy "client writes own prospecting briefs" on prospecting_briefs
  for insert with check (client_id = (auth.jwt() -> 'app_metadata' ->> 'client_id')::uuid);
