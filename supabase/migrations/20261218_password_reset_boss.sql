create table if not exists public.password_reset_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  token_hash text not null unique,
  status text not null default 'PENDING' check (status in ('PENDING', 'COMPLETED', 'REJECTED', 'EXPIRED')),
  reason text,
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_reset_req_user_status
  on public.password_reset_requests(user_id, status);

alter table public.password_reset_requests enable row level security;

alter table public.users
  add column if not exists password_enc text;