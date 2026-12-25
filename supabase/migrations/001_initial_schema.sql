-- SugarCare Initial Database Schema & Row Level Security
-- Run this in your Supabase SQL Editor or via Supabase CLI.

create extension if not exists "pgcrypto";

-- 1. Profiles
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('patient', 'family')) default 'patient',
  full_name text not null default '',
  phone text,
  timezone text not null default 'Asia/Kolkata',
  language text not null default 'en',
  target_fasting_min integer not null default 80,
  target_fasting_max integer not null default 130,
  target_post_meal_min integer not null default 90,
  target_post_meal_max integer not null default 180,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Family Connections
create table if not exists public.family_connections (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.profiles(id) on delete cascade,
  family_member_id uuid references public.profiles(id) on delete set null,
  invite_code text not null unique,
  relationship text not null default 'Family Member',
  status text not null check (status in ('pending', 'accepted', 'revoked')) default 'pending',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Helper function for RLS: checks if current user is the patient or an accepted family member
create or replace function public.is_authorized_for_patient(p_patient_id uuid)
returns boolean
language sql
security definer
stable
as $$
  select
    auth.uid() = p_patient_id
    or exists (
      select 1 from public.family_connections fc
      where fc.patient_id = p_patient_id
        and fc.family_member_id = auth.uid()
        and fc.status = 'accepted'
    );
$$;

-- 3. Blood Sugar Readings
create table if not exists public.blood_sugar_readings (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.profiles(id) on delete cascade,
  recorded_by uuid not null references public.profiles(id) on delete set null,
  reading_type text not null check (reading_type in ('fasting', 'post_meal')),
  value_mg_dl integer not null check (value_mg_dl > 10 and value_mg_dl < 1200),
  reading_date date not null,
  reading_time time not null,
  meal_name text,
  minutes_after_meal integer,
  notes text,
  client_uuid uuid unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 4. Sugar Check Schedules
create table if not exists public.sugar_check_schedules (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.profiles(id) on delete cascade,
  check_type text not null check (check_type in ('fasting', 'post_meal')),
  next_check_date date not null,
  reminder_time time not null default '07:30:00',
  frequency text not null check (frequency in ('daily', 'every_2_days', 'every_3_days', 'weekly', 'custom')) default 'daily',
  custom_interval_days integer,
  enabled boolean not null default true,
  last_completed_at timestamptz,
  updated_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (patient_id, check_type)
);

-- 5. Meal Plans
create table if not exists public.meal_plans (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.profiles(id) on delete cascade,
  title text not null default 'SugarCare Meal Timetable',
  start_date date not null default '2026-12-20',
  end_date date not null default '2027-01-20',
  is_active boolean not null default true,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 6. Scheduled Meals
create table if not exists public.scheduled_meals (
  id uuid primary key default gen_random_uuid(),
  meal_plan_id uuid not null references public.meal_plans(id) on delete cascade,
  patient_id uuid not null references public.profiles(id) on delete cascade,
  plan_date date not null,
  slot_type text not null check (slot_type in ('breakfast', 'mid_morning_fruit', 'lunch', 'evening_snack', 'optional_soup', 'dinner')),
  scheduled_time time not null,
  meal_name text not null,
  notes text,
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 7. Meal Logs
create table if not exists public.meal_logs (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.profiles(id) on delete cascade,
  scheduled_meal_id uuid references public.scheduled_meals(id) on delete set null,
  log_date date not null,
  slot_type text not null check (slot_type in ('breakfast', 'mid_morning_fruit', 'lunch', 'evening_snack', 'optional_soup', 'dinner')),
  scheduled_meal_name text not null,
  actual_meal_name text not null,
  scheduled_time time not null,
  actual_time time,
  status text not null check (status in ('pending', 'eaten_on_time', 'eaten_late', 'skipped')) default 'pending',
  notes text,
  recorded_by uuid references public.profiles(id) on delete set null,
  client_uuid uuid unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 8. Medicine Records
create table if not exists public.medicine_records (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.profiles(id) on delete cascade,
  name text not null,
  dose text not null default '',
  instructions text not null default '',
  relation_to_meal text not null check (relation_to_meal in ('before', 'with', 'after', 'independent')) default 'before',
  start_date date not null default current_date,
  end_date date,
  is_active boolean not null default true,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 9. Medicine Schedules
create table if not exists public.medicine_schedules (
  id uuid primary key default gen_random_uuid(),
  medicine_id uuid not null references public.medicine_records(id) on delete cascade,
  patient_id uuid not null references public.profiles(id) on delete cascade,
  label text not null,
  scheduled_time time not null,
  enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 10. Medicine Logs
create table if not exists public.medicine_logs (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.profiles(id) on delete cascade,
  medicine_id uuid not null references public.medicine_records(id) on delete cascade,
  schedule_id uuid references public.medicine_schedules(id) on delete set null,
  log_date date not null,
  scheduled_time time not null,
  status text not null check (status in ('pending', 'taken', 'not_taken', 'missed')) default 'pending',
  taken_at timestamptz,
  reason text,
  recorded_by uuid references public.profiles(id) on delete set null,
  client_uuid uuid unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 11. Reminders
create table if not exists public.reminders (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.profiles(id) on delete cascade,
  reminder_type text not null,
  title text not null,
  body text not null,
  scheduled_time time not null,
  snoozed_until timestamptz,
  status text not null check (status in ('pending', 'acknowledged', 'snoozed', 'missed')) default 'pending',
  reference_id uuid,
  reference_date date not null default current_date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 12. Notifications
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  patient_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  body text not null,
  notification_type text not null default 'info',
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

-- 13. Family Comments
create table if not exists public.family_comments (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.profiles(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  activity_id uuid,
  comment_text text not null,
  likes_count integer not null default 0,
  liked_by uuid[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 14. Activity Logs
create table if not exists public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.profiles(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete set null,
  activity_type text not null,
  title text not null,
  details text,
  occurred_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

-- 15. User Preferences
create table if not exists public.user_preferences (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  push_enabled boolean not null default false,
  sound_enabled boolean not null default true,
  quiet_hours_start time,
  quiet_hours_end time,
  notify_missed_meals boolean not null default true,
  notify_missed_medicines boolean not null default true,
  notify_sugar_readings boolean not null default true,
  updated_at timestamptz not null default now()
);

-- 16. Audit Logs
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.profiles(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete set null,
  table_name text not null,
  record_id uuid,
  action text not null check (action in ('insert', 'update', 'delete')),
  old_data jsonb,
  new_data jsonb,
  created_at timestamptz not null default now()
);

-- Enable Row Level Security on all tables
alter table public.profiles enable row level security;
alter table public.family_connections enable row level security;
alter table public.blood_sugar_readings enable row level security;
alter table public.sugar_check_schedules enable row level security;
alter table public.meal_plans enable row level security;
alter table public.scheduled_meals enable row level security;
alter table public.meal_logs enable row level security;
alter table public.medicine_records enable row level security;
alter table public.medicine_schedules enable row level security;
alter table public.medicine_logs enable row level security;
alter table public.reminders enable row level security;
alter table public.notifications enable row level security;
alter table public.family_comments enable row level security;
alter table public.activity_logs enable row level security;
alter table public.user_preferences enable row level security;
alter table public.audit_logs enable row level security;

-- Profiles policies
create policy "Users can view own profile or authorized patient profiles"
  on public.profiles for select
  using (auth.uid() = id or public.is_authorized_for_patient(id));

create policy "Users can insert own profile"
  on public.profiles for insert
  with check (auth.uid() = id);

create policy "Users can update own profile"
  on public.profiles for update
  using (auth.uid() = id);

-- Family Connections policies
create policy "Users can view their family connections"
  on public.family_connections for select
  using (auth.uid() = patient_id or auth.uid() = family_member_id or status = 'pending');

create policy "Patients can create family invites"
  on public.family_connections for insert
  with check (auth.uid() = patient_id);

create policy "Patients or invited family can update connection"
  on public.family_connections for update
  using (auth.uid() = patient_id or auth.uid() = family_member_id or status = 'pending');

-- Patient-scoped tables policies
create policy "Authorized access to blood_sugar_readings"
  on public.blood_sugar_readings for all
  using (public.is_authorized_for_patient(patient_id))
  with check (public.is_authorized_for_patient(patient_id));

create policy "Authorized access to sugar_check_schedules"
  on public.sugar_check_schedules for all
  using (public.is_authorized_for_patient(patient_id))
  with check (public.is_authorized_for_patient(patient_id));

create policy "Authorized access to meal_plans"
  on public.meal_plans for all
  using (public.is_authorized_for_patient(patient_id))
  with check (public.is_authorized_for_patient(patient_id));

create policy "Authorized access to scheduled_meals"
  on public.scheduled_meals for all
  using (public.is_authorized_for_patient(patient_id))
  with check (public.is_authorized_for_patient(patient_id));

create policy "Authorized access to meal_logs"
  on public.meal_logs for all
  using (public.is_authorized_for_patient(patient_id))
  with check (public.is_authorized_for_patient(patient_id));

create policy "Authorized access to medicine_records"
  on public.medicine_records for all
  using (public.is_authorized_for_patient(patient_id))
  with check (public.is_authorized_for_patient(patient_id));

create policy "Authorized access to medicine_schedules"
  on public.medicine_schedules for all
  using (public.is_authorized_for_patient(patient_id))
  with check (public.is_authorized_for_patient(patient_id));

create policy "Authorized access to medicine_logs"
  on public.medicine_logs for all
  using (public.is_authorized_for_patient(patient_id))
  with check (public.is_authorized_for_patient(patient_id));

create policy "Authorized access to reminders"
  on public.reminders for all
  using (public.is_authorized_for_patient(patient_id))
  with check (public.is_authorized_for_patient(patient_id));

create policy "Users can manage own notifications"
  on public.notifications for all
  using (auth.uid() = user_id or public.is_authorized_for_patient(patient_id))
  with check (auth.uid() = user_id or public.is_authorized_for_patient(patient_id));

create policy "Authorized access to family_comments"
  on public.family_comments for select
  using (public.is_authorized_for_patient(patient_id));

create policy "Authorized users can insert comments"
  on public.family_comments for insert
  with check (public.is_authorized_for_patient(patient_id) and auth.uid() = author_id);

create policy "Authors can update own comments or anyone authorized can like"
  on public.family_comments for update
  using (public.is_authorized_for_patient(patient_id));

create policy "Authors can delete own comments"
  on public.family_comments for delete
  using (auth.uid() = author_id);

create policy "Authorized access to activity_logs"
  on public.activity_logs for all
  using (public.is_authorized_for_patient(patient_id))
  with check (public.is_authorized_for_patient(patient_id));

create policy "Users can manage own preferences"
  on public.user_preferences for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Authorized access to audit_logs"
  on public.audit_logs for all
  using (public.is_authorized_for_patient(patient_id))
  with check (public.is_authorized_for_patient(patient_id));

-- Trigger to auto-create profile on signup
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
as $$
begin
  insert into public.profiles (id, full_name, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', ''),
    coalesce(new.raw_user_meta_data->>'role', 'patient')
  )
  on conflict (id) do nothing;

  insert into public.user_preferences (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();
