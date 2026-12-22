CREATE TABLE IF NOT EXISTS public.stock_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  channel text NOT NULL CHECK (channel IN ('ONLINE_A', 'ONLINE_B')),
  location_code text NOT NULL CHECK (location_code IN ('STOK_ONLINE_A', 'STOK_ONLINE_B')),
  product_id text NOT NULL,
  product_code text NOT NULL,
  product_name text NOT NULL,
  unit text NOT NULL,
  current_qty integer NOT NULL,
  min_stock integer NOT NULL,
  note text,
  status text NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'DONE', 'REJECTED')),
  requested_by_id text NOT NULL,
  requested_by_name text NOT NULL,
  requested_by_role text NOT NULL CHECK (requested_by_role IN ('ADMIN_ONLINE_A', 'ADMIN_ONLINE_B')),
  requested_at timestamptz NOT NULL DEFAULT now(),
  resolved_by_id text,
  resolved_by_name text,
  resolved_by_role text CHECK (resolved_by_role IS NULL OR resolved_by_role IN ('BOSS', 'ADMIN_GUDANG')),
  resolution_notes text,
  resolved_at timestamptz
);

CREATE INDEX IF NOT EXISTS idx_stock_requests_status_requested_at
  ON public.stock_requests (status, requested_at DESC);

CREATE INDEX IF NOT EXISTS idx_stock_requests_channel
  ON public.stock_requests (channel);

CREATE UNIQUE INDEX IF NOT EXISTS idx_stock_requests_one_pending_per_product_channel
  ON public.stock_requests (channel, product_id)
  WHERE status = 'PENDING';

ALTER TABLE public.stock_requests ENABLE ROW LEVEL SECURITY;