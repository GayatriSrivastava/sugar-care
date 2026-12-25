import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { format } from 'date-fns';
import {
  Droplets,
  Utensils,
  Pill,
  MessageCircleHeart,
  PlusCircle,
  CalendarCheck,
  UserPlus,
  ArrowRight,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import type {
  BloodSugarReading,
  MealLog,
  MedicineLog,
  FamilyComment,
  SugarCheckSchedule,
} from '../types/database';

export const HomePage: React.FC = () => {
  const { profile, activePatientId, activePatientProfile } = useAuth();
  const todayStr = format(new Date(), 'yyyy-MM-dd');

  const [readings, setReadings] = useState<BloodSugarReading[]>([]);
  const [mealLogs, setMealLogs] = useState<MealLog[]>([]);
  const [medicineLogs, setMedicineLogs] = useState<MedicineLog[]>([]);
  const [comments, setComments] = useState<FamilyComment[]>([]);
  const [schedules, setSchedules] = useState<SugarCheckSchedule[]>([]);
  const [loading, setLoading] = useState(true);

  const loadDashboard = useCallback(async () => {
    if (!activePatientId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const [rRes, mRes, medRes, cRes, sRes] = await Promise.all([
      supabase
        .from('blood_sugar_readings')
        .select('*')
        .eq('patient_id', activePatientId)
        .eq('reading_date', todayStr)
        .order('reading_time', { ascending: false }),
      supabase
        .from('meal_logs')
        .select('*')
        .eq('patient_id', activePatientId)
        .eq('log_date', todayStr),
      supabase
        .from('medicine_logs')
        .select('*, medicine:medicine_records(name, dose)')
        .eq('patient_id', activePatientId)
        .eq('log_date', todayStr),
      supabase
        .from('family_comments')
        .select('*, author:profiles!family_comments_author_id_fkey(full_name)')
        .eq('patient_id', activePatientId)
        .order('created_at', { ascending: false })
        .limit(3),
      supabase
        .from('sugar_check_schedules')
        .select('*')
        .eq('patient_id', activePatientId)
        .eq('enabled', true),
    ]);

    setReadings((rRes.data || []) as BloodSugarReading[]);
    setMealLogs((mRes.data || []) as MealLog[]);
    setMedicineLogs((medRes.data || []) as MedicineLog[]);
    setComments((cRes.data || []) as FamilyComment[]);
    setSchedules((sRes.data || []) as SugarCheckSchedule[]);
    setLoading(false);
  }, [activePatientId, todayStr]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  if (!activePatientId) {
    return (
      <div className="card-surface text-center py-10 space-y-4">
        <UserPlus className="w-12 h-12 text-primary mx-auto" />
        <h2 className="text-xl font-bold text-ink">Connect to Your Father’s Account</h2>
        <p className="text-muted max-w-md mx-auto">
          You are signed in as a family member. Enter the secure invite code from your father to view his daily routine.
        </p>
        <Link to="/family-connect" className="btn-primary inline-flex">
          Enter Invite Code
        </Link>
      </div>
    );
  }

  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good Morning' : hour < 17 ? 'Good Afternoon' : 'Good Evening';

  const fastingReading = readings.find((r) => r.reading_type === 'fasting');
  const postMealReading = readings.find((r) => r.reading_type === 'post_meal');

  const mealsCompleted = mealLogs.filter(
    (m) => m.status === 'eaten_on_time' || m.status === 'eaten_late'
  ).length;
  const mealsTotal = mealLogs.length;

  const medsTaken = medicineLogs.filter((m) => m.status === 'taken').length;
  const medsTotal = medicineLogs.length;

  const sugarCount = (fastingReading ? 1 : 0) + (postMealReading ? 1 : 0);

  return (
    <div className="space-y-5">
      {/* Greeting & Prominent Action */}
      <div className="card-surface">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-primary">
              {format(new Date(), 'EEEE, d MMMM yyyy')}
            </p>
            <h1 className="text-2xl md:text-3xl font-bold text-ink mt-1 break-words">
              {greeting}, {activePatientProfile?.full_name || profile?.full_name || 'Friend'}!
            </h1>
            <p className="text-base text-muted mt-1">
              {profile?.role === 'family'
                ? `Viewing ${activePatientProfile?.full_name || 'Patient'}’s health overview`
                : 'Here is your health overview for today.'}
            </p>
          </div>
          <Link to="/sugar" className="btn-primary text-lg px-6 py-4 shrink-0">
            <PlusCircle className="w-6 h-6" />
            Record Blood Sugar
          </Link>
        </div>
      </div>

      {/* Daily Progress Indicators (Calculated from real records) */}
      <div className="grid grid-cols-3 gap-3">
        <div className="card-surface p-4 text-center">
          <Utensils className="w-6 h-6 text-primary mx-auto mb-1.5" />
          <div className="text-xl font-bold text-ink">
            {mealsTotal > 0 ? `${mealsCompleted}/${mealsTotal}` : `${mealsCompleted}`}
          </div>
          <div className="text-xs md:text-sm text-muted">Meals Done</div>
        </div>
        <div className="card-surface p-4 text-center">
          <Pill className="w-6 h-6 text-primary mx-auto mb-1.5" />
          <div className="text-xl font-bold text-ink">
            {medsTotal > 0 ? `${medsTaken}/${medsTotal}` : `${medsTaken}`}
          </div>
          <div className="text-xs md:text-sm text-muted">Medicines</div>
        </div>
        <div className="card-surface p-4 text-center">
          <Droplets className="w-6 h-6 text-primary mx-auto mb-1.5" />
          <div className="text-xl font-bold text-ink">{sugarCount}/2</div>
          <div className="text-xs md:text-sm text-muted">Sugar Checks</div>
        </div>
      </div>

      {/* Today's Sugar Status */}
      <div className="card-surface space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-ink flex items-center gap-2">
            <Droplets className="w-5 h-5 text-primary" />
            Today’s Blood Sugar
          </h2>
          <Link to="/sugar" className="text-sm font-semibold text-primary flex items-center gap-1">
            View All <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
        {loading ? (
          <p className="text-muted text-sm">Loading today’s readings...</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-4 rounded-xl bg-surface border border-border">
              <div className="text-sm text-muted font-medium">Fasting Sugar</div>
              <div className="text-2xl font-bold text-ink mt-1">
                {fastingReading ? `${fastingReading.value_mg_dl} mg/dL` : 'Not recorded'}
              </div>
              {fastingReading && (
                <div className="text-xs text-muted mt-1">
                  Recorded at {fastingReading.reading_time.slice(0, 5)}
                </div>
              )}
            </div>
            <div className="p-4 rounded-xl bg-surface border border-border">
              <div className="text-sm text-muted font-medium">Post-Meal Sugar</div>
              <div className="text-2xl font-bold text-ink mt-1">
                {postMealReading ? `${postMealReading.value_mg_dl} mg/dL` : 'Not recorded'}
              </div>
              {postMealReading && (
                <div className="text-xs text-muted mt-1">
                  {postMealReading.meal_name ? `${postMealReading.meal_name} • ` : ''}
                  {postMealReading.reading_time.slice(0, 5)}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Upcoming Sugar Checks */}
      {schedules.length > 0 && (
        <div className="card-surface space-y-2">
          <h2 className="text-lg font-bold text-ink flex items-center gap-2">
            <CalendarCheck className="w-5 h-5 text-primary" />
            Upcoming Sugar Check Schedule
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {schedules.map((s) => (
              <div key={s.id} className="p-3 rounded-xl bg-mint/50 border border-primary/15">
                <div className="font-semibold text-ink capitalize">
                  {s.check_type.replace('_', '-')} Check
                </div>
                <div className="text-sm text-muted">
                  Next: {s.next_check_date} at {s.reminder_time.slice(0, 5)}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Quick Actions */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Link to="/meals" className="card-surface flex items-center justify-between hover:border-primary/40 transition-colors">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-mint text-primary flex items-center justify-center">
              <Utensils className="w-6 h-6" />
            </div>
            <div>
              <div className="font-bold text-ink text-base">Today’s Meals</div>
              <div className="text-sm text-muted">Mark eaten, late, or skipped</div>
            </div>
          </div>
          <ArrowRight className="w-5 h-5 text-muted" />
        </Link>

        <Link to="/medicines" className="card-surface flex items-center justify-between hover:border-primary/40 transition-colors">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-mint text-primary flex items-center justify-center">
              <Pill className="w-6 h-6" />
            </div>
            <div>
              <div className="font-bold text-ink text-base">Medicines</div>
              <div className="text-sm text-muted">Mark taken or view schedule</div>
            </div>
          </div>
          <ArrowRight className="w-5 h-5 text-muted" />
        </Link>
      </div>

      {/* Family Messages */}
      <div className="card-surface space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-ink flex items-center gap-2">
            <MessageCircleHeart className="w-5 h-5 text-primary" />
            Family Messages
          </h2>
          <Link to="/family" className="text-sm font-semibold text-primary">
            Open Family
          </Link>
        </div>
        {comments.length === 0 ? (
          <p className="text-sm text-muted">
            No family messages yet. Family members can send encouragement from the Family tab.
          </p>
        ) : (
          <div className="space-y-2.5">
            {comments.map((c) => (
              <div key={c.id} className="p-3.5 rounded-xl bg-mint/40 border border-primary/10">
                <p className="text-base text-ink">{c.comment_text}</p>
                <p className="text-xs text-muted mt-1">
                  — {c.author?.full_name || 'Family'} • {format(new Date(c.created_at), 'd MMM, h:mm a')}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
