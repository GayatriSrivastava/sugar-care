import React, { useEffect, useState, useCallback } from 'react';
import { format } from 'date-fns';
import { Pill, CheckCircle2, Clock, XCircle, Plus, History } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { enqueueMutation } from '../lib/offlineQueue';
import { logActivity } from '../lib/activityLogger';
import type { MedicineRecord, MedicineSchedule, MedicineLog } from '../types/database';

export const MedicinesPage: React.FC = () => {
  const { user, activePatientId, isOnline } = useAuth();
  const todayStr = format(new Date(), 'yyyy-MM-dd');

  const [medicines, setMedicines] = useState<MedicineRecord[]>([]);
  const [schedules, setSchedules] = useState<MedicineSchedule[]>([]);
  const [logs, setLogs] = useState<MedicineLog[]>([]);
  const [loading, setLoading] = useState(true);

  // Add Medicine Form
  const [name, setName] = useState('');
  const [dose, setDose] = useState('');
  const [instructions, setInstructions] = useState('');
  const [relation, setRelation] = useState<MedicineRecord['relation_to_meal']>('before');
  const [schedLabel, setSchedLabel] = useState('Before Breakfast');
  const [schedTime, setSchedTime] = useState('08:00');
  const [notTakenSchedule, setNotTakenSchedule] = useState<MedicineSchedule | null>(null);
  const [notTakenReason, setNotTakenReason] = useState('');

  const loadMedicines = useCallback(async () => {
    if (!activePatientId) return;
    setLoading(true);
    const [mRes, sRes, lRes] = await Promise.all([
      supabase
        .from('medicine_records')
        .select('*')
        .eq('patient_id', activePatientId)
        .eq('is_active', true),
      supabase
        .from('medicine_schedules')
        .select('*, medicine:medicine_records(*)')
        .eq('patient_id', activePatientId)
        .eq('enabled', true)
        .order('scheduled_time', { ascending: true }),
      supabase
        .from('medicine_logs')
        .select('*, medicine:medicine_records(name, dose)')
        .eq('patient_id', activePatientId)
        .order('log_date', { ascending: false })
        .limit(20),
    ]);
    setMedicines((mRes.data || []) as MedicineRecord[]);
    setSchedules((sRes.data || []) as MedicineSchedule[]);
    setLogs((lRes.data || []) as MedicineLog[]);
    setLoading(false);
  }, [activePatientId]);

  useEffect(() => {
    loadMedicines();
  }, [loadMedicines]);

  const handleAddMedicine = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePatientId || !user || !name.trim()) return;

    const { data: med, error } = await supabase
      .from('medicine_records')
      .insert({
        patient_id: activePatientId,
        name: name.trim(),
        dose: dose.trim(),
        instructions: instructions.trim(),
        relation_to_meal: relation,
        created_by: user.id,
      })
      .select()
      .single();

    if (!error && med) {
      await supabase.from('medicine_schedules').insert({
        medicine_id: med.id,
        patient_id: activePatientId,
        label: schedLabel.trim() || 'Scheduled Dose',
        scheduled_time: schedTime,
        enabled: true,
      });
      setName('');
      setDose('');
      setInstructions('');
      loadMedicines();
    }
  };

  const markTaken = async (sched: MedicineSchedule) => {
    if (!activePatientId || !user) return;
    const payload = {
      patient_id: activePatientId,
      medicine_id: sched.medicine_id,
      schedule_id: sched.id,
      log_date: todayStr,
      scheduled_time: sched.scheduled_time,
      status: 'taken',
      taken_at: new Date().toISOString(),
      recorded_by: user.id,
    };

    if (!isOnline) {
      enqueueMutation('medicine_logs', payload);
    } else {
      await supabase.from('medicine_logs').insert({ ...payload, client_uuid: crypto.randomUUID() });
      await logActivity({
        patientId: activePatientId,
        actorId: user.id,
        activityType: 'medicine',
        title: `${sched.medicine?.name || 'Medicine'} marked taken`,
        details: sched.label,
      });
    }
    loadMedicines();
  };

  const confirmNotTaken = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!notTakenSchedule || !activePatientId || !user) return;
    const payload = {
      patient_id: activePatientId,
      medicine_id: notTakenSchedule.medicine_id,
      schedule_id: notTakenSchedule.id,
      log_date: todayStr,
      scheduled_time: notTakenSchedule.scheduled_time,
      status: 'not_taken',
      reason: notTakenReason.trim() || null,
      recorded_by: user.id,
    };

    if (!isOnline) {
      enqueueMutation('medicine_logs', payload);
    } else {
      await supabase.from('medicine_logs').insert({ ...payload, client_uuid: crypto.randomUUID() });
      await logActivity({
        patientId: activePatientId,
        actorId: user.id,
        activityType: 'medicine',
        title: `${notTakenSchedule.medicine?.name || 'Medicine'} not taken`,
        details: notTakenReason.trim() || undefined,
      });
    }
    setNotTakenSchedule(null);
    setNotTakenReason('');
    loadMedicines();
  };

  const todayLogs = logs.filter((l) => l.log_date === todayStr);

  return (
    <div className="space-y-6">
      <div className="card-surface">
        <h1 className="text-xl font-bold text-ink flex items-center gap-2">
          <Pill className="w-6 h-6 text-primary" />
          Medicine Tracker
        </h1>
        <p className="text-sm text-muted mt-1">
          Follow your treating clinician’s prescribed instructions. Never double a missed dose without consulting your doctor.
        </p>
      </div>

      {/* Today's Medicine Schedule */}
      <div className="space-y-3">
        {loading ? (
          <p className="text-muted">Loading medicines...</p>
        ) : schedules.length === 0 ? (
          <div className="card-surface text-center py-6 text-muted">
            No medicines scheduled yet. Add your prescribed medicines below.
          </div>
        ) : (
          schedules.map((sched) => {
            const log = todayLogs.find((l) => l.schedule_id === sched.id);
            return (
              <div key={sched.id} className="card-surface space-y-3">
                <div className="flex items-start justify-between">
                  <div>
                    <div className="text-xs font-semibold uppercase text-primary">
                      {sched.label} • {sched.scheduled_time.slice(0, 5)}
                    </div>
                    <div className="text-lg font-bold text-ink">
                      {sched.medicine?.name} {sched.medicine?.dose ? `(${sched.medicine.dose})` : ''}
                    </div>
                    {sched.medicine?.instructions && (
                      <div className="text-sm text-muted mt-0.5">
                        {sched.medicine.instructions}
                      </div>
                    )}
                  </div>
                  {log && (
                    <span
                      className={`px-3 py-1 rounded-full text-xs font-semibold ${
                        log.status === 'taken' ? 'bg-mint text-success' : 'bg-red-50 text-alert'
                      }`}
                    >
                      {log.status === 'taken' ? 'Taken' : 'Not Taken'}
                    </span>
                  )}
                </div>

                {!log && (
                  <div className="flex flex-wrap gap-2">
                    <button onClick={() => markTaken(sched)} className="btn-primary flex-1">
                      <CheckCircle2 className="w-5 h-5" />
                      Taken
                    </button>
                    <button
                      onClick={() => alert('Reminder snoozed for 15 minutes.')}
                      className="btn-secondary"
                    >
                      <Clock className="w-5 h-5" />
                      Remind Later
                    </button>
                    <button
                      onClick={() => setNotTakenSchedule(sched)}
                      className="btn-outline text-alert border-alert/30"
                    >
                      <XCircle className="w-5 h-5" />
                      Not Taken
                    </button>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Add Medicine Form */}
      <form onSubmit={handleAddMedicine} className="card-surface space-y-4">
        <h2 className="text-lg font-bold text-ink">Add Prescribed Medicine</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Medicine name"
            className="input-field"
          />
          <input
            type="text"
            value={dose}
            onChange={(e) => setDose(e.target.value)}
            placeholder="Dose as prescribed"
            className="input-field"
          />
          <select
            value={relation}
            onChange={(e) => setRelation(e.target.value as MedicineRecord['relation_to_meal'])}
            className="input-field"
          >
            <option value="before">Before meal</option>
            <option value="with">With meal</option>
            <option value="after">After meal</option>
            <option value="independent">Independent of meal</option>
          </select>
          <input
            type="time"
            value={schedTime}
            onChange={(e) => setSchedTime(e.target.value)}
            className="input-field"
          />
        </div>
        <input
          type="text"
          value={schedLabel}
          onChange={(e) => setSchedLabel(e.target.value)}
          placeholder="Schedule label (e.g. Before Breakfast)"
          className="input-field"
        />
        <input
          type="text"
          value={instructions}
          onChange={(e) => setInstructions(e.target.value)}
          placeholder="Prescribed instructions"
          className="input-field"
        />
        <button type="submit" className="btn-primary w-full">
          <Plus className="w-5 h-5" />
          Save Medicine
        </button>
      </form>

      {/* Medicine History */}
      <div className="card-surface space-y-3">
        <h2 className="text-lg font-bold text-ink flex items-center gap-2">
          <History className="w-5 h-5 text-primary" />
          Medicine History
        </h2>
        {logs.length === 0 ? (
          <p className="text-sm text-muted">No medicine logs recorded yet.</p>
        ) : (
          <div className="space-y-2">
            {logs.map((l) => (
              <div
                key={l.id}
                className="p-3 rounded-xl bg-surface border border-border flex items-center justify-between"
              >
                <div>
                  <div className="font-semibold text-ink">
                    {l.log_date} • {l.medicine?.name || 'Medicine'}
                  </div>
                  {l.reason && <div className="text-xs text-muted">Reason: {l.reason}</div>}
                </div>
                <span className="text-xs font-semibold capitalize text-primary">
                  {l.status.replace('_', ' ')}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Not Taken Reason Modal */}
      {notTakenSchedule && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <form onSubmit={confirmNotTaken} className="bg-white rounded-2xl p-6 max-w-md w-full space-y-4">
            <h3 className="text-xl font-bold text-ink">Medicine Not Taken</h3>
            <p className="text-sm text-muted">
              Optional: Share why {notTakenSchedule.medicine?.name} was not taken.
            </p>
            <input
              type="text"
              value={notTakenReason}
              onChange={(e) => setNotTakenReason(e.target.value)}
              placeholder="e.g. Doctor advised to skip today"
              className="input-field"
            />
            <div className="flex gap-3">
              <button type="submit" className="btn-primary flex-1">
                Save
              </button>
              <button
                type="button"
                onClick={() => setNotTakenSchedule(null)}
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
