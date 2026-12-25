create extension if not exists pgcrypto;

create table if not exists public.users (
    id uuid primary key default gen_random_uuid(),
    name text not null,
    email text not null unique,
    password_hash text not null,
    phone text,
    location text,
    role text not null default 'user' check (role in ('user', 'admin')),
    created_at timestamptz not null default now()
);

create table if not exists public.carbon_records (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references public.users(id) on delete cascade,
    transport_type text,
    distance_travelled numeric(12, 2) not null default 0 check (distance_travelled >= 0),
    transport_emission numeric(12, 2) not null default 0 check (transport_emission >= 0),
    electricity_units numeric(12, 2) not null default 0 check (electricity_units >= 0),
    electricity_emission numeric(12, 2) not null default 0 check (electricity_emission >= 0),
    lpg_usage numeric(12, 2) not null default 0 check (lpg_usage >= 0),
    lpg_emission numeric(12, 2) not null default 0 check (lpg_emission >= 0),
    food_type text,
    food_emission numeric(12, 2) not null default 0 check (food_emission >= 0),
    total_emission numeric(12, 2) not null default 0 check (total_emission >= 0),
    record_date date not null,
    created_at timestamptz not null default now()
);

create table if not exists public.electricity_records (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references public.users(id) on delete cascade,
    appliance_name text not null,
    usage_hours numeric(12, 2) not null check (usage_hours >= 0),
    units_consumed numeric(12, 2) not null check (units_consumed >= 0),
    carbon_emission numeric(12, 2) not null default 0 check (carbon_emission >= 0),
    record_date date not null,
    created_at timestamptz not null default now()
);

create table if not exists public.water_records (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references public.users(id) on delete cascade,
    activity_type text not null,
    water_consumed numeric(12, 2) not null check (water_consumed >= 0),
    record_date date not null,
    created_at timestamptz not null default now()
);

create table if not exists public.waste_records (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references public.users(id) on delete cascade,
    waste_type text not null,
    quantity numeric(12, 2) not null check (quantity >= 0),
    recycled_quantity numeric(12, 2) not null default 0
        check (recycled_quantity >= 0 and recycled_quantity <= quantity),
    disposal_method text not null,
    record_date date not null,
    created_at timestamptz not null default now()
);

create index if not exists carbon_records_user_date_idx on public.carbon_records(user_id, record_date desc);
create index if not exists electricity_records_user_date_idx on public.electricity_records(user_id, record_date desc);
create index if not exists water_records_user_date_idx on public.water_records(user_id, record_date desc);
create index if not exists waste_records_user_date_idx on public.waste_records(user_id, record_date desc);

alter table public.users enable row level security;
alter table public.carbon_records enable row level security;
alter table public.electricity_records enable row level security;
alter table public.water_records enable row level security;
alter table public.waste_records enable row level security;
