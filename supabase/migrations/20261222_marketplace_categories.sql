CREATE TABLE IF NOT EXISTS public.marketplace_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_marketplace_categories_name_lower
  ON public.marketplace_categories (lower(btrim(name)));

ALTER TABLE public.marketplace_categories ENABLE ROW LEVEL SECURITY;

INSERT INTO public.marketplace_categories (name, is_active)
VALUES ('Shopee', true), ('Tokopedia', true), ('TikTok Shop', true)
ON CONFLICT DO NOTHING;