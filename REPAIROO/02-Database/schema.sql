-- REPAIROO PostgreSQL Multi-Tenant Blueprint
-- Version: 1.0.0
-- Pattern: shared landlord schema + isolated tenant schemas.
-- Run once for platform tables. Use create_tenant_schema() for each workshop.

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS citext;

CREATE TYPE public.billing_cycle AS ENUM ('monthly', 'annual');
CREATE TYPE public.subscription_status AS ENUM ('trial', 'active', 'past_due', 'blocked', 'cancelled');
CREATE TYPE public.payment_method AS ENUM ('cash', 'credit_card', 'bank_transfer', 'digital_wallet', 'manual_adjustment');
CREATE TYPE public.user_role AS ENUM ('shop_admin', 'manager', 'technician', 'cashier');
CREATE TYPE public.job_status AS ENUM ('intake_received', 'under_inspection', 'awaiting_parts', 'in_progress', 'ready_for_pickup', 'closed', 'cancelled');
CREATE TYPE public.inventory_item_type AS ENUM ('repair_part', 'retail_accessory', 'device', 'service_consumable');
CREATE TYPE public.stock_movement_type AS ENUM ('purchase_receipt', 'repair_consumption', 'retail_sale', 'warehouse_transfer', 'adjustment', 'return');
CREATE TYPE public.transaction_type AS ENUM ('repair_settlement', 'retail_sale', 'refund', 'expense_payment', 'supplier_payment');
CREATE TYPE public.notification_channel AS ENUM ('whatsapp', 'sms', 'email', 'push');
CREATE TYPE public.notification_status AS ENUM ('queued', 'sent', 'delivered', 'failed', 'cancelled');
CREATE TYPE public.gl_entry_source AS ENUM ('pos', 'repair', 'purchase', 'expense', 'subscription', 'manual');
CREATE TYPE public.purchase_order_status AS ENUM ('draft', 'ordered', 'partially_received', 'received', 'cancelled');

CREATE TABLE public.tenants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_identifier citext NOT NULL UNIQUE,
  legal_name text NOT NULL,
  display_name_en text NOT NULL,
  display_name_ar text,
  schema_name text NOT NULL UNIQUE,
  manager_email citext NOT NULL,
  manager_username citext NOT NULL,
  phone text,
  timezone text NOT NULL DEFAULT 'Asia/Jerusalem',
  default_locale text NOT NULL DEFAULT 'en',
  supported_locales text[] NOT NULL DEFAULT ARRAY['en','ar'],
  logo_url text,
  brand_primary text NOT NULL DEFAULT '#0F766E',
  brand_accent text NOT NULL DEFAULT '#F59E0B',
  is_active boolean NOT NULL DEFAULT true,
  blocked_reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (shop_identifier ~ '^[a-z0-9][a-z0-9-]{2,62}$'),
  CHECK (schema_name ~ '^tenant_[a-z0-9_]+$')
);

CREATE TABLE public.subscription_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL UNIQUE REFERENCES public.tenants(id) ON DELETE CASCADE,
  status public.subscription_status NOT NULL DEFAULT 'trial',
  base_price numeric(12,2) NOT NULL DEFAULT 0 CHECK (base_price >= 0),
  setup_fee numeric(12,2) NOT NULL DEFAULT 0 CHECK (setup_fee >= 0),
  billing_cycle public.billing_cycle NOT NULL DEFAULT 'monthly',
  currency char(3) NOT NULL DEFAULT 'USD',
  paid_amount numeric(12,2) NOT NULL DEFAULT 0 CHECK (paid_amount >= 0),
  remaining_balance numeric(12,2) NOT NULL DEFAULT 0 CHECK (remaining_balance >= 0),
  next_renewal_at timestamptz NOT NULL,
  grace_until timestamptz,
  last_payment_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.subscription_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  subscription_account_id uuid NOT NULL REFERENCES public.subscription_accounts(id) ON DELETE CASCADE,
  amount numeric(12,2) NOT NULL CHECK (amount > 0),
  method public.payment_method NOT NULL,
  reference text,
  paid_at timestamptz NOT NULL DEFAULT now(),
  recorded_by uuid,
  notes text
);

CREATE TABLE public.super_admin_users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email citext NOT NULL UNIQUE,
  password_hash text NOT NULL,
  full_name text NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.landlord_audit_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid,
  tenant_id uuid,
  action text NOT NULL,
  before_state jsonb,
  after_state jsonb,
  ip_address inet,
  user_agent text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_tenants_active_slug ON public.tenants(is_active, shop_identifier);
CREATE INDEX idx_subscriptions_due ON public.subscription_accounts(status, next_renewal_at, remaining_balance);
CREATE INDEX idx_subscription_payments_tenant_date ON public.subscription_payments(tenant_id, paid_at DESC);

CREATE OR REPLACE FUNCTION public.touch_updated_at()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_tenants_touch
BEFORE UPDATE ON public.tenants
FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE TRIGGER trg_subscription_accounts_touch
BEFORE UPDATE ON public.subscription_accounts
FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE OR REPLACE FUNCTION public.is_subscription_blocked(p_tenant_id uuid, p_at timestamptz DEFAULT now())
RETURNS boolean LANGUAGE sql STABLE AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.subscription_accounts s
    WHERE s.tenant_id = p_tenant_id
      AND (
        s.status IN ('blocked', 'cancelled')
        OR (
          p_at > COALESCE(s.grace_until, s.next_renewal_at)
          AND s.remaining_balance > 0
        )
      )
  );
$$;

CREATE OR REPLACE FUNCTION public.create_tenant_schema(p_tenant_id uuid)
RETURNS void LANGUAGE plpgsql AS $$
DECLARE
  v_schema text;
BEGIN
  SELECT schema_name INTO v_schema FROM public.tenants WHERE id = p_tenant_id;
  IF v_schema IS NULL THEN
    RAISE EXCEPTION 'Tenant not found: %', p_tenant_id;
  END IF;

  EXECUTE format('CREATE SCHEMA IF NOT EXISTS %I', v_schema);

  EXECUTE format($SQL$
    CREATE TABLE IF NOT EXISTS %I.users (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      email citext NOT NULL UNIQUE,
      username citext NOT NULL UNIQUE,
      password_hash text NOT NULL,
      full_name text NOT NULL,
      role public.user_role NOT NULL,
      phone text,
      is_active boolean NOT NULL DEFAULT true,
      last_login_at timestamptz,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now()
    );

    CREATE TABLE IF NOT EXISTS %I.customers (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      name text NOT NULL,
      primary_phone text NOT NULL,
      email citext,
      loyalty_points integer NOT NULL DEFAULT 0 CHECK (loyalty_points >= 0),
      notes text,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now(),
      UNIQUE(primary_phone)
    );

    CREATE TABLE IF NOT EXISTS %I.devices (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      customer_id uuid NOT NULL REFERENCES %I.customers(id) ON DELETE CASCADE,
      device_type text NOT NULL,
      brand text,
      model text,
      imei text,
      serial_number text,
      color text,
      created_at timestamptz NOT NULL DEFAULT now()
    );

    CREATE TABLE IF NOT EXISTS %I.job_cards (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      ticket_number text NOT NULL UNIQUE,
      customer_id uuid NOT NULL REFERENCES %I.customers(id),
      device_id uuid NOT NULL REFERENCES %I.devices(id),
      assigned_technician_id uuid REFERENCES %I.users(id),
      status public.job_status NOT NULL DEFAULT 'intake_received',
      intake_notes text,
      scratches_notes text,
      lock_password_hint text,
      diagnostic_notes text,
      labor_estimate numeric(12,2) NOT NULL DEFAULT 0,
      labor_final numeric(12,2) NOT NULL DEFAULT 0,
      started_at timestamptz,
      completed_at timestamptz,
      closed_at timestamptz,
      version integer NOT NULL DEFAULT 1,
      created_by uuid REFERENCES %I.users(id),
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now()
    );

    CREATE TABLE IF NOT EXISTS %I.job_status_history (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      job_card_id uuid NOT NULL REFERENCES %I.job_cards(id) ON DELETE CASCADE,
      from_status public.job_status,
      to_status public.job_status NOT NULL,
      notes text,
      changed_by uuid REFERENCES %I.users(id),
      created_at timestamptz NOT NULL DEFAULT now()
    );

    CREATE TABLE IF NOT EXISTS %I.job_photos (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      job_card_id uuid NOT NULL REFERENCES %I.job_cards(id) ON DELETE CASCADE,
      file_url text NOT NULL,
      photo_type text NOT NULL DEFAULT 'intake',
      uploaded_by uuid REFERENCES %I.users(id),
      created_at timestamptz NOT NULL DEFAULT now()
    );

    CREATE TABLE IF NOT EXISTS %I.warehouses (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      name text NOT NULL,
      code text NOT NULL UNIQUE,
      is_active boolean NOT NULL DEFAULT true,
      created_at timestamptz NOT NULL DEFAULT now()
    );

    CREATE TABLE IF NOT EXISTS %I.inventory_items (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      sku text NOT NULL UNIQUE,
      name_en text NOT NULL,
      name_ar text,
      item_type public.inventory_item_type NOT NULL,
      category text,
      track_serial boolean NOT NULL DEFAULT false,
      safety_stock integer NOT NULL DEFAULT 0,
      average_cost numeric(12,4) NOT NULL DEFAULT 0,
      sale_price numeric(12,2) NOT NULL DEFAULT 0,
      is_active boolean NOT NULL DEFAULT true,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now()
    );

    CREATE TABLE IF NOT EXISTS %I.stock_levels (
      item_id uuid NOT NULL REFERENCES %I.inventory_items(id) ON DELETE CASCADE,
      warehouse_id uuid NOT NULL REFERENCES %I.warehouses(id) ON DELETE CASCADE,
      quantity numeric(12,2) NOT NULL DEFAULT 0,
      reserved_quantity numeric(12,2) NOT NULL DEFAULT 0,
      PRIMARY KEY(item_id, warehouse_id),
      CHECK (quantity >= 0),
      CHECK (reserved_quantity >= 0)
    );

    CREATE TABLE IF NOT EXISTS %I.serialized_stock (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      item_id uuid NOT NULL REFERENCES %I.inventory_items(id),
      warehouse_id uuid NOT NULL REFERENCES %I.warehouses(id),
      serial_number text,
      imei text,
      status text NOT NULL DEFAULT 'available',
      UNIQUE(item_id, serial_number),
      UNIQUE(item_id, imei)
    );

    CREATE TABLE IF NOT EXISTS %I.inventory_movements (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      item_id uuid NOT NULL REFERENCES %I.inventory_items(id),
      warehouse_id uuid NOT NULL REFERENCES %I.warehouses(id),
      movement_type public.stock_movement_type NOT NULL,
      quantity numeric(12,2) NOT NULL,
      unit_cost numeric(12,4),
      job_card_id uuid REFERENCES %I.job_cards(id),
      reference text,
      created_by uuid REFERENCES %I.users(id),
      created_at timestamptz NOT NULL DEFAULT now()
    );

    CREATE TABLE IF NOT EXISTS %I.job_parts (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      job_card_id uuid NOT NULL REFERENCES %I.job_cards(id) ON DELETE CASCADE,
      item_id uuid NOT NULL REFERENCES %I.inventory_items(id),
      warehouse_id uuid NOT NULL REFERENCES %I.warehouses(id),
      quantity numeric(12,2) NOT NULL CHECK (quantity > 0),
      unit_price numeric(12,2) NOT NULL,
      unit_cost numeric(12,4) NOT NULL DEFAULT 0,
      attached_by uuid REFERENCES %I.users(id),
      attached_at timestamptz NOT NULL DEFAULT now()
    );

    CREATE TABLE IF NOT EXISTS %I.suppliers (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      name text NOT NULL,
      phone text,
      email citext,
      opening_balance numeric(12,2) NOT NULL DEFAULT 0,
      current_balance numeric(12,2) NOT NULL DEFAULT 0,
      is_active boolean NOT NULL DEFAULT true,
      created_at timestamptz NOT NULL DEFAULT now()
    );

    CREATE TABLE IF NOT EXISTS %I.purchase_orders (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      po_number text NOT NULL UNIQUE,
      supplier_id uuid NOT NULL REFERENCES %I.suppliers(id),
      status public.purchase_order_status NOT NULL DEFAULT 'draft',
      total numeric(12,2) NOT NULL DEFAULT 0,
      ordered_at timestamptz NOT NULL DEFAULT now(),
      received_at timestamptz
    );

    CREATE TABLE IF NOT EXISTS %I.purchase_order_lines (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      purchase_order_id uuid NOT NULL REFERENCES %I.purchase_orders(id) ON DELETE CASCADE,
      item_id uuid NOT NULL REFERENCES %I.inventory_items(id),
      warehouse_id uuid NOT NULL REFERENCES %I.warehouses(id),
      quantity numeric(12,2) NOT NULL CHECK (quantity > 0),
      unit_cost numeric(12,4) NOT NULL CHECK (unit_cost >= 0)
    );

    CREATE TABLE IF NOT EXISTS %I.cash_drawer_shifts (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      opened_by uuid NOT NULL REFERENCES %I.users(id),
      closed_by uuid REFERENCES %I.users(id),
      opening_balance numeric(12,2) NOT NULL DEFAULT 0,
      expected_balance numeric(12,2) NOT NULL DEFAULT 0,
      counted_balance numeric(12,2),
      opened_at timestamptz NOT NULL DEFAULT now(),
      closed_at timestamptz
    );

    CREATE TABLE IF NOT EXISTS %I.transactions (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      transaction_number text NOT NULL UNIQUE,
      transaction_type public.transaction_type NOT NULL,
      customer_id uuid REFERENCES %I.customers(id),
      job_card_id uuid REFERENCES %I.job_cards(id),
      cashier_id uuid NOT NULL REFERENCES %I.users(id),
      cash_drawer_shift_id uuid REFERENCES %I.cash_drawer_shifts(id),
      subtotal numeric(12,2) NOT NULL DEFAULT 0,
      discount numeric(12,2) NOT NULL DEFAULT 0,
      tax numeric(12,2) NOT NULL DEFAULT 0,
      total numeric(12,2) NOT NULL DEFAULT 0,
      cogs numeric(12,4) NOT NULL DEFAULT 0,
      created_at timestamptz NOT NULL DEFAULT now()
    );

    CREATE TABLE IF NOT EXISTS %I.transaction_lines (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      transaction_id uuid NOT NULL REFERENCES %I.transactions(id) ON DELETE CASCADE,
      item_id uuid REFERENCES %I.inventory_items(id),
      description_en text NOT NULL,
      description_ar text,
      quantity numeric(12,2) NOT NULL DEFAULT 1,
      unit_price numeric(12,2) NOT NULL,
      unit_cost numeric(12,4) NOT NULL DEFAULT 0,
      line_total numeric(12,2) NOT NULL
    );

    CREATE TABLE IF NOT EXISTS %I.transaction_payments (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      transaction_id uuid NOT NULL REFERENCES %I.transactions(id) ON DELETE CASCADE,
      method public.payment_method NOT NULL,
      amount numeric(12,2) NOT NULL CHECK (amount > 0),
      reference text,
      created_at timestamptz NOT NULL DEFAULT now()
    );

    CREATE TABLE IF NOT EXISTS %I.invoices (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      invoice_number text NOT NULL UNIQUE,
      transaction_id uuid NOT NULL REFERENCES %I.transactions(id),
      tracking_token text NOT NULL UNIQUE,
      qr_payload text NOT NULL,
      barcode_payload text NOT NULL,
      pdf_url text,
      issued_at timestamptz NOT NULL DEFAULT now()
    );

    CREATE TABLE IF NOT EXISTS %I.gl_accounts (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      code text NOT NULL UNIQUE,
      name_en text NOT NULL,
      name_ar text,
      type text NOT NULL CHECK (type IN ('asset','liability','equity','revenue','expense')),
      is_active boolean NOT NULL DEFAULT true
    );

    CREATE TABLE IF NOT EXISTS %I.journal_entries (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      source public.gl_entry_source NOT NULL,
      source_id uuid,
      memo text,
      posted_at timestamptz NOT NULL DEFAULT now(),
      created_by uuid REFERENCES %I.users(id)
    );

    CREATE TABLE IF NOT EXISTS %I.journal_entry_lines (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      journal_entry_id uuid NOT NULL REFERENCES %I.journal_entries(id) ON DELETE CASCADE,
      gl_account_id uuid NOT NULL REFERENCES %I.gl_accounts(id),
      debit numeric(12,2) NOT NULL DEFAULT 0,
      credit numeric(12,2) NOT NULL DEFAULT 0,
      CHECK ((debit > 0 AND credit = 0) OR (credit > 0 AND debit = 0))
    );

    CREATE TABLE IF NOT EXISTS %I.expenses (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      gl_account_id uuid NOT NULL REFERENCES %I.gl_accounts(id),
      supplier_id uuid REFERENCES %I.suppliers(id),
      description text NOT NULL,
      amount numeric(12,2) NOT NULL CHECK (amount > 0),
      payment_method public.payment_method NOT NULL,
      expense_date date NOT NULL DEFAULT CURRENT_DATE,
      created_by uuid REFERENCES %I.users(id)
    );

    CREATE TABLE IF NOT EXISTS %I.notification_queue (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      customer_id uuid REFERENCES %I.customers(id),
      job_card_id uuid REFERENCES %I.job_cards(id),
      channel public.notification_channel NOT NULL,
      status public.notification_status NOT NULL DEFAULT 'queued',
      recipient text NOT NULL,
      template_key text NOT NULL,
      locale text NOT NULL DEFAULT 'en',
      payload jsonb NOT NULL DEFAULT '{}'::jsonb,
      attempts integer NOT NULL DEFAULT 0,
      scheduled_at timestamptz NOT NULL DEFAULT now(),
      sent_at timestamptz,
      provider_response jsonb
    );

    CREATE TABLE IF NOT EXISTS %I.audit_events (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      actor_id uuid REFERENCES %I.users(id),
      entity_type text NOT NULL,
      entity_id uuid,
      action text NOT NULL,
      before_state jsonb,
      after_state jsonb,
      ip_address inet,
      user_agent text,
      created_at timestamptz NOT NULL DEFAULT now()
    );
  $SQL$,
  v_schema,
  v_schema,
  v_schema,
  v_schema, v_schema,
  v_schema, v_schema, v_schema, v_schema, v_schema,
  v_schema, v_schema, v_schema,
  v_schema, v_schema, v_schema,
  v_schema, v_schema,
  v_schema,
  v_schema,
  v_schema, v_schema, v_schema,
  v_schema, v_schema, v_schema,
  v_schema, v_schema, v_schema, v_schema, v_schema, v_schema,
  v_schema, v_schema, v_schema, v_schema, v_schema,
  v_schema,
  v_schema, v_schema,
  v_schema, v_schema, v_schema, v_schema,
  v_schema, v_schema, v_schema,
  v_schema, v_schema, v_schema, v_schema, v_schema, v_schema,
  v_schema, v_schema, v_schema,
  v_schema, v_schema, v_schema, v_schema,
  v_schema, v_schema,
  v_schema, v_schema, v_schema,
  v_schema, v_schema, v_schema,
  v_schema, v_schema,
  v_schema, v_schema,
  v_schema, v_schema, v_schema, v_schema,
  v_schema, v_schema,
  v_schema, v_schema, v_schema,
  v_schema, v_schema
  );

  EXECUTE format('CREATE INDEX IF NOT EXISTS idx_%s_customers_search ON %I.customers USING gin (to_tsvector(''simple'', coalesce(name,'''') || '' '' || coalesce(primary_phone,'''')))', replace(v_schema, 'tenant_', ''), v_schema);
  EXECUTE format('CREATE INDEX IF NOT EXISTS idx_%s_job_cards_status_created ON %I.job_cards(status, created_at DESC)', replace(v_schema, 'tenant_', ''), v_schema);
  EXECUTE format('CREATE INDEX IF NOT EXISTS idx_%s_job_cards_technician ON %I.job_cards(assigned_technician_id, status)', replace(v_schema, 'tenant_', ''), v_schema);
  EXECUTE format('CREATE INDEX IF NOT EXISTS idx_%s_stock_low ON %I.stock_levels(item_id, warehouse_id) WHERE quantity <= reserved_quantity', replace(v_schema, 'tenant_', ''), v_schema);
  EXECUTE format('CREATE INDEX IF NOT EXISTS idx_%s_transactions_date ON %I.transactions(created_at DESC, transaction_type)', replace(v_schema, 'tenant_', ''), v_schema);
  EXECUTE format('CREATE INDEX IF NOT EXISTS idx_%s_notifications_due ON %I.notification_queue(status, scheduled_at)', replace(v_schema, 'tenant_', ''), v_schema);
END;
$$;

CREATE OR REPLACE FUNCTION public.assert_valid_job_transition(
  p_from public.job_status,
  p_to public.job_status
) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  IF p_from = p_to THEN
    RETURN;
  END IF;

  IF NOT (
    (p_from = 'intake_received' AND p_to = 'under_inspection') OR
    (p_from = 'under_inspection' AND p_to IN ('awaiting_parts', 'in_progress', 'cancelled')) OR
    (p_from = 'awaiting_parts' AND p_to IN ('in_progress', 'cancelled')) OR
    (p_from = 'in_progress' AND p_to IN ('ready_for_pickup', 'awaiting_parts', 'cancelled')) OR
    (p_from = 'ready_for_pickup' AND p_to IN ('closed', 'in_progress')) OR
    (p_from = 'closed' AND p_to = 'closed') OR
    (p_from = 'cancelled' AND p_to = 'cancelled')
  ) THEN
    RAISE EXCEPTION 'Invalid job status transition: % -> %', p_from, p_to
      USING ERRCODE = 'check_violation';
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.transition_job_status(
  p_schema text,
  p_job_card_id uuid,
  p_to_status public.job_status,
  p_user_id uuid,
  p_notes text DEFAULT NULL
) RETURNS void LANGUAGE plpgsql AS $$
DECLARE
  v_from_status public.job_status;
BEGIN
  EXECUTE format('SELECT status FROM %I.job_cards WHERE id = $1 FOR UPDATE', p_schema)
    INTO v_from_status USING p_job_card_id;

  IF v_from_status IS NULL THEN
    RAISE EXCEPTION 'Job card not found: %', p_job_card_id;
  END IF;

  PERFORM public.assert_valid_job_transition(v_from_status, p_to_status);

  EXECUTE format(
    'UPDATE %I.job_cards
        SET status = $1,
            started_at = CASE WHEN $1 = ''in_progress'' AND started_at IS NULL THEN now() ELSE started_at END,
            completed_at = CASE WHEN $1 = ''ready_for_pickup'' THEN now() ELSE completed_at END,
            closed_at = CASE WHEN $1 = ''closed'' THEN now() ELSE closed_at END,
            version = version + 1,
            updated_at = now()
      WHERE id = $2',
    p_schema
  ) USING p_to_status, p_job_card_id;

  EXECUTE format(
    'INSERT INTO %I.job_status_history(job_card_id, from_status, to_status, notes, changed_by)
     VALUES ($1,$2,$3,$4,$5)',
    p_schema
  ) USING p_job_card_id, v_from_status, p_to_status, p_notes, p_user_id;

  IF p_to_status IN ('intake_received', 'awaiting_parts', 'ready_for_pickup') THEN
    EXECUTE format(
      'INSERT INTO %I.notification_queue(customer_id, job_card_id, channel, recipient, template_key, locale, payload)
       SELECT c.id, j.id, ''whatsapp'', c.primary_phone, $1, ''ar'', jsonb_build_object(''ticketNumber'', j.ticket_number, ''status'', j.status)
         FROM %I.job_cards j
         JOIN %I.customers c ON c.id = j.customer_id
        WHERE j.id = $2',
      p_schema, p_schema, p_schema
    ) USING 'repair.' || p_to_status::text, p_job_card_id;
  END IF;
END;
$$;

-- Transactional stock deduction. Call this when a part is attached to a job card.
CREATE OR REPLACE FUNCTION public.attach_part_to_job(
  p_schema text,
  p_job_card_id uuid,
  p_item_id uuid,
  p_warehouse_id uuid,
  p_quantity numeric,
  p_unit_price numeric,
  p_user_id uuid
) RETURNS void LANGUAGE plpgsql AS $$
DECLARE
  v_available numeric;
  v_cost numeric;
BEGIN
  EXECUTE format('SELECT quantity - reserved_quantity FROM %I.stock_levels WHERE item_id = $1 AND warehouse_id = $2 FOR UPDATE', p_schema)
    INTO v_available USING p_item_id, p_warehouse_id;

  IF COALESCE(v_available, 0) < p_quantity THEN
    RAISE EXCEPTION 'Insufficient stock for item % in warehouse %', p_item_id, p_warehouse_id;
  END IF;

  EXECUTE format('SELECT average_cost FROM %I.inventory_items WHERE id = $1', p_schema)
    INTO v_cost USING p_item_id;

  EXECUTE format('UPDATE %I.stock_levels SET quantity = quantity - $1 WHERE item_id = $2 AND warehouse_id = $3', p_schema)
    USING p_quantity, p_item_id, p_warehouse_id;

  EXECUTE format('INSERT INTO %I.job_parts(job_card_id, item_id, warehouse_id, quantity, unit_price, unit_cost, attached_by) VALUES ($1,$2,$3,$4,$5,$6,$7)', p_schema)
    USING p_job_card_id, p_item_id, p_warehouse_id, p_quantity, p_unit_price, COALESCE(v_cost,0), p_user_id;

  EXECUTE format('INSERT INTO %I.inventory_movements(item_id, warehouse_id, movement_type, quantity, unit_cost, job_card_id, created_by) VALUES ($1,$2,''repair_consumption'',-$3,$4,$5,$6)', p_schema)
    USING p_item_id, p_warehouse_id, p_quantity, COALESCE(v_cost,0), p_job_card_id, p_user_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.receive_purchase_order(
  p_schema text,
  p_purchase_order_id uuid,
  p_user_id uuid
) RETURNS void LANGUAGE plpgsql AS $$
DECLARE
  v_line record;
  v_current_qty numeric;
  v_current_cost numeric;
  v_new_avg numeric;
BEGIN
  FOR v_line IN EXECUTE format(
    'SELECT item_id, warehouse_id, quantity, unit_cost
       FROM %I.purchase_order_lines
      WHERE purchase_order_id = $1',
    p_schema
  ) USING p_purchase_order_id
  LOOP
    EXECUTE format('SELECT average_cost FROM %I.inventory_items WHERE id = $1 FOR UPDATE', p_schema)
      INTO v_current_cost USING v_line.item_id;

    EXECUTE format(
      'INSERT INTO %I.stock_levels(item_id, warehouse_id, quantity, reserved_quantity)
       VALUES ($1,$2,0,0)
       ON CONFLICT (item_id, warehouse_id) DO NOTHING',
      p_schema
    ) USING v_line.item_id, v_line.warehouse_id;

    EXECUTE format('SELECT quantity FROM %I.stock_levels WHERE item_id = $1 AND warehouse_id = $2 FOR UPDATE', p_schema)
      INTO v_current_qty USING v_line.item_id, v_line.warehouse_id;

    v_new_avg :=
      CASE
        WHEN COALESCE(v_current_qty, 0) + v_line.quantity <= 0 THEN v_line.unit_cost
        ELSE ((COALESCE(v_current_qty, 0) * COALESCE(v_current_cost, 0)) + (v_line.quantity * v_line.unit_cost))
             / (COALESCE(v_current_qty, 0) + v_line.quantity)
      END;

    EXECUTE format('UPDATE %I.stock_levels SET quantity = quantity + $1 WHERE item_id = $2 AND warehouse_id = $3', p_schema)
      USING v_line.quantity, v_line.item_id, v_line.warehouse_id;

    EXECUTE format('UPDATE %I.inventory_items SET average_cost = $1, updated_at = now() WHERE id = $2', p_schema)
      USING v_new_avg, v_line.item_id;

    EXECUTE format(
      'INSERT INTO %I.inventory_movements(item_id, warehouse_id, movement_type, quantity, unit_cost, reference, created_by)
       VALUES ($1,$2,''purchase_receipt'',$3,$4,$5,$6)',
      p_schema
    ) USING v_line.item_id, v_line.warehouse_id, v_line.quantity, v_line.unit_cost, p_purchase_order_id::text, p_user_id;
  END LOOP;

  EXECUTE format('UPDATE %I.purchase_orders SET status = ''received'', received_at = now() WHERE id = $1', p_schema)
    USING p_purchase_order_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.create_tenant_operational_views(p_tenant_id uuid)
RETURNS void LANGUAGE plpgsql AS $$
DECLARE
  v_schema text;
BEGIN
  SELECT schema_name INTO v_schema FROM public.tenants WHERE id = p_tenant_id;
  IF v_schema IS NULL THEN
    RAISE EXCEPTION 'Tenant not found: %', p_tenant_id;
  END IF;

  EXECUTE format($SQL$
    CREATE OR REPLACE VIEW %I.low_stock_alerts AS
    SELECT
      i.id AS item_id,
      i.sku,
      i.name_en,
      i.name_ar,
      i.safety_stock,
      w.id AS warehouse_id,
      w.name AS warehouse_name,
      sl.quantity,
      sl.reserved_quantity,
      (sl.quantity - sl.reserved_quantity) AS available_quantity
    FROM %I.inventory_items i
    JOIN %I.stock_levels sl ON sl.item_id = i.id
    JOIN %I.warehouses w ON w.id = sl.warehouse_id
    WHERE i.is_active = true
      AND (sl.quantity - sl.reserved_quantity) <= i.safety_stock;

    CREATE OR REPLACE VIEW %I.job_profitability AS
    SELECT
      j.id AS job_card_id,
      j.ticket_number,
      j.assigned_technician_id,
      j.status,
      COALESCE(j.labor_final, 0) AS labor_revenue,
      COALESCE(SUM(p.quantity * p.unit_price), 0) AS parts_revenue,
      COALESCE(SUM(p.quantity * p.unit_cost), 0) AS parts_cost,
      COALESCE(j.labor_final, 0) + COALESCE(SUM(p.quantity * p.unit_price), 0) AS gross_revenue,
      COALESCE(j.labor_final, 0) + COALESCE(SUM(p.quantity * (p.unit_price - p.unit_cost)), 0) AS gross_margin,
      j.created_at,
      j.closed_at
    FROM %I.job_cards j
    LEFT JOIN %I.job_parts p ON p.job_card_id = j.id
    GROUP BY j.id;

    CREATE OR REPLACE VIEW %I.customer_timeline AS
    SELECT customer_id, created_at, 'job_card' AS event_type, id AS entity_id, ticket_number AS title
      FROM %I.job_cards
    UNION ALL
    SELECT customer_id, created_at, 'transaction' AS event_type, id AS entity_id, transaction_number AS title
      FROM %I.transactions
    WHERE customer_id IS NOT NULL
    UNION ALL
    SELECT customer_id, scheduled_at AS created_at, 'notification' AS event_type, id AS entity_id, template_key AS title
      FROM %I.notification_queue
    WHERE customer_id IS NOT NULL;
  $SQL$,
  v_schema, v_schema, v_schema, v_schema,
  v_schema, v_schema, v_schema,
  v_schema, v_schema, v_schema,
  v_schema
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.assert_balanced_journal_entry(
  p_schema text,
  p_journal_entry_id uuid
) RETURNS void LANGUAGE plpgsql AS $$
DECLARE
  v_debits numeric;
  v_credits numeric;
BEGIN
  EXECUTE format(
    'SELECT COALESCE(SUM(debit),0), COALESCE(SUM(credit),0)
       FROM %I.journal_entry_lines
      WHERE journal_entry_id = $1',
    p_schema
  ) INTO v_debits, v_credits USING p_journal_entry_id;

  IF v_debits <> v_credits THEN
    RAISE EXCEPTION 'Unbalanced journal entry %. Debits %, credits %', p_journal_entry_id, v_debits, v_credits
      USING ERRCODE = 'check_violation';
  END IF;
END;
$$;
