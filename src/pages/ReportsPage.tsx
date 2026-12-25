import React, { useEffect, useState, useCallback } from 'react';
import { format, subDays } from 'date-fns';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { FileBarChart2, Download } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import type { BloodSugarReading, MealLog, MedicineLog } from '../types/database';

export const ReportsPage: React.FC = () => {
  const { activePatientId, activePatientProfile } = useAuth();
  const [startDate, setStartDate] = useState(format(subDays(new Date(), 30), 'yyyy-MM-dd'));
  const [endDate, setEndDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [readings, setReadings] = useState<BloodSugarReading[]>([]);
  const [meals, setMeals] = useState<MealLog[]>([]);
  const [medicines, setMedicines] = useState<MedicineLog[]>([]);
  const [loading, setLoading] = useState(true);

  const loadReports = useCallback(async () => {
    if (!activePatientId) return;
    setLoading(true);
    const [rRes, mRes, medRes] = await Promise.all([
      supabase
        .from('blood_sugar_readings')
        .select('*')
        .eq('patient_id', activePatientId)
        .gte('reading_date', startDate)
        .lte('reading_date', endDate)
        .order('reading_date', { ascending: false }),
      supabase
        .from('meal_logs')
        .select('*')
        .eq('patient_id', activePatientId)
        .gte('log_date', startDate)
        .lte('log_date', endDate),
      supabase
        .from('medicine_logs')
        .select('*')
        .eq('patient_id', activePatientId)
        .gte('log_date', startDate)
        .lte('log_date', endDate),
    ]);
    setReadings((rRes.data || []) as BloodSugarReading[]);
    setMeals((mRes.data || []) as MealLog[]);
    setMedicines((medRes.data || []) as MedicineLog[]);
    setLoading(false);
  }, [activePatientId, startDate, endDate]);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  const mealCompleted = meals.filter(
    (m) => m.status === 'eaten_on_time' || m.status === 'eaten_late'
  ).length;
  const mealPct = meals.length > 0 ? Math.round((mealCompleted / meals.length) * 100) : null;

  const medTaken = medicines.filter((m) => m.status === 'taken').length;
  const medPct = medicines.length > 0 ? Math.round((medTaken / medicines.length) * 100) : null;

  const exportCSV = () => {
    const rows = [
      ['Date', 'Time', 'Type', 'Value (mg/dL)', 'Meal', 'Notes'],
      ...readings.map((r) => [
        r.reading_date,
        r.reading_time,
        r.reading_type,
        String(r.value_mg_dl),
        r.meal_name || '',
        r.notes || '',
      ]),
    ];
    const csv = rows.map((row) => row.map((c) => `"${c.replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sugarcare-report-${startDate}-to-${endDate}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportPDF = () => {
    const doc = new jsPDF();
    doc.setFontSize(16);
    doc.text('SugarCare Health Report', 14, 18);
    doc.setFontSize(10);
    doc.text(
      `Patient: ${activePatientProfile?.full_name || 'Patient'} | Period: ${startDate} to ${endDate}`,
      14,
      25
    );
    doc.text(
      'Note: Recorded facts for family review and medical appointments. Not a clinical diagnosis.',
      14,
      31
    );

    autoTable(doc, {
      startY: 38,
      head: [['Date', 'Time', 'Type', 'Value (mg/dL)', 'Notes']],
      body: readings.map((r) => [
        r.reading_date,
        r.reading_time.slice(0, 5),
        r.reading_type.replace('_', '-'),
        String(r.value_mg_dl),
        r.notes || '-',
      ]),
    });

    doc.save(`sugarcare-report-${startDate}-to-${endDate}.pdf`);
  };

  return (
    <div className="space-y-6">
      <div className="card-surface space-y-4">
        <h1 className="text-xl font-bold text-ink flex items-center gap-2">
          <FileBarChart2 className="w-6 h-6 text-primary" />
          Reports & Progress
        </h1>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-muted mb-1">From</label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="input-field"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-muted mb-1">To</label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="input-field"
            />
          </div>
        </div>
        <div className="flex flex-wrap gap-3">
          <button onClick={exportCSV} disabled={readings.length === 0} className="btn-secondary">
            <Download className="w-4 h-4" />
            Export CSV
          </button>
          <button onClick={exportPDF} disabled={readings.length === 0} className="btn-primary">
            <Download className="w-4 h-4" />
            Export PDF
          </button>
        </div>
      </div>

      {loading ? (
        <p className="text-muted">Loading report...</p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="card-surface text-center">
            <div className="text-sm text-muted">Blood Sugar Readings</div>
            <div className="text-2xl font-bold text-ink mt-1">{readings.length}</div>
          </div>
          <div className="card-surface text-center">
            <div className="text-sm text-muted">Meal Completion</div>
            <div className="text-2xl font-bold text-primary mt-1">
              {mealPct !== null ? `${mealPct}%` : 'No data'}
            </div>
          </div>
          <div className="card-surface text-center">
            <div className="text-sm text-muted">Medicine Adherence</div>
            <div className="text-2xl font-bold text-primary mt-1">
              {medPct !== null ? `${medPct}%` : 'No data'}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
