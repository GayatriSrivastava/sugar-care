import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { format, subDays } from 'date-fns';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from 'recharts';
import {
  Droplets,
  Plus,
  Trash2,
  Edit3,
  AlertTriangle,
  Calendar,
  TrendingUp,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { enqueueMutation } from '../lib/offlineQueue';
import { logActivity, logAudit } from '../lib/activityLogger';
import type { BloodSugarReading, SugarCheckSchedule } from '../types/database';

type FilterRange = 'today' | '7d' | '30d' | 'custom';

export const SugarTrackerPage: React.FC = () => {
  const { user, activePatientId, activePatientProfile, isOnline } = useAuth();
  const [readings, setReadings] = useState<BloodSugarReading[]>([]);
  const [schedules, setSchedules] = useState<SugarCheckSchedule[]>([]);
  const [loading, setLoading] = useState(true);

  // Entry Form State
  const [editingId, setEditingId] = useState<string | null>(null);
  const [readingType, setReadingType] = useState<'fasting' | 'post_meal'>('fasting');
  const [valueMgDl, setValueMgDl] = useState('');
  const [readingDate, setReadingDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [readingTime, setReadingTime] = useState(format(new Date(), 'HH:mm'));
  const [mealName, setMealName] = useState('');
  const [minutesAfterMeal, setMinutesAfterMeal] = useState('120');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Filter State
  const [range, setRange] = useState<FilterRange>('7d');
  const [customStart, setCustomStart] = useState(format(subDays(new Date(), 14), 'yyyy-MM-dd'));
  const [customEnd, setCustomEnd] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [selectedHistoryDate, setSelectedHistoryDate] = useState(format(new Date(), 'yyyy-MM-dd'));

  // Schedule Form State
  const [schedType, setSchedType] = useState<'fasting' | 'post_meal'>('fasting');
  const [schedDate, setSchedDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [schedTime, setSchedTime] = useState('07:30');
  const [schedFreq, setSchedFreq] = useState<SugarCheckSchedule['frequency']>('daily');
  const [schedEnabled, setSchedEnabled] = useState(true);

  const loadData = useCallback(async () => {
    if (!activePatientId) return;
    setLoading(true);
    const [rRes, sRes] = await Promise.all([
      supabase
        .from('blood_sugar_readings')
        .select('*')
        .eq('patient_id', activePatientId)
        .order('reading_date', { ascending: false })
        .order('reading_time', { ascending: false }),
      supabase
        .from('sugar_check_schedules')
        .select('*')
        .eq('patient_id', activePatientId),
    ]);
    setReadings((rRes.data || []) as BloodSugarReading[]);
    setSchedules((sRes.data || []) as SugarCheckSchedule[]);
    setLoading(false);
  }, [activePatientId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSaveReading = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePatientId || !user) return;
    const numVal = Number(valueMgDl);
    if (!numVal || numVal < 20 || numVal > 1000) {
      setFeedback('Please enter a valid blood sugar value between 20 and 1000 mg/dL.');
      return;
    }

    setSaving(true);
    setFeedback(null);

    const payload = {
      patient_id: activePatientId,
      recorded_by: user.id,
      reading_type: readingType,
      value_mg_dl: numVal,
      reading_date: readingDate,
      reading_time: readingTime,
      meal_name: readingType === 'post_meal' ? mealName.trim() || null : null,
      minutes_after_meal: readingType === 'post_meal' ? Number(minutesAfterMeal) || null : null,
      notes: notes.trim() || null,
    };

    try {
      if (!isOnline && !editingId) {
        enqueueMutation('blood_sugar_readings', payload);
        setFeedback('Saved offline. Will sync automatically when internet returns.');
      } else if (editingId) {
        const oldRow = readings.find((r) => r.id === editingId);
        const { error } = await supabase
          .from('blood_sugar_readings')
          .update({ ...payload, updated_at: new Date().toISOString() })
          .eq('id', editingId);
        if (error) throw error;
        await logAudit({
          patientId: activePatientId,
          actorId: user.id,
          tableName: 'blood_sugar_readings',
          recordId: editingId,
          action: 'update',
          oldData: oldRow,
          newData: payload,
        });
        setFeedback('Reading updated.');
      } else {
        const { data: inserted, error } = await supabase
          .from('blood_sugar_readings')
          .insert({ ...payload, client_uuid: crypto.randomUUID() })
          .select()
          .single();
        if (error) throw error;
        if (inserted) {
          await logActivity({
            patientId: activePatientId,
            actorId: user.id,
            activityType: 'blood_sugar',
            title: `${readingType === 'fasting' ? 'Fasting' : 'Post-meal'} sugar recorded: ${numVal} mg/dL`,
            details: notes.trim() || undefined,
          });
        }
        setFeedback('Blood sugar reading saved!');
      }

      setEditingId(null);
      setValueMgDl('');
      setNotes('');
      setMealName('');
      await loadData();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Failed to save reading');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (row: BloodSugarReading) => {
    if (!activePatientId || !user) return;
    if (!window.confirm(`Delete ${row.value_mg_dl} mg/dL reading from ${row.reading_date}?`)) return;
    const { error } = await supabase.from('blood_sugar_readings').delete().eq('id', row.id);
    if (!error) {
      await logAudit({
        patientId: activePatientId,
        actorId: user.id,
        tableName: 'blood_sugar_readings',
        recordId: row.id,
        action: 'delete',
        oldData: row,
      });
      loadData();
    }
  };

  const startEdit = (row: BloodSugarReading) => {
    setEditingId(row.id);
    setReadingType(row.reading_type);
    setValueMgDl(String(row.value_mg_dl));
    setReadingDate(row.reading_date);
    setReadingTime(row.reading_time.slice(0, 5));
    setMealName(row.meal_name || '');
    setMinutesAfterMeal(row.minutes_after_meal ? String(row.minutes_after_meal) : '120');
    setNotes(row.notes || '');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const saveSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePatientId || !user) return;
    const { error } = await supabase.from('sugar_check_schedules').upsert(
      {
        patient_id: activePatientId,
        check_type: schedType,
        next_check_date: schedDate,
        reminder_time: schedTime,
        frequency: schedFreq,
        enabled: schedEnabled,
        updated_by: user.id,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'patient_id,check_type' }
    );
    if (!error) {
      setFeedback('Sugar check schedule updated.');
      loadData();
    }
  };

  const filteredReadings = useMemo(() => {
    const today = format(new Date(), 'yyyy-MM-dd');
    let start = today;
    let end = today;
    if (range === '7d') start = format(subDays(new Date(), 6), 'yyyy-MM-dd');
    if (range === '30d') start = format(subDays(new Date(), 29), 'yyyy-MM-dd');
    if (range === 'custom') {
      start = customStart;
      end = customEnd;
    }
    return readings.filter((r) => r.reading_date >= start && r.reading_date <= end);
  }, [readings, range, customStart, customEnd]);

  const stats = useMemo(() => {
    if (filteredReadings.length === 0) return null;
    const vals = filteredReadings.map((r) => r.value_mg_dl);
    return {
      highest: Math.max(...vals),
      lowest: Math.min(...vals),
      average: Math.round(vals.reduce((a, b) => a + b, 0) / vals.length),
      count: vals.length,
    };
  }, [filteredReadings]);

  const chartData = useMemo(() => {
    const byDate: Record<string, { date: string; fasting?: number; post_meal?: number }> = {};
    [...filteredReadings].reverse().forEach((r) => {
      if (!byDate[r.reading_date]) byDate[r.reading_date] = { date: r.reading_date };
      if (r.reading_type === 'fasting') byDate[r.reading_date].fasting = r.value_mg_dl;
      else byDate[r.reading_date].post_meal = r.value_mg_dl;
    });
    return Object.values(byDate);
  }, [filteredReadings]);

  const targetMin =
    readingType === 'fasting'
      ? activePatientProfile?.target_fasting_min ?? 80
      : activePatientProfile?.target_post_meal_min ?? 90;
  const targetMax =
    readingType === 'fasting'
      ? activePatientProfile?.target_fasting_max ?? 130
      : activePatientProfile?.target_post_meal_max ?? 180;

  const isOutOfRange =
    valueMgDl !== '' && (Number(valueMgDl) < targetMin || Number(valueMgDl) > targetMax);

  const dateHistory = readings.filter((r) => r.reading_date === selectedHistoryDate);

  return (
    <div className="space-y-6">
      {/* Entry Form */}
      <form onSubmit={handleSaveReading} className="card-surface space-y-4">
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-bold text-ink flex items-center gap-2">
            <Droplets className="w-6 h-6 text-primary" />
            {editingId ? 'Edit Blood Sugar Reading' : 'Record Blood Sugar'}
          </h1>
          {editingId && (
            <button
              type="button"
              onClick={() => setEditingId(null)}
              className="text-sm text-muted underline"
            >
              Cancel Edit
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => setReadingType('fasting')}
            className={`p-3.5 rounded-xl border font-semibold text-base transition-colors ${
              readingType === 'fasting'
                ? 'bg-mint border-primary text-primary'
                : 'bg-white border-border text-ink'
            }`}
          >
            Fasting Sugar
          </button>
          <button
            type="button"
            onClick={() => setReadingType('post_meal')}
            className={`p-3.5 rounded-xl border font-semibold text-base transition-colors ${
              readingType === 'post_meal'
                ? 'bg-mint border-primary text-primary'
                : 'bg-white border-border text-ink'
            }`}
          >
            Post-Meal Sugar
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-sm font-semibold text-ink mb-1">
              Sugar Value (mg/dL)
            </label>
            <input
              type="number"
              required
              min={20}
              max={1000}
              value={valueMgDl}
              onChange={(e) => setValueMgDl(e.target.value)}
              placeholder="e.g. 112"
              className="input-field text-xl font-bold"
            />
          </div>
          <div>
            <label className="block text-sm font-semibold text-ink mb-1">Date</label>
            <input
              type="date"
              required
              value={readingDate}
              onChange={(e) => setReadingDate(e.target.value)}
              className="input-field"
            />
          </div>
          <div>
            <label className="block text-sm font-semibold text-ink mb-1">Time</label>
            <input
              type="time"
              required
              value={readingTime}
              onChange={(e) => setReadingTime(e.target.value)}
              className="input-field"
            />
          </div>
        </div>

        {readingType === 'post_meal' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-ink mb-1">
                Associated Meal
              </label>
              <input
                type="text"
                value={mealName}
                onChange={(e) => setMealName(e.target.value)}
                placeholder="e.g. Lunch"
                className="input-field"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-ink mb-1">
                Minutes After Meal
              </label>
              <input
                type="number"
                value={minutesAfterMeal}
                onChange={(e) => setMinutesAfterMeal(e.target.value)}
                placeholder="120"
                className="input-field"
              />
            </div>
          </div>
        )}

        <div>
          <label className="block text-sm font-semibold text-ink mb-1">Optional Notes</label>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Any notes (e.g., walked 20 mins)"
            className="input-field"
          />
        </div>

        {isOutOfRange && (
          <div className="p-3.5 rounded-xl bg-amber/15 border border-amber/40 text-ink text-sm flex items-start gap-2.5">
            <AlertTriangle className="w-5 h-5 text-amber shrink-0 mt-0.5" />
            <span>
              This reading is outside your saved target range ({targetMin}–{targetMax} mg/dL). Please follow your healthcare professional’s instructions.
            </span>
          </div>
        )}

        {feedback && (
          <div className="p-3 rounded-xl bg-mint text-primary text-sm font-semibold">
            {feedback}
          </div>
        )}

        <button type="submit" disabled={saving} className="btn-primary w-full text-lg">
          <Plus className="w-5 h-5" />
          {saving ? 'Saving...' : editingId ? 'Update Reading' : 'Save Blood Sugar'}
        </button>
      </form>

      {/* Graphs & Stats */}
      <div className="card-surface space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-lg font-bold text-ink flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-primary" />
            Blood Sugar Trends
          </h2>
          <div className="flex flex-wrap gap-2">
            {(['today', '7d', '30d', 'custom'] as FilterRange[]).map((r) => (
              <button
                key={r}
                onClick={() => setRange(r)}
                className={`px-3 py-1.5 rounded-lg text-sm font-semibold ${
                  range === r ? 'bg-primary text-white' : 'bg-surface text-ink'
                }`}
              >
                {r === 'today' ? 'Today' : r === '7d' ? 'Last 7 Days' : r === '30d' ? 'Last 30 Days' : 'Custom'}
              </button>
            ))}
          </div>
        </div>

        {range === 'custom' && (
          <div className="grid grid-cols-2 gap-3">
            <input
              type="date"
              value={customStart}
              onChange={(e) => setCustomStart(e.target.value)}
              className="input-field"
            />
            <input
              type="date"
              value={customEnd}
              onChange={(e) => setCustomEnd(e.target.value)}
              className="input-field"
            />
          </div>
        )}

        {stats ? (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3 rounded-xl bg-surface text-center">
              <div className="text-xs text-muted">Highest</div>
              <div className="text-lg font-bold text-ink">{stats.highest} mg/dL</div>
            </div>
            <div className="p-3 rounded-xl bg-surface text-center">
              <div className="text-xs text-muted">Lowest</div>
              <div className="text-lg font-bold text-ink">{stats.lowest} mg/dL</div>
            </div>
            <div className="p-3 rounded-xl bg-surface text-center">
              <div className="text-xs text-muted">Average</div>
              <div className="text-lg font-bold text-primary">{stats.average} mg/dL</div>
            </div>
            <div className="p-3 rounded-xl bg-surface text-center">
              <div className="text-xs text-muted">Readings</div>
              <div className="text-lg font-bold text-ink">{stats.count}</div>
            </div>
          </div>
        ) : (
          <p className="text-sm text-muted">No readings in this period yet.</p>
        )}

        {chartData.length > 0 && (
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E3EAE7" />
                <XAxis dataKey="date" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Legend />
                <Line
                  type="monotone"
                  dataKey="fasting"
                  name="Fasting"
                  stroke="#176B62"
                  strokeWidth={2.5}
                  dot={{ r: 4 }}
                />
                <Line
                  type="monotone"
                  dataKey="post_meal"
                  name="Post-Meal"
                  stroke="#E8A23A"
                  strokeWidth={2.5}
                  dot={{ r: 4 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Date-Based History */}
      <div className="card-surface space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-lg font-bold text-ink flex items-center gap-2">
            <Calendar className="w-5 h-5 text-primary" />
            Date-Wise History
          </h2>
          <input
            type="date"
            value={selectedHistoryDate}
            onChange={(e) => setSelectedHistoryDate(e.target.value)}
            className="input-field sm:w-auto"
          />
        </div>

        {loading ? (
          <p className="text-sm text-muted">Loading...</p>
        ) : dateHistory.length === 0 ? (
          <p className="text-sm text-muted">No readings recorded on {selectedHistoryDate}.</p>
        ) : (
          <div className="space-y-2.5">
            {dateHistory.map((r) => (
              <div
                key={r.id}
                className="flex items-center justify-between p-3.5 rounded-xl bg-surface border border-border"
              >
                <div>
                  <div className="font-bold text-ink text-lg">
                    {r.value_mg_dl} mg/dL{' '}
                    <span className="text-sm font-medium text-primary capitalize">
                      ({r.reading_type.replace('_', '-')})
                    </span>
                  </div>
                  <div className="text-xs text-muted">
                    {r.reading_time.slice(0, 5)}
                    {r.meal_name ? ` • ${r.meal_name}` : ''}
                    {r.notes ? ` • ${r.notes}` : ''}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => startEdit(r)}
                    className="p-2 rounded-lg hover:bg-white text-primary"
                    aria-label="Edit reading"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => handleDelete(r)}
                    className="p-2 rounded-lg hover:bg-white text-alert"
                    aria-label="Delete reading"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Configurable Next Sugar Check Calendar */}
      <form onSubmit={saveSchedule} className="card-surface space-y-4">
        <h2 className="text-lg font-bold text-ink">Next Sugar Check Schedule</h2>
        <p className="text-xs text-muted">
          Configure this schedule according to your treating doctor’s instructions.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <select
            value={schedType}
            onChange={(e) => setSchedType(e.target.value as 'fasting' | 'post_meal')}
            className="input-field"
          >
            <option value="fasting">Fasting Check</option>
            <option value="post_meal">Post-Meal Check</option>
          </select>
          <select
            value={schedFreq}
            onChange={(e) => setSchedFreq(e.target.value as SugarCheckSchedule['frequency'])}
            className="input-field"
          >
            <option value="daily">Daily</option>
            <option value="every_2_days">Every 2 days</option>
            <option value="every_3_days">Every 3 days</option>
            <option value="weekly">Weekly</option>
            <option value="custom">Custom</option>
          </select>
          <input
            type="date"
            value={schedDate}
            onChange={(e) => setSchedDate(e.target.value)}
            className="input-field"
          />
          <input
            type="time"
            value={schedTime}
            onChange={(e) => setSchedTime(e.target.value)}
            className="input-field"
          />
        </div>
        <label className="flex items-center gap-2 text-sm font-medium text-ink">
          <input
            type="checkbox"
            checked={schedEnabled}
            onChange={(e) => setSchedEnabled(e.target.checked)}
            className="w-4 h-4 accent-primary"
          />
          Reminder enabled
        </label>
        <button type="submit" className="btn-secondary w-full">
          Save Check Schedule
        </button>
      </form>
    </div>
  );
};
