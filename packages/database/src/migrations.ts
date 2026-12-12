/**
 * Ordered, append-only migrations. Never edit a migration that has shipped: add a new one.
 *
 * Multi-tenant model:
 *  - Global tables (tenants, users, memberships, sessions, webhook_events) are reachable only
 *    by the owner connection inside the auth/system modules.
 *  - Every tenant-scoped table has tenant_id + FORCE ROW LEVEL SECURITY. Application queries
 *    run as the restricted role `shinovare_app` with `app.tenant_id` set per transaction,
 *    so a missing WHERE clause still cannot leak or modify another tenant's rows.
 *  - Intra-tenant references use composite foreign keys (tenant_id, id): FK checks bypass RLS,
 *    so this is what stops a row in tenant A from pointing at a row in tenant B.
 *  - audit_log is append-only for the application role (no UPDATE/DELETE grant).
 */
export interface Migration {
  id: string;
  sql: string;
}

const TENANT_TABLES = [
  'tenant_settings',
  'branches',
  'categories',
  'media',
  'products',
  'inventory_movements',
  'tenant_counters',
  'orders',
  'order_items',
  'saved_configurations',
  'pages',
  'page_versions',
  'integrations',
  'audit_log',
  'leads',
];

export const migrations: Migration[] = [
  {
    id: '0001_foundation',
    sql: /* sql */ `
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'shinovare_app') then
    create role shinovare_app nologin;
  end if;
end $$;
grant shinovare_app to current_user;
grant usage on schema public to shinovare_app;

create or replace function app_current_tenant() returns uuid
  language sql stable
  as $$ select nullif(current_setting('app.tenant_id', true), '')::uuid $$;
grant execute on function app_current_tenant() to shinovare_app;

create table tenants (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null check (char_length(name) between 1 and 120),
  kind text not null default 'merchant' check (kind in ('platform','merchant')),
  plan text not null default 'starter' check (plan in ('starter','business','professional','intelligence')),
  status text not null default 'active' check (status in ('active','suspended','sandbox')),
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  constraint tenants_slug_format check (slug ~ '^[a-z0-9][a-z0-9-]{1,46}[a-z0-9]$')
);

create table users (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  name text not null,
  password_hash text not null,
  platform_role text check (platform_role in ('platform_admin')),
  disabled boolean not null default false,
  failed_logins integer not null default 0,
  locked_until timestamptz,
  created_at timestamptz not null default now(),
  constraint users_email_lower check (email = lower(email))
);

create table memberships (
  user_id uuid not null references users(id) on delete cascade,
  tenant_id uuid not null references tenants(id) on delete cascade,
  role text not null check (role in ('owner','admin','manager','staff')),
  created_at timestamptz not null default now(),
  primary key (user_id, tenant_id)
);
create index memberships_tenant_idx on memberships(tenant_id);

create table sessions (
  id uuid primary key default gen_random_uuid(),
  token_hash text not null unique,
  csrf_hash text not null,
  user_id uuid not null references users(id) on delete cascade,
  tenant_id uuid references tenants(id) on delete set null,
  ip text,
  user_agent text,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  expires_at timestamptz not null
);
create index sessions_user_idx on sessions(user_id);
create index sessions_expires_idx on sessions(expires_at);

create table tenant_settings (
  tenant_id uuid primary key references tenants(id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table branches (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  address text not null default '',
  phone text not null default '',
  pickup_enabled boolean not null default true,
  delivery_enabled boolean not null default false,
  created_at timestamptz not null default now(),
  unique (tenant_id, id)
);

create table categories (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  slug text not null,
  position integer not null default 0,
  created_at timestamptz not null default now(),
  unique (tenant_id, id),
  unique (tenant_id, slug)
);

create table media (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete cascade,
  content_type text not null check (content_type in ('image/jpeg','image/png','image/webp','image/avif')),
  byte_size integer not null check (byte_size > 0 and byte_size <= 4194304),
  sha256 text not null,
  data bytea,
  storage_key text,
  alt text not null default '',
  created_by uuid,
  created_at timestamptz not null default now(),
  unique (tenant_id, id)
);

create table products (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete cascade,
  category_id uuid,
  image_id uuid,
  sku text,
  name text not null check (char_length(name) between 1 and 140),
  slug text not null,
  description text not null default '',
  kind text not null default 'product',
  price_cents integer not null check (price_cents between 0 and 100000000),
  currency text not null default 'USD' check (currency ~ '^[A-Z]{3}$'),
  status text not null default 'active' check (status in ('active','draft','archived')),
  track_inventory boolean not null default true,
  stock integer not null default 0 check (stock >= 0),
  low_stock_threshold integer not null default 5 check (low_stock_threshold >= 0),
  attributes jsonb not null default '{}'::jsonb,
  position integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tenant_id, id),
  unique (tenant_id, slug),
  foreign key (tenant_id, category_id) references categories(tenant_id, id) on delete set null (category_id),
  foreign key (tenant_id, image_id) references media(tenant_id, id) on delete set null (image_id)
);
create index products_tenant_status_idx on products(tenant_id, status, position);

create table inventory_movements (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete cascade,
  product_id uuid not null,
  delta integer not null,
  reason text not null check (reason in ('adjustment','sale','restock','cancellation','correction')),
  note text not null default '',
  actor_user_id uuid,
  created_at timestamptz not null default now(),
  foreign key (tenant_id, product_id) references products(tenant_id, id) on delete cascade
);

create table tenant_counters (
  tenant_id uuid not null references tenants(id) on delete cascade,
  name text not null,
  value integer not null default 0,
  primary key (tenant_id, name)
);

create table orders (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete cascade,
  number integer not null,
  status text not null default 'received'
    check (status in ('received','preparing','ready','out_for_delivery','completed','cancelled')),
  payment_status text not null default 'unpaid'
    check (payment_status in ('unpaid','pending','paid','failed','refunded','partially_refunded','amount_mismatch')),
  payment_provider text,
  payment_ref text,
  fulfillment text not null check (fulfillment in ('pickup','delivery')),
  scheduled_for timestamptz,
  customer_name text not null,
  customer_email text,
  customer_phone text,
  delivery_address text,
  delivery_zone text,
  note text not null default '',
  gift_message text not null default '',
  subtotal_cents integer not null check (subtotal_cents >= 0),
  delivery_cents integer not null default 0 check (delivery_cents >= 0),
  tax_cents integer not null default 0 check (tax_cents >= 0),
  total_cents integer not null check (total_cents >= 0),
  currency text not null default 'USD',
  idempotency_key text not null,
  source text not null default 'storefront',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tenant_id, id),
  unique (tenant_id, number),
  unique (tenant_id, idempotency_key)
);
create index orders_tenant_created_idx on orders(tenant_id, created_at desc);

create table order_items (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete cascade,
  order_id uuid not null,
  product_id uuid,
  name text not null,
  unit_price_cents integer not null check (unit_price_cents >= 0),
  quantity integer not null check (quantity between 1 and 999),
  options jsonb not null default '{}'::jsonb,
  foreign key (tenant_id, order_id) references orders(tenant_id, id) on delete cascade,
  foreign key (tenant_id, product_id) references products(tenant_id, id) on delete set null (product_id)
);

create table saved_configurations (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete cascade,
  kind text not null,
  code text not null,
  data jsonb not null,
  created_at timestamptz not null default now(),
  unique (tenant_id, code)
);

create table pages (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete cascade,
  slug text not null,
  title text not null,
  draft jsonb not null default '{}'::jsonb,
  draft_rev integer not null default 0,
  draft_updated_at timestamptz not null default now(),
  draft_updated_by uuid,
  published_version_id uuid,
  created_at timestamptz not null default now(),
  unique (tenant_id, id),
  unique (tenant_id, slug)
);

create table page_versions (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete cascade,
  page_id uuid not null,
  version integer not null,
  content jsonb not null,
  note text not null default '',
  created_by uuid,
  created_at timestamptz not null default now(),
  unique (tenant_id, id),
  unique (tenant_id, page_id, version),
  foreign key (tenant_id, page_id) references pages(tenant_id, id) on delete cascade
);
alter table pages add constraint pages_published_fk
  foreign key (tenant_id, published_version_id) references page_versions(tenant_id, id)
  on delete set null (published_version_id);

create table integrations (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete cascade,
  provider text not null,
  mode text not null default 'test' check (mode in ('test','live')),
  status text not null default 'not_connected' check (status in ('not_connected','pending','connected','error')),
  account_ref text,
  credentials_enc text,
  last_verified_at timestamptz,
  last_error text,
  updated_at timestamptz not null default now(),
  unique (tenant_id, provider)
);

create table webhook_events (
  id uuid primary key default gen_random_uuid(),
  provider text not null,
  event_id text not null,
  tenant_id uuid references tenants(id) on delete set null,
  type text not null,
  status text not null default 'received' check (status in ('received','processed','ignored','failed')),
  payload_sha256 text not null,
  error text,
  received_at timestamptz not null default now(),
  processed_at timestamptz,
  unique (provider, event_id)
);

create table audit_log (
  id bigint generated always as identity primary key,
  tenant_id uuid references tenants(id) on delete cascade,
  actor_user_id uuid,
  action text not null,
  entity_type text not null default '',
  entity_id text not null default '',
  data jsonb not null default '{}'::jsonb,
  ip text,
  created_at timestamptz not null default now()
);
create index audit_tenant_created_idx on audit_log(tenant_id, created_at desc);

create table leads (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete cascade,
  kind text not null check (kind in ('demo','consulting','project','contact')),
  name text not null,
  email text not null,
  phone text not null default '',
  company text not null default '',
  industry text not null default '',
  budget text not null default '',
  language text not null default 'es' check (language in ('es','en')),
  message text not null default '',
  configuration jsonb,
  status text not null default 'new' check (status in ('new','contacted','qualified','proposal','won','lost')),
  source text not null default 'website',
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index leads_tenant_status_idx on leads(tenant_id, status, created_at desc);

do $$
declare t text;
begin
  foreach t in array array[${TENANT_TABLES.map((t) => `'${t}'`).join(',')}]
  loop
    execute format('alter table %I enable row level security', t);
    execute format('alter table %I force row level security', t);
    execute format(
      'create policy %I on %I using (tenant_id = app_current_tenant()) with check (tenant_id = app_current_tenant())',
      t || '_tenant_isolation', t);
    if t = 'audit_log' then
      execute format('grant select, insert on %I to shinovare_app', t);
    else
      execute format('grant select, insert, update, delete on %I to shinovare_app', t);
    end if;
  end loop;
end $$;
`,
  },
  {
    // Keep receipt lines in the order the customer composed them (flowers, wrap, ribbon, card, fee).
    id: '0002_order_item_position',
    sql: /* sql */ `alter table order_items add column position integer not null default 0;`,
  },
];

export { TENANT_TABLES };
