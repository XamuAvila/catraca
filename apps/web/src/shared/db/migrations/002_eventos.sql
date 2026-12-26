create table events (
  id text primary key,
  organizer_id text not null references users,
  name text not null,
  starts_at timestamptz not null,
  venue text not null,
  capacity int not null check (capacity >= 1),
  price_cents int not null check (price_cents > 0),
  published_at timestamptz,
  cancelled_at timestamptz
);
