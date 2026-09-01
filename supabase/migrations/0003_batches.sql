-- Batch research: process a pasted list of companies, one at a time per
-- request (safely within normal function duration), tracked in a table the
-- UI polls/drives rather than one continuous long-running request.

create table if not exists research_batches (
  batch_id uuid primary key default gen_random_uuid(),
  client_id uuid not null references client_configs(client_id),
  total_items int not null,
  created_at timestamptz not null default now()
);

create table if not exists batch_items (
  item_id uuid primary key default gen_random_uuid(),
  batch_id uuid not null references research_batches(batch_id),
  client_id uuid not null references client_configs(client_id),
  company_name text not null,
  company_website text,
  status text not null default 'queued', -- queued | researching | qualifying | done | failed
  account_id uuid references account_intelligence(account_id),
  qualification_id uuid references opportunity_qualifications(qualification_id),
  error_message text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table research_batches enable row level security;
alter table batch_items enable row level security;

create policy "client reads own batches" on research_batches
  for select using (client_id = (auth.jwt() -> 'app_metadata' ->> 'client_id')::uuid);
create policy "client writes own batches" on research_batches
  for insert with check (client_id = (auth.jwt() -> 'app_metadata' ->> 'client_id')::uuid);

create policy "client reads own batch items" on batch_items
  for select using (client_id = (auth.jwt() -> 'app_metadata' ->> 'client_id')::uuid);
create policy "client writes own batch items" on batch_items
  for insert with check (client_id = (auth.jwt() -> 'app_metadata' ->> 'client_id')::uuid);
create policy "client updates own batch items" on batch_items
  for update using (client_id = (auth.jwt() -> 'app_metadata' ->> 'client_id')::uuid);
