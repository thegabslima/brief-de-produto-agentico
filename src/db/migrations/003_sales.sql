CREATE TABLE gateway_requests (
  ticket_id    text PRIMARY KEY REFERENCES tickets(id) ON DELETE CASCADE,
  approved     boolean NOT NULL,
  respond_at   timestamptz NOT NULL,
  delivered_at timestamptz,
  created_at   timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_gateway_pending ON gateway_requests(respond_at) WHERE delivered_at IS NULL;
