export type UserRole = 'patient' | 'family';

export interface Profile {
  id: string;
  role: UserRole;
  full_name: string;
  phone: string | null;
  timezone: string;
  language: string;
  target_fasting_min: number;
  target_fasting_max: number;
  target_post_meal_min: number;
  target_post_meal_max: number;
  created_at: string;
  updated_at: string;
}

export interface FamilyConnection {
  id: string;
  patient_id: string;
  family_member_id: string | null;
  invite_code: string;
  relationship: string;
  status: 'pending' | 'accepted' | 'revoked';
  created_at: string;
  updated_at: string;
  patient?: Profile;
  family_member?: Profile;
}

export interface BloodSugarReading {
  id: string;
  patient_id: string;
  recorded_by: string;
  reading_type: 'fasting' | 'post_meal';
  value_mg_dl: number;
  reading_date: string;
  reading_time: string;
  meal_name: string | null;
  minutes_after_meal: number | null;
  notes: string | null;
  client_uuid: string | null;
  created_at: string;
  updated_at: string;
}

export interface SugarCheckSchedule {
  id: string;
  patient_id: string;
  check_type: 'fasting' | 'post_meal';
  next_check_date: string;
  reminder_time: string;
  frequency: 'daily' | 'every_2_days' | 'every_3_days' | 'weekly' | 'custom';
  custom_interval_days: number | null;
  enabled: boolean;
  last_completed_at: string | null;
  updated_by: string | null;
}

export type MealSlotType =
  | 'breakfast'
  | 'mid_morning_fruit'
  | 'lunch'
  | 'evening_snack'
  | 'optional_soup'
  | 'dinner';

export interface ScheduledMeal {
  id: string;
  meal_plan_id: string;
  patient_id: string;
  plan_date: string;
  slot_type: MealSlotType;
  scheduled_time: string;
  meal_name: string;
  notes: string | null;
  is_sample: boolean;
}

export interface MealLog {
  id: string;
  patient_id: string;
  scheduled_meal_id: string | null;
  log_date: string;
  slot_type: MealSlotType;
  scheduled_meal_name: string;
  actual_meal_name: string;
  scheduled_time: string;
  actual_time: string | null;
  status: 'pending' | 'eaten_on_time' | 'eaten_late' | 'skipped';
  notes: string | null;
  recorded_by: string | null;
  client_uuid: string | null;
  created_at: string;
}

export interface MedicineRecord {
  id: string;
  patient_id: string;
  name: string;
  dose: string;
  instructions: string;
  relation_to_meal: 'before' | 'with' | 'after' | 'independent';
  start_date: string;
  end_date: string | null;
  is_active: boolean;
}

export interface MedicineSchedule {
  id: string;
  medicine_id: string;
  patient_id: string;
  label: string;
  scheduled_time: string;
  enabled: boolean;
  medicine?: MedicineRecord;
}

export interface MedicineLog {
  id: string;
  patient_id: string;
  medicine_id: string;
  schedule_id: string | null;
  log_date: string;
  scheduled_time: string;
  status: 'pending' | 'taken' | 'not_taken' | 'missed';
  taken_at: string | null;
  reason: string | null;
  recorded_by: string | null;
  client_uuid: string | null;
  created_at: string;
  medicine?: MedicineRecord;
}

export interface FamilyComment {
  id: string;
  patient_id: string;
  author_id: string;
  activity_id: string | null;
  comment_text: string;
  likes_count: number;
  liked_by: string[];
  created_at: string;
  author?: Profile;
}

export interface ActivityLog {
  id: string;
  patient_id: string;
  actor_id: string | null;
  activity_type: string;
  title: string;
  details: string | null;
  occurred_at: string;
}

export interface UserPreferences {
  user_id: string;
  push_enabled: boolean;
  sound_enabled: boolean;
  quiet_hours_start: string | null;
  quiet_hours_end: string | null;
  notify_missed_meals: boolean;
  notify_missed_medicines: boolean;
  notify_sugar_readings: boolean;
}
