import React, { useEffect, useState, useCallback } from 'react';
import { format, addDays, subDays, parseISO } from 'date-fns';
import { CalendarDays, ChevronLeft, ChevronRight, Plus, Trash2, Copy } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import type { MealSlotType, ScheduledMeal } from '../types/database';

const SLOT_LABELS: Record<MealSlotType, string> = {
  breakfast: 'Breakfast (8:30 AM)',
  mid_morning_fruit: 'Mid-morning fruit (11:00 AM)',
  lunch: 'Lunch (1:30 PM)',
  evening_snack: 'Evening snack (4:30 PM)',
  optional_soup: 'Optional soup (6:30 PM)',
  dinner: 'Dinner (7:30 PM)',
};

export const MealTimetablePage: React.FC = () => {
  const { user, activePatientId } = useAuth();
  const [selectedDate, setSelectedDate] = useState('2026-12-20');
  const [meals, setMeals] = useState<ScheduledMeal[]>([]);
  const [loading, setLoading] = useState(true);
  const [slotType, setSlotType] = useState<MealSlotType>('breakfast');
  const [scheduledTime, setScheduledTime] = useState('08:30');
  const [mealName, setMealName] = useState('');
  const [copyToDate, setCopyToDate] = useState('2026-12-21');
  const [msg, setMsg] = useState<string | null>(null);

  const loadMeals = useCallback(async () => {
    if (!activePatientId) return;
    setLoading(true);
    const { data } = await supabase
      .from('scheduled_meals')
      .select('*')
      .eq('patient_id', activePatientId)
      .eq('plan_date', selectedDate)
      .order('scheduled_time', { ascending: true });
    setMeals((data || []) as ScheduledMeal[]);
    setLoading(false);
  }, [activePatientId, selectedDate]);

  useEffect(() => {
    loadMeals();
  }, [loadMeals]);

  const ensureMealPlan = async (): Promise<string | null> => {
    if (!activePatientId || !user) return null;
    const { data: existing } = await supabase
      .from('meal_plans')
      .select('id')
      .eq('patient_id', activePatientId)
      .eq('is_active', true)
      .limit(1)
      .single();
    if (existing) return existing.id;

    const { data: created } = await supabase
      .from('meal_plans')
      .insert({
        patient_id: activePatientId,
        title: 'SugarCare Meal Timetable (20 Dec 2026 – 20 Jan 2027)',
        start_date: '2026-12-20',
        end_date: '2027-01-20',
        created_by: user.id,
      })
      .select('id')
      .single();
    return created?.id || null;
  };

  const handleAddMeal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePatientId || !mealName.trim()) return;
    const planId = await ensureMealPlan();
    if (!planId) return;

    await supabase.from('scheduled_meals').insert({
      meal_plan_id: planId,
      patient_id: activePatientId,
      plan_date: selectedDate,
      slot_type: slotType,
      scheduled_time: scheduledTime,
      meal_name: mealName.trim(),
      is_sample: false,
    });
    setMealName('');
    setMsg('Meal added to timetable.');
    loadMeals();
  };

  const handleDelete = async (id: string) => {
    await supabase.from('scheduled_meals').delete().eq('id', id);
    loadMeals();
  };

  const handleCopyDay = async () => {
    if (!activePatientId || meals.length === 0) return;
    const planId = await ensureMealPlan();
    if (!planId) return;
    const copies = meals.map((m) => ({
      meal_plan_id: planId,
      patient_id: activePatientId,
      plan_date: copyToDate,
      slot_type: m.slot_type,
      scheduled_time: m.scheduled_time,
      meal_name: m.meal_name,
      is_sample: m.is_sample,
    }));
    await supabase.from('scheduled_meals').insert(copies);
    setMsg(`Copied ${copies.length} meals to ${copyToDate}.`);
  };

  return (
    <div className="space-y-6">
      <div className="card-surface space-y-3">
        <h1 className="text-xl font-bold text-ink flex items-center gap-2">
          <CalendarDays className="w-6 h-6 text-primary" />
          Date-Wise Meal Timetable
        </h1>
        <p className="text-sm text-muted">
          Plan period: 20 December 2026 – 20 January 2027. Vegetarian, no animal fat, UP-style winter foods, with protein in every main meal.
        </p>

        <div className="flex items-center justify-between gap-2 pt-2">
          <button
            onClick={() => setSelectedDate(format(subDays(parseISO(selectedDate), 1), 'yyyy-MM-dd'))}
            className="btn-outline px-3 py-2"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="input-field max-w-[200px] text-center font-semibold"
          />
          <button
            onClick={() => setSelectedDate(format(addDays(parseISO(selectedDate), 1), 'yyyy-MM-dd'))}
            className="btn-outline px-3 py-2"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
      </div>

      {msg && (
        <div className="p-3 rounded-xl bg-mint text-primary text-sm font-semibold">{msg}</div>
      )}

      {/* Meals for Selected Date */}
      <div className="card-surface space-y-3">
        <h2 className="text-lg font-bold text-ink">
          {format(parseISO(selectedDate), 'EEEE, d MMMM yyyy')}
        </h2>
        {loading ? (
          <p className="text-sm text-muted">Loading...</p>
        ) : meals.length === 0 ? (
          <p className="text-sm text-muted">
            No custom meals saved for this date yet. Add meals below or copy from another day.
          </p>
        ) : (
          <div className="space-y-2.5">
            {meals.map((m) => (
              <div
                key={m.id}
                className="p-3.5 rounded-xl bg-surface border border-border flex items-center justify-between"
              >
                <div>
                  <div className="text-xs font-semibold text-primary uppercase">
                    {m.slot_type.replace(/_/g, ' ')} • {m.scheduled_time.slice(0, 5)}
                  </div>
                  <div className="font-bold text-ink">{m.meal_name}</div>
                </div>
                <button
                  onClick={() => handleDelete(m.id)}
                  className="p-2 text-alert hover:bg-white rounded-lg"
                  aria-label="Delete meal"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}

        {meals.length > 0 && (
          <div className="pt-3 border-t border-border flex flex-wrap items-center gap-2">
            <input
              type="date"
              value={copyToDate}
              onChange={(e) => setCopyToDate(e.target.value)}
              className="input-field w-auto"
            />
            <button onClick={handleCopyDay} className="btn-secondary">
              <Copy className="w-4 h-4" />
              Copy Day Plan
            </button>
          </div>
        )}
      </div>

      {/* Add Meal Form */}
      <form onSubmit={handleAddMeal} className="card-surface space-y-4">
        <h3 className="text-lg font-bold text-ink">Add Meal to {selectedDate}</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <select
            value={slotType}
            onChange={(e) => setSlotType(e.target.value as MealSlotType)}
            className="input-field"
          >
            {Object.entries(SLOT_LABELS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
          <input
            type="time"
            value={scheduledTime}
            onChange={(e) => setScheduledTime(e.target.value)}
            className="input-field"
          />
        </div>
        <input
          type="text"
          required
          value={mealName}
          onChange={(e) => setMealName(e.target.value)}
          placeholder="e.g. 2 Bajra Roti + Dal + Karela Sabzi + Salad"
          className="input-field"
        />
        <button type="submit" className="btn-primary w-full">
          <Plus className="w-5 h-5" />
          Add to Timetable
        </button>
      </form>
    </div>
  );
};
