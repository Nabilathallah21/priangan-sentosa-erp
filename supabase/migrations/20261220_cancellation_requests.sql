CREATE TABLE IF NOT EXISTS public.cancellation_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sale_id text NOT NULL,
  invoice_number text NOT NULL,
  channel text NOT NULL CHECK (channel IN ('ONLINE_A', 'ONLINE_B')),
  customer_name text NOT NULL,
  marketplace_order_ref text,
  items_summary text NOT NULL,
  total_qty integer NOT NULL CHECK (total_qty > 0),
  reason text NOT NULL,
  status text NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED')),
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

CREATE INDEX IF NOT EXISTS idx_cancellation_requests_status_requested_at
  ON public.cancellation_requests (status, requested_at DESC);

CREATE INDEX IF NOT EXISTS idx_cancellation_requests_channel
  ON public.cancellation_requests (channel);

CREATE UNIQUE INDEX IF NOT EXISTS idx_cancellation_requests_one_pending_per_sale
  ON public.cancellation_requests (sale_id)
  WHERE status = 'PENDING';

ALTER TABLE public.cancellation_requests ENABLE ROW LEVEL SECURITY;