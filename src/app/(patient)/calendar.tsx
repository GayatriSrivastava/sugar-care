import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, ScrollView, StyleSheet, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { format, addDays, subDays, startOfDay, endOfDay } from 'date-fns';
import { COLORS, RADII, SPACING, TYPOGRAPHY } from '../../constants/theme';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import { Card, Badge, EmptyState } from '../../components/UI';

interface TimelineEntry {
  id: string;
  time: string;
  category: string;
  title: string;
  subtitle?: string;
  tone: 'primary' | 'success' | 'warning' | 'danger';
}

export default function PatientCalendarScreen() {
  const { profile } = useAuth();
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [entries, setEntries] = useState<TimelineEntry[]>([]);

  const loadDay = useCallback(async () => {
    if (!profile) return;
    const start = startOfDay(selectedDate).toISOString();
    const end = endOfDay(selectedDate).toISOString();

    const [gRes, bpRes, mRes, medRes] = await Promise.all([
      supabase.from('glucose_readings').select('*').eq('patient_id', profile.id).gte('measured_at', start).lte('measured_at', end),
      supabase.from('blood_pressure_readings').select('*').eq('patient_id', profile.id).gte('measured_at', start).lte('measured_at', end),
      supabase.from('meal_logs').select('*').eq('patient_id', profile.id).gte('scheduled_for', start).lte('scheduled_for', end),
      supabase.from('medicine_logs').select('*').eq('patient_id', profile.id).gte('scheduled_for', start).lte('scheduled_for', end),
    ]);

    const list: TimelineEntry[] = [];
    (gRes.data ?? []).forEach((g: any) =>
      list.push({
        id: `g-${g.id}`,
        time: format(new Date(g.measured_at), 'h:mm a'),
        category: 'Glucose',
        title: `${g.value_mg_dl} mg/dL (${g.reading_type.replace('_', ' ')})`,
        subtitle: g.is_retrospective ? 'Added retrospectively' : undefined,
        tone: 'primary',
      })
    );
    (bpRes.data ?? []).forEach((b: any) =>
      list.push({
        id: `bp-${b.id}`,
        time: format(new Date(b.measured_at), 'h:mm a'),
        category: 'Blood Pressure',
        title: `${b.systolic}/${b.diastolic} mmHg`,
        subtitle: b.is_retrospective ? 'Added retrospectively' : undefined,
        tone: 'warning',
      })
    );
    (mRes.data ?? []).forEach((m: any) =>
      list.push({
        id: `m-${m.id}`,
        time: format(new Date(m.scheduled_for), 'h:mm a'),
        category: 'Meal',
        title: `${m.actual_meal} (${m.status})`,
        subtitle: m.actual_meal !== m.planned_meal ? `Planned: ${m.planned_meal}` : undefined,
        tone: m.status === 'eaten' ? 'success' : 'danger',
      })
    );
    (medRes.data ?? []).forEach((med: any) =>
      list.push({
        id: `med-${med.id}`,
        time: format(new Date(med.scheduled_for), 'h:mm a'),
        category: 'Medicine',
        title: `${med.medicine_name} (${med.status})`,
        subtitle: med.dosage,
        tone: med.status === 'taken' ? 'success' : 'danger',
      })
    );

    setEntries(list);
  }, [profile, selectedDate]);

  useEffect(() => {
    loadDay();
  }, [loadDay]);

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.title}>Calendar & History</Text>

        <Card style={styles.dateBar}>
          <TouchableOpacity onPress={() => setSelectedDate((d) => subDays(d, 1))} style={styles.navBtn}>
            <Text style={styles.navText}>← Prev</Text>
          </TouchableOpacity>
          <Text style={styles.dateLabel}>{format(selectedDate, 'EEE, MMM d, yyyy')}</Text>
          <TouchableOpacity onPress={() => setSelectedDate((d) => addDays(d, 1))} style={styles.navBtn}>
            <Text style={styles.navText}>Next →</Text>
          </TouchableOpacity>
        </Card>

        {entries.length === 0 ? (
          <EmptyState
            title="No records for this day"
            description="Select another date or log your health readings and meals."
          />
        ) : (
          entries.map((e) => (
            <Card key={e.id} style={styles.entryCard}>
              <View style={styles.entryRow}>
                <Badge label={e.category} tone={e.tone} />
                <Text style={styles.timeText}>{e.time}</Text>
              </View>
              <Text style={styles.entryTitle}>{e.title}</Text>
              {e.subtitle ? <Text style={styles.entrySub}>{e.subtitle}</Text> : null}
            </Card>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.background },
  container: { padding: SPACING.md, paddingBottom: SPACING.xxl },
  title: { ...TYPOGRAPHY.patient.h1, color: COLORS.textPrimary, marginBottom: SPACING.md },
  dateBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: SPACING.md },
  navBtn: { padding: 8 },
  navText: { color: COLORS.primary, fontWeight: '700', fontSize: 15 },
  dateLabel: { fontSize: 16, fontWeight: '700', color: COLORS.textPrimary },
  entryCard: { marginBottom: SPACING.sm },
  entryRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  timeText: { fontSize: 13, color: COLORS.textSecondary, fontWeight: '600' },
  entryTitle: { fontSize: 16, fontWeight: '600', color: COLORS.textPrimary },
  entrySub: { fontSize: 13, color: COLORS.textSecondary, marginTop: 2 },
});
