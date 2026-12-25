export type UserRole = 'patient' | 'family';

export interface Profile {
  id: string;
  email: string | null;
  username: string;
  sugarcare_id: string;
  display_name: string;
  avatar_url: string | null;
  role: UserRole;
  created_at: string;
  updated_at: string;
}

export interface UserPreferences {
  user_id: string;
  glucose_unit: 'mg/dL' | 'mmol/L';
  target_glucose_fasting_min: number;
  target_glucose_fasting_max: number;
  target_glucose_post_meal_max: number;
  target_bp_systolic_max: number;
  target_bp_diastolic_max: number;
  timezone: string;
}

export type GlucoseReadingType = 'fasting' | 'post_meal' | 'random' | 'bedtime';

export interface GlucoseReading {
  id: string;
  patient_id: string;
  value_mg_dl: number;
  reading_type: GlucoseReadingType;
  meal_reference: string | null;
  notes: string | null;
  measured_at: string;
  created_at: string;
  is_retrospective: boolean;
}

export interface BloodPressureReading {
  id: string;
  patient_id: string;
  systolic: number;
  diastolic: number;
  pulse: number | null;
  arm: 'left' | 'right' | null;
  body_position: 'sitting' | 'standing' | 'lying' | null;
  notes: string | null;
  measured_at: string;
  created_at: string;
  is_retrospective: boolean;
}

export interface HealthCheckSchedule {
  id: string;
  patient_id: string;
  category: 'glucose' | 'bp';
  frequency: 'daily' | 'weekdays' | 'custom_interval';
  weekdays: number[];
  times_of_day: string[];
  interval_hours: number | null;
  is_paused: boolean;
  reminder_enabled: boolean;
}

export type MealCategory = 'breakfast' | 'mid_morning' | 'lunch' | 'evening_snack' | 'dinner';
export type MealStatus = 'eaten' | 'skipped' | 'late' | 'pending';

export interface MealPlan {
  id: string;
  patient_id: string;
  category: MealCategory;
  planned_meal: string;
  scheduled_time: string;
  reminder_enabled: boolean;
  is_active: boolean;
}

export interface MealLog {
  id: string;
  patient_id: string;
  meal_plan_id: string | null;
  category: MealCategory;
  planned_meal: string;
  actual_meal: string;
  scheduled_for: string;
  completed_at: string | null;
  status: MealStatus;
  notes: string | null;
  created_at: string;
}

export interface MedicineSchedule {
  id: string;
  patient_id: string;
  name: string;
  dosage: string;
  instructions: string | null;
  scheduled_time: string;
  timing_relation: string;
  reminder_enabled: boolean;
  is_active: boolean;
}

export interface MedicineLog {
  id: string;
  patient_id: string;
  medicine_schedule_id: string | null;
  medicine_name: string;
  dosage: string;
  scheduled_for: string;
  status: 'taken' | 'missed' | 'pending';
  taken_at: string | null;
  notes: string | null;
}

export interface PatientPermissions {
  id: string;
  membership_id: string;
  patient_id: string;
  family_member_id: string;
  can_view_glucose: boolean;
  can_view_bp: boolean;
  can_view_meals: boolean;
  can_view_medicines: boolean;
  can_view_graphs: boolean;
  can_comment: boolean;
  can_react: boolean;
  can_edit_meals: boolean;
  can_manage_reminders: boolean;
  can_chat: boolean;
}

export interface FamilyMembership {
  id: string;
  patient_id: string;
  family_member_id: string;
  relationship: string;
  status: 'active' | 'revoked';
  created_at: string;
  patient?: Profile;
  family_member?: Profile;
  permissions?: PatientPermissions;
}

export interface ConnectionRequest {
  id: string;
  patient_id: string;
  family_member_id: string;
  status: 'pending' | 'accepted' | 'rejected' | 'expired';
  message: string | null;
  created_at: string;
  family_member?: Profile;
  patient?: Profile;
}

export type ReactionEmoji = '❤️' | '👏' | '👍' | '💚' | '🎉';

export interface ActivityItem {
  id: string;
  patient_id: string;
  actor_id: string;
  activity_type: string;
  title: string;
  subtitle: string | null;
  reference_id: string | null;
  created_at: string;
  actor?: Profile;
}

export interface CommentItem {
  id: string;
  activity_id: string;
  patient_id: string;
  author_id: string;
  parent_comment_id: string | null;
  content: string;
  created_at: string;
  author?: Profile;
}

export interface Conversation {
  id: string;
  type: 'direct' | 'group';
  name: string | null;
  avatar_url: string | null;
  created_by: string | null;
  is_archived: boolean;
  created_at: string;
}

export interface MessageItem {
  id: string;
  conversation_id: string;
  sender_id: string;
  content: string;
  reply_to_id: string | null;
  is_edited: boolean;
  is_deleted: boolean;
  created_at: string;
  sender?: Profile;
}

export interface AppNotification {
  id: string;
  user_id: string;
  type: string;
  title: string;
  body: string;
  data: Record<string, unknown>;
  is_read: boolean;
  created_at: string;
}
