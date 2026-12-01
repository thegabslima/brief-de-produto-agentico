CREATE TABLE events (
  id           text PRIMARY KEY,
  owner_id     bigint NOT NULL REFERENCES users(id),
  name         text NOT NULL,
  starts_at    timestamptz NOT NULL,
  venue        text NOT NULL,
  capacity     integer NOT NULL CHECK (capacity >= 1),
  price_cents  integer NOT NULL CHECK (price_cents > 0),
  status       text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'cancelled')),
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now(),
  published_at timestamptz,
  cancelled_at timestamptz
);

CREATE INDEX idx_events_owner_id ON events (owner_id);
CREATE INDEX idx_events_status_starts_at ON events (status, starts_at);

CREATE TABLE tickets (
  id            text PRIMARY KEY,
  code          text NOT NULL UNIQUE,
  event_id      text NOT NULL REFERENCES events(id),
  user_id       bigint REFERENCES users(id),
  buyer_email   text NOT NULL,
  channel       text NOT NULL CHECK (channel IN ('web', 'partner')),
  status        text NOT NULL CHECK (status IN ('pending', 'confirmed', 'declined', 'cancelled', 'refunded')),
  price_cents   integer NOT NULL CHECK (price_cents > 0),
  checked_in_at timestamptz,
  created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_tickets_event_status ON tickets (event_id, status);
CREATE INDEX idx_tickets_user_id ON tickets (user_id);
