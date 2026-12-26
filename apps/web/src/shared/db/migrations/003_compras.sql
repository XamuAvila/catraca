create table tickets (
  id text primary key,
  event_id text not null references events,
  user_id text references users,
  buyer_email text not null,
  code text not null unique,
  price_cents int not null check (price_cents > 0),
  channel text not null check (channel in ('web', 'partner')),
  status text not null default 'pending'
    check (status in ('pending', 'confirmed', 'declined', 'cancelled', 'refunded')),
  checked_in_at timestamptz,
  gateway_approved boolean not null,
  gateway_reply_at timestamptz not null
);

create index tickets_event_status on tickets (event_id, status);
create index tickets_pending_reply on tickets (gateway_reply_at) where status = 'pending';
