alter table tickets add column created_at timestamptz not null default now();
