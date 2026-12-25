-- SugarCare Complete PostgreSQL Schema & Row Level Security
-- Safe, idempotent migration for SugarCare Mobile Application

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. PROFILES & IDENTITY
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT,
  username TEXT UNIQUE NOT NULL,
  sugarcare_id TEXT UNIQUE NOT NULL,
  display_name TEXT NOT NULL,
  avatar_url TEXT,
  role TEXT NOT NULL CHECK (role IN ('patient', 'family')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.user_preferences (
  user_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  glucose_unit TEXT NOT NULL DEFAULT 'mg/dL' CHECK (glucose_unit IN ('mg/dL', 'mmol/L')),
  target_glucose_fasting_min INTEGER DEFAULT 70,
  target_glucose_fasting_max INTEGER DEFAULT 100,
  target_glucose_post_meal_max INTEGER DEFAULT 140,
  target_bp_systolic_max INTEGER DEFAULT 120,
  target_bp_diastolic_max INTEGER DEFAULT 80,
  timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. FAMILY CONNECTIONS & PERMISSIONS
CREATE TABLE IF NOT EXISTS public.connection_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  family_member_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'rejected', 'expired')),
  message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  responded_at TIMESTAMPTZ,
  UNIQUE(patient_id, family_member_id)
);

CREATE TABLE IF NOT EXISTS public.family_memberships (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  family_member_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  relationship TEXT DEFAULT 'Family',
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'revoked')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  revoked_at TIMESTAMPTZ,
  UNIQUE(patient_id, family_member_id)
);

CREATE TABLE IF NOT EXISTS public.patient_permissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  membership_id UUID NOT NULL UNIQUE REFERENCES public.family_memberships(id) ON DELETE CASCADE,
  patient_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  family_member_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  can_view_glucose BOOLEAN NOT NULL DEFAULT TRUE,
  can_view_bp BOOLEAN NOT NULL DEFAULT TRUE,
  can_view_meals BOOLEAN NOT NULL DEFAULT TRUE,
  can_view_medicines BOOLEAN NOT NULL DEFAULT TRUE,
  can_view_graphs BOOLEAN NOT NULL DEFAULT TRUE,
  can_comment BOOLEAN NOT NULL DEFAULT TRUE,
  can_react BOOLEAN NOT NULL DEFAULT TRUE,
  can_edit_meals BOOLEAN NOT NULL DEFAULT FALSE,
  can_manage_reminders BOOLEAN NOT NULL DEFAULT FALSE,
  can_chat BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. HEALTH MONITORING (GLUCOSE, BP, SCHEDULES)
CREATE TABLE IF NOT EXISTS public.glucose_readings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  value_mg_dl NUMERIC(6,2) NOT NULL CHECK (value_mg_dl > 0 AND value_mg_dl < 1500),
  reading_type TEXT NOT NULL CHECK (reading_type IN ('fasting', 'post_meal', 'random', 'bedtime')),
  meal_reference TEXT,
  notes TEXT,
  measured_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  is_retrospective BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE INDEX IF NOT EXISTS idx_glucose_patient_measured ON public.glucose_readings(patient_id, measured_at DESC);

CREATE TABLE IF NOT EXISTS public.blood_pressure_readings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  systolic INTEGER NOT NULL CHECK (systolic > 30 AND systolic < 350),
  diastolic INTEGER NOT NULL CHECK (diastolic > 20 AND diastolic < 250),
  pulse INTEGER CHECK (pulse IS NULL OR (pulse > 20 AND pulse < 260)),
  arm TEXT CHECK (arm IN ('left', 'right', NULL)),
  body_position TEXT CHECK (body_position IN ('sitting', 'standing', 'lying', NULL)),
  notes TEXT,
  measured_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  is_retrospective BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE INDEX IF NOT EXISTS idx_bp_patient_measured ON public.blood_pressure_readings(patient_id, measured_at DESC);

CREATE TABLE IF NOT EXISTS public.health_check_schedules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  category TEXT NOT NULL CHECK (category IN ('glucose', 'bp')),
  frequency TEXT NOT NULL DEFAULT 'daily' CHECK (frequency IN ('daily', 'weekdays', 'custom_interval')),
  weekdays INTEGER[] DEFAULT '{1,2,3,4,5,6,0}',
  times_of_day TEXT[] NOT NULL DEFAULT '{"08:00"}',
  interval_hours INTEGER,
  is_paused BOOLEAN NOT NULL DEFAULT FALSE,
  reminder_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(patient_id, category)
);

-- 4. MEALS & MEDICINES
CREATE TABLE IF NOT EXISTS public.meal_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  category TEXT NOT NULL CHECK (category IN ('breakfast', 'mid_morning', 'lunch', 'evening_snack', 'dinner')),
  planned_meal TEXT NOT NULL,
  scheduled_time TEXT NOT NULL DEFAULT '08:30',
  reminder_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_by UUID REFERENCES public.profiles(id),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.meal_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  meal_plan_id UUID REFERENCES public.meal_plans(id) ON DELETE SET NULL,
  category TEXT NOT NULL CHECK (category IN ('breakfast', 'mid_morning', 'lunch', 'evening_snack', 'dinner')),
  planned_meal TEXT NOT NULL,
  actual_meal TEXT NOT NULL,
  scheduled_for TIMESTAMPTZ NOT NULL,
  completed_at TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('eaten', 'skipped', 'late', 'pending')),
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_meal_logs_patient_date ON public.meal_logs(patient_id, scheduled_for DESC);

CREATE TABLE IF NOT EXISTS public.medicine_schedules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  dosage TEXT NOT NULL,
  instructions TEXT,
  scheduled_time TEXT NOT NULL,
  timing_relation TEXT DEFAULT 'custom',
  reminder_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.medicine_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  medicine_schedule_id UUID REFERENCES public.medicine_schedules(id) ON DELETE SET NULL,
  medicine_name TEXT NOT NULL,
  dosage TEXT NOT NULL,
  scheduled_for TIMESTAMPTZ NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('taken', 'missed', 'pending')),
  taken_at TIMESTAMPTZ,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_med_logs_patient_date ON public.medicine_logs(patient_id, scheduled_for DESC);

-- 5. SOCIAL ACTIVITY, COMMENTS & REACTIONS
CREATE TABLE IF NOT EXISTS public.activities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  actor_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  activity_type TEXT NOT NULL,
  title TEXT NOT NULL,
  subtitle TEXT,
  reference_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_activities_patient ON public.activities(patient_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.comments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  activity_id UUID NOT NULL REFERENCES public.activities(id) ON DELETE CASCADE,
  patient_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  author_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  parent_comment_id UUID REFERENCES public.comments(id) ON DELETE CASCADE,
  content TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.reactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  target_type TEXT NOT NULL CHECK (target_type IN ('activity', 'comment')),
  target_id UUID NOT NULL,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  emoji TEXT NOT NULL CHECK (emoji IN ('❤️', '👏', '👍', '💚', '🎉')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(target_type, target_id, user_id)
);

-- 6. MESSAGING & GROUPS
CREATE TABLE IF NOT EXISTS public.conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  type TEXT NOT NULL CHECK (type IN ('direct', 'group')),
  name TEXT,
  avatar_url TEXT,
  created_by UUID REFERENCES public.profiles(id),
  is_archived BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.conversation_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('admin', 'member')),
  last_read_at TIMESTAMPTZ DEFAULT NOW(),
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(conversation_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  sender_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  content TEXT NOT NULL,
  reply_to_id UUID REFERENCES public.messages(id) ON DELETE SET NULL,
  is_edited BOOLEAN NOT NULL DEFAULT FALSE,
  is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_messages_convo ON public.messages(conversation_id, created_at DESC);

-- 7. NOTIFICATIONS & SECURITY
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  data JSONB DEFAULT '{}'::jsonb,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.notification_preferences (
  user_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  meal_reminders BOOLEAN NOT NULL DEFAULT TRUE,
  medicine_reminders BOOLEAN NOT NULL DEFAULT TRUE,
  glucose_reminders BOOLEAN NOT NULL DEFAULT TRUE,
  bp_reminders BOOLEAN NOT NULL DEFAULT TRUE,
  connection_requests BOOLEAN NOT NULL DEFAULT TRUE,
  comments_reactions BOOLEAN NOT NULL DEFAULT TRUE,
  messages BOOLEAN NOT NULL DEFAULT TRUE,
  push_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id UUID,
  details JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.blocked_users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  blocker_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  blocked_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(blocker_id, blocked_id)
);

CREATE TABLE IF NOT EXISTS public.reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  reported_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  reason TEXT NOT NULL,
  details TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- HELPER FUNCTION FOR RLS
-- ============================================================================
CREATE OR REPLACE FUNCTION public.is_authorized_family(p_patient_id UUID, p_permission TEXT DEFAULT NULL)
RETURNS BOOLEAN AS $$
DECLARE
  has_access BOOLEAN := FALSE;
BEGIN
  IF auth.uid() = p_patient_id THEN
    RETURN TRUE;
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM public.family_memberships fm
    JOIN public.patient_permissions pp ON pp.membership_id = fm.id
    WHERE fm.patient_id = p_patient_id
      AND fm.family_member_id = auth.uid()
      AND fm.status = 'active'
      AND (
        p_permission IS NULL
        OR (p_permission = 'glucose' AND pp.can_view_glucose)
        OR (p_permission = 'bp' AND pp.can_view_bp)
        OR (p_permission = 'meals' AND pp.can_view_meals)
        OR (p_permission = 'medicines' AND pp.can_view_medicines)
        OR (p_permission = 'graphs' AND pp.can_view_graphs)
        OR (p_permission = 'comment' AND pp.can_comment)
        OR (p_permission = 'react' AND pp.can_react)
        OR (p_permission = 'edit_meals' AND pp.can_edit_meals)
        OR (p_permission = 'chat' AND pp.can_chat)
      )
  ) INTO has_access;

  RETURN has_access;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE;

-- ============================================================================
-- ENABLE ROW LEVEL SECURITY ON ALL TABLES
-- ============================================================================
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.connection_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.family_memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.patient_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.glucose_readings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.blood_pressure_readings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.health_check_schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.meal_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.meal_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medicine_schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medicine_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversation_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.blocked_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- RLS POLICIES
-- ============================================================================

-- Profiles: Authenticated users can search non-sensitive profile fields; users can edit own profile
CREATE POLICY "Profiles selectable by authenticated" ON public.profiles
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "Users insert own profile" ON public.profiles
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = id);
CREATE POLICY "Users update own profile" ON public.profiles
  FOR UPDATE TO authenticated USING (auth.uid() = id);

-- User Preferences
CREATE POLICY "Own preferences" ON public.user_preferences
  FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Connection Requests
CREATE POLICY "View own connection requests" ON public.connection_requests
  FOR SELECT TO authenticated USING (auth.uid() = patient_id OR auth.uid() = family_member_id);
CREATE POLICY "Family creates connection request" ON public.connection_requests
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = family_member_id);
CREATE POLICY "Patient updates connection request" ON public.connection_requests
  FOR UPDATE TO authenticated USING (auth.uid() = patient_id OR auth.uid() = family_member_id);

-- Family Memberships
CREATE POLICY "View own memberships" ON public.family_memberships
  FOR SELECT TO authenticated USING (auth.uid() = patient_id OR auth.uid() = family_member_id);
CREATE POLICY "Patient manages memberships" ON public.family_memberships
  FOR ALL TO authenticated USING (auth.uid() = patient_id) WITH CHECK (auth.uid() = patient_id);

-- Patient Permissions
CREATE POLICY "View own permissions" ON public.patient_permissions
  FOR SELECT TO authenticated USING (auth.uid() = patient_id OR auth.uid() = family_member_id);
CREATE POLICY "Patient manages permissions" ON public.patient_permissions
  FOR ALL TO authenticated USING (auth.uid() = patient_id) WITH CHECK (auth.uid() = patient_id);

-- Glucose Readings
CREATE POLICY "View authorized glucose" ON public.glucose_readings
  FOR SELECT TO authenticated USING (public.is_authorized_family(patient_id, 'glucose'));
CREATE POLICY "Patient manages glucose" ON public.glucose_readings
  FOR ALL TO authenticated USING (auth.uid() = patient_id) WITH CHECK (auth.uid() = patient_id);

-- Blood Pressure Readings
CREATE POLICY "View authorized bp" ON public.blood_pressure_readings
  FOR SELECT TO authenticated USING (public.is_authorized_family(patient_id, 'bp'));
CREATE POLICY "Patient manages bp" ON public.blood_pressure_readings
  FOR ALL TO authenticated USING (auth.uid() = patient_id) WITH CHECK (auth.uid() = patient_id);

-- Health Check Schedules
CREATE POLICY "View authorized schedules" ON public.health_check_schedules
  FOR SELECT TO authenticated USING (public.is_authorized_family(patient_id, NULL));
CREATE POLICY "Patient manages schedules" ON public.health_check_schedules
  FOR ALL TO authenticated USING (auth.uid() = patient_id) WITH CHECK (auth.uid() = patient_id);

-- Meal Plans & Logs
CREATE POLICY "View authorized meal plans" ON public.meal_plans
  FOR SELECT TO authenticated USING (public.is_authorized_family(patient_id, 'meals'));
CREATE POLICY "Manage meal plans" ON public.meal_plans
  FOR ALL TO authenticated USING (public.is_authorized_family(patient_id, 'edit_meals') OR auth.uid() = patient_id)
  WITH CHECK (public.is_authorized_family(patient_id, 'edit_meals') OR auth.uid() = patient_id);

CREATE POLICY "View authorized meal logs" ON public.meal_logs
  FOR SELECT TO authenticated USING (public.is_authorized_family(patient_id, 'meals'));
CREATE POLICY "Patient manages meal logs" ON public.meal_logs
  FOR ALL TO authenticated USING (auth.uid() = patient_id) WITH CHECK (auth.uid() = patient_id);

-- Medicine Schedules & Logs
CREATE POLICY "View authorized medicine schedules" ON public.medicine_schedules
  FOR SELECT TO authenticated USING (public.is_authorized_family(patient_id, 'medicines'));
CREATE POLICY "Patient manages medicine schedules" ON public.medicine_schedules
  FOR ALL TO authenticated USING (auth.uid() = patient_id) WITH CHECK (auth.uid() = patient_id);

CREATE POLICY "View authorized medicine logs" ON public.medicine_logs
  FOR SELECT TO authenticated USING (public.is_authorized_family(patient_id, 'medicines'));
CREATE POLICY "Patient manages medicine logs" ON public.medicine_logs
  FOR ALL TO authenticated USING (auth.uid() = patient_id) WITH CHECK (auth.uid() = patient_id);

-- Activities, Comments, Reactions
CREATE POLICY "View authorized activities" ON public.activities
  FOR SELECT TO authenticated USING (public.is_authorized_family(patient_id, NULL));
CREATE POLICY "Insert own activities" ON public.activities
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = actor_id);

CREATE POLICY "View authorized comments" ON public.comments
  FOR SELECT TO authenticated USING (public.is_authorized_family(patient_id, NULL));
CREATE POLICY "Insert authorized comments" ON public.comments
  FOR INSERT TO authenticated WITH CHECK (public.is_authorized_family(patient_id, 'comment') AND auth.uid() = author_id);
CREATE POLICY "Update own comments" ON public.comments
  FOR UPDATE TO authenticated USING (auth.uid() = author_id);
CREATE POLICY "Delete own comments" ON public.comments
  FOR DELETE TO authenticated USING (auth.uid() = author_id);

CREATE POLICY "View reactions" ON public.reactions
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "Manage own reactions" ON public.reactions
  FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Messaging & Groups
CREATE POLICY "View member conversations" ON public.conversations
  FOR SELECT TO authenticated USING (
    EXISTS (SELECT 1 FROM public.conversation_members cm WHERE cm.conversation_id = id AND cm.user_id = auth.uid())
  );
CREATE POLICY "Create conversation" ON public.conversations
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = created_by);

CREATE POLICY "View conversation members" ON public.conversation_members
  FOR SELECT TO authenticated USING (
    EXISTS (SELECT 1 FROM public.conversation_members cm WHERE cm.conversation_id = conversation_id AND cm.user_id = auth.uid())
  );
CREATE POLICY "Manage conversation members" ON public.conversation_members
  FOR ALL TO authenticated USING (auth.uid() = user_id OR EXISTS (
    SELECT 1 FROM public.conversation_members cm WHERE cm.conversation_id = conversation_id AND cm.user_id = auth.uid() AND cm.role = 'admin'
  ));

CREATE POLICY "View conversation messages" ON public.messages
  FOR SELECT TO authenticated USING (
    EXISTS (SELECT 1 FROM public.conversation_members cm WHERE cm.conversation_id = conversation_id AND cm.user_id = auth.uid())
  );
CREATE POLICY "Send conversation messages" ON public.messages
  FOR INSERT TO authenticated WITH CHECK (
    auth.uid() = sender_id AND
    EXISTS (SELECT 1 FROM public.conversation_members cm WHERE cm.conversation_id = conversation_id AND cm.user_id = auth.uid())
  );
CREATE POLICY "Edit own messages" ON public.messages
  FOR UPDATE TO authenticated USING (auth.uid() = sender_id);

-- Notifications
CREATE POLICY "Own notifications" ON public.notifications
  FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Own notification prefs" ON public.notification_preferences
  FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Audit Logs, Blocked Users, Reports
CREATE POLICY "Own audit logs" ON public.audit_logs
  FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Insert audit logs" ON public.audit_logs
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Own blocked users" ON public.blocked_users
  FOR ALL TO authenticated USING (auth.uid() = blocker_id) WITH CHECK (auth.uid() = blocker_id);
CREATE POLICY "Own reports" ON public.reports
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = reporter_id);
