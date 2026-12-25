import React, { useEffect, useState, useCallback } from 'react';
import { format } from 'date-fns';
import { Utensils, CheckCircle2, Clock, XCircle, History } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { enqueueMutation } from '../lib/offlineQueue';
import { logActivity } from '../lib/activityLogger';
import type { MealLog, MealSlotType, ScheduledMeal } from '../types/database';

const DEFAULT_MEAL_SLOTS: { slot: MealSlotType; label: string; time: string; sample: string }[] = [
  { slot: 'breakfast', label: 'Breakfast', time: '08:30', sample: 'Moong Dal Chilla + Mint Chutney' },
  { slot: 'mid_morning_fruit', label: 'Mid-morning fruit', time: '11:00', sample: '1 Measured Apple or Guava' },
  { slot: 'lunch', label: 'Lunch', time: '13:30', sample: '2 Roti + Dal + Karela/Torai Sabzi + Salad' },
  { slot: 'evening_snack', label: 'Evening snack', time: '16:30', sample: 'Roasted Chana + Green Tea' },
  { slot: 'optional_soup', label: 'Optional soup', time: '18:30', sample: 'Warm Vegetable Soup' },
  { slot: 'dinner', label: 'Dinner', time: '19:30', sample: '2 Roti + Sarson Saag / Methi + Tofu/Dal' },
];

export const MealsPage: React.FC = () => {
  const { user, activePatientId, isOnline } = useAuth();
  const todayStr = format(new Date(), 'yyyy-MM-dd');

  const [scheduledMeals, setScheduledMeals] = useState<ScheduledMeal[]>([]);
  const [mealLogs, setMealLogs] = useState<MealLog[]>([]);
  const [loading, setLoading] = useState(true);

  // "I Ate" Modal State
  const [activeSlot, setActiveSlot] = useState<{
    slot: MealSlotType;
    label: string;
    scheduledTime: string;
    scheduledMealName: string;
    scheduledMealId?: string;
  } | null>(null);
  const [actualMealInput, setActualMealInput] = useState('');
  const [mealNotes, setMealNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const loadMeals = useCallback(async () => {
    if (!activePatientId) return;
    setLoading(true);
    const [sRes, lRes] = await Promise.all([
      supabase
        .from('scheduled_meals')
        .select('*')
        .eq('patient_id', activePatientId)
        .eq('plan_date', todayStr)
        .order('scheduled_time', { ascending: true }),
      supabase
        .from('meal_logs')
        .select('*')
        .eq('patient_id', activePatientId)
        .order('log_date', { ascending: false })
        .order('scheduled_time', { ascending: true })
        .limit(30),
    ]);
    setScheduledMeals((sRes.data || []) as ScheduledMeal[]);
    setMealLogs((lRes.data || []) as MealLog[]);
    setLoading(false);
  }, [activePatientId, todayStr]);

  useEffect(() => {
    loadMeals();
  }, [loadMeals]);

  const todayLogs = mealLogs.filter((l) => l.log_date === todayStr);

  const openAteModal = (slotInfo: {
    slot: MealSlotType;
    label: string;
    scheduledTime: string;
    scheduledMealName: string;
    scheduledMealId?: string;
  }) => {
    setActiveSlot(slotInfo);
    setActualMealInput(slotInfo.scheduledMealName);
    setMealNotes('');
  };

  const confirmMeal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSlot || !activePatientId || !user) return;
    setSaving(true);

    const nowTime = format(new Date(), 'HH:mm');
    const isLate = nowTime > activeSlot.scheduledTime;
    const status = isLate ? 'eaten_late' : 'eaten_on_time';

    const payload = {
      patient_id: activePatientId,
      scheduled_meal_id: activeSlot.scheduledMealId || null,
      log_date: todayStr,
      slot_type: activeSlot.slot,
      scheduled_meal_name: activeSlot.scheduledMealName,
      actual_meal_name: actualMealInput.trim() || activeSlot.scheduledMealName,
      scheduled_time: activeSlot.scheduledTime,
      actual_time: nowTime,
      status,
      notes: mealNotes.trim() || null,
      recorded_by: user.id,
    };

    if (!isOnline) {
      enqueueMutation('meal_logs', payload);
    } else {
      await supabase.from('meal_logs').insert({ ...payload, client_uuid: crypto.randomUUID() });
      await logActivity({
        patientId: activePatientId,
        actorId: user.id,
        activityType: 'meal',
        title: `${activeSlot.label} ${isLate ? 'completed late' : 'completed on time'}`,
        details: `Ate: ${payload.actual_meal_name}`,
      });
    }

    setSaving(false);
    setActiveSlot(null);
    loadMeals();
  };

  const markSkipped = async (slotInfo: {
    slot: MealSlotType;
    label: string;
    scheduledTime: string;
    scheduledMealName: string;
    scheduledMealId?: string;
  }) => {
    if (!activePatientId || !user) return;
    const payload = {
      patient_id: activePatientId,
      scheduled_meal_id: slotInfo.scheduledMealId || null,
      log_date: todayStr,
      slot_type: slotInfo.slot,
      scheduled_meal_name: slotInfo.scheduledMealName,
      actual_meal_name: 'Skipped',
      scheduled_time: slotInfo.scheduledTime,
      actual_time: format(new Date(), 'HH:mm'),
      status: 'skipped',
      recorded_by: user.id,
    };

    if (!isOnline) {
      enqueueMutation('meal_logs', payload);
    } else {
      await supabase.from('meal_logs').insert({ ...payload, client_uuid: crypto.randomUUID() });
      await logActivity({
        patientId: activePatientId,
        actorId: user.id,
        activityType: 'meal',
        title: `${slotInfo.label} skipped`,
      });
    }
    loadMeals();
  };

  const todaySlots = DEFAULT_MEAL_SLOTS.map((def) => {
    const custom = scheduledMeals.find((s) => s.slot_type === def.slot);
    const log = todayLogs.find((l) => l.slot_type === def.slot);
    return {
      slot: def.slot,
      label: def.label,
      scheduledTime: custom ? custom.scheduled_time.slice(0, 5) : def.time,
      scheduledMealName: custom ? custom.meal_name : `${def.sample} (Sample)`,
      scheduledMealId: custom?.id,
      log,
    };
  });

  return (
    <div className="space-y-6">
      <div className="card-surface">
        <h1 className="text-xl font-bold text-ink flex items-center gap-2">
          <Utensils className="w-6 h-6 text-primary" />
          Today’s Meals ({todayStr})
        </h1>
        <p className="text-sm text-muted mt-1">
          Tap “I Ate” to confirm your meal. You can edit what you actually ate without changing the timetable.
        </p>
      </div>

      {loading ? (
        <p className="text-muted">Loading today’s meals...</p>
      ) : (
        <div className="space-y-3">
          {todaySlots.map((item) => (
            <div key={item.slot} className="card-surface space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wider text-primary">
                    {item.label} • {item.scheduledTime}
                  </div>
                  <div className="text-lg font-bold text-ink mt-0.5">
                    {item.scheduledMealName}
                  </div>
                </div>
                {item.log && (
                  <span
                    className={`px-3 py-1 rounded-full text-xs font-semibold ${
                      item.log.status === 'eaten_on_time'
                        ? 'bg-mint text-success'
                        : item.log.status === 'eaten_late'
                        ? 'bg-amber/15 text-amber'
                        : 'bg-red-50 text-alert'
                    }`}
                  >
                    {item.log.status === 'eaten_on_time'
                      ? 'Eaten on time'
                      : item.log.status === 'eaten_late'
                      ? 'Eaten late'
                      : 'Skipped'}
                  </span>
                )}
              </div>

              {item.log ? (
                <div className="text-sm text-muted bg-surface p-3 rounded-xl">
                  <strong>Actual meal:</strong> {item.log.actual_meal_name}
                  {item.log.actual_time ? ` at ${item.log.actual_time.slice(0, 5)}` : ''}
                </div>
              ) : (
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => openAteModal(item)}
                    className="btn-primary flex-1 min-w-[120px]"
                  >
                    <CheckCircle2 className="w-5 h-5" />
                    I Ate
                  </button>
                  <button
                    onClick={() => alert('Reminder snoozed for 15 minutes.')}
                    className="btn-secondary"
                  >
                    <Clock className="w-5 h-5" />
                    Remind Later
                  </button>
                  <button
                    onClick={() => markSkipped(item)}
                    className="btn-outline text-alert border-alert/30"
                  >
                    <XCircle className="w-5 h-5" />
                    I Skipped
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Meal History */}
      <div className="card-surface space-y-3">
        <h2 className="text-lg font-bold text-ink flex items-center gap-2">
          <History className="w-5 h-5 text-primary" />
          Recent Meal History
        </h2>
        {mealLogs.length === 0 ? (
          <p className="text-sm text-muted">No meal logs recorded yet.</p>
        ) : (
          <div className="space-y-2">
            {mealLogs.slice(0, 10).map((l) => (
              <div
                key={l.id}
                className="p-3 rounded-xl bg-surface border border-border flex flex-col sm:flex-row sm:items-center justify-between gap-1"
              >
                <div>
                  <div className="font-semibold text-ink">
                    {l.log_date} • {l.slot_type.replace(/_/g, ' ')}
                  </div>
                  <div className="text-sm text-muted">
                    Scheduled: {l.scheduled_meal_name} | Actual: {l.actual_meal_name}
                  </div>
                </div>
                <span className="text-xs font-semibold capitalize text-primary">
                  {l.status.replace(/_/g, ' ')}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* "What did you eat?" Confirmation Modal */}
      {activeSlot && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <form onSubmit={confirmMeal} className="bg-white rounded-2xl p-6 max-w-md w-full space-y-4 shadow-xl">
            <h3 className="text-xl font-bold text-ink">What did you eat?</h3>
            <div className="p-3 rounded-xl bg-surface text-sm text-muted">
              <strong>Scheduled meal:</strong> {activeSlot.scheduledMealName}
            </div>
            <div>
              <label className="block text-sm font-semibold text-ink mb-1">
                Actual meal (edit if you ate something different)
              </label>
              <input
                type="text"
                required
                value={actualMealInput}
                onChange={(e) => setActualMealInput(e.target.value)}
                className="input-field"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-ink mb-1">
                Optional notes
              </label>
              <input
                type="text"
                value={mealNotes}
                onChange={(e) => setMealNotes(e.target.value)}
                placeholder="e.g. Ate small portion"
                className="input-field"
              />
            </div>
            <div className="flex gap-3 pt-2">
              <button type="submit" disabled={saving} className="btn-primary flex-1">
                {saving ? 'Saving...' : 'Confirm Meal'}
              </button>
              <button
                type="button"
                onClick={() => setActiveSlot(null)}
                className="btn-outline"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
