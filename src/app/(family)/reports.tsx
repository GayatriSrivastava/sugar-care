import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, ScrollView, StyleSheet, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { format, subDays } from 'date-fns';
import { COLORS, RADII, SPACING, TYPOGRAPHY } from '../../constants/theme';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import { HealthChart, ChartPoint } from '../../components/HealthChart';
import { EmptyState } from '../../components/UI';
import { GlucoseReading, BloodPressureReading } from '../../types/sugarcare';

export default function FamilyReportsScreen() {
  const { profile } = useAuth();
  const [range, setRange] = useState<'week' | 'month'>('week');
  const [patientId, setPatientId] = useState<string | null>(null);
  const [glucose, setGlucose] = useState<GlucoseReading[]>([]);
  const [bp, setBp] = useState<BloodPressureReading[]>([]);

  const loadReports = useCallback(async () => {
    if (!profile) return;
    const { data: mem } = await supabase
      .from('family_memberships')
      .select('patient_id')
      .eq('family_member_id', profile.id)
      .eq('status', 'active')
      .limit(1)
      .maybeSingle();

    if (!mem) return;
    setPatientId(mem.patient_id);
    const since = subDays(new Date(), range === 'week' ? 7 : 30).toISOString();

    const [gRes, bpRes] = await Promise.all([
      supabase.from('glucose_readings').select('*').eq('patient_id', mem.patient_id).gte('measured_at', since).order('measured_at', { ascending: true }),
      supabase.from('blood_pressure_readings').select('*').eq('patient_id', mem.patient_id).gte('measured_at', since).order('measured_at', { ascending: true }),
    ]);
    setGlucose((gRes.data as GlucoseReading[]) ?? []);
    setBp((bpRes.data as BloodPressureReading[]) ?? []);
  }, [profile, range]);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  const gPoints: ChartPoint[] = glucose.map((r) => ({
    id: r.id,
    label: format(new Date(r.measured_at), 'MM/dd'),
    value: Number(r.value_mg_dl),
    dateStr: format(new Date(r.measured_at), 'MMM d, h:mm a'),
    detail: `${r.value_mg_dl} mg/dL (${r.reading_type.replace('_', ' ')})`,
  }));

  const bpPoints: ChartPoint[] = bp.map((r) => ({
    id: r.id,
    label: format(new Date(r.measured_at), 'MM/dd'),
    value: r.systolic,
    secondaryValue: r.diastolic,
    dateStr: format(new Date(r.measured_at), 'MMM d, h:mm a'),
    detail: `${r.systolic}/${r.diastolic} mmHg`,
  }));

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.title}>Health Reports</Text>

        {!patientId ? (
          <EmptyState
            title="No patient connected"
            description="Connect with a patient to view their shared glucose and BP reports."
          />
        ) : (
          <>
            <View style={styles.rangeRow}>
              <TouchableOpacity
                style={[styles.chip, range === 'week' && styles.chipActive]}
                onPress={() => setRange('week')}
              >
                <Text style={[styles.chipText, range === 'week' && styles.chipTextActive]}>Weekly</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.chip, range === 'month' && styles.chipActive]}
                onPress={() => setRange('month')}
              >
                <Text style={[styles.chipText, range === 'month' && styles.chipTextActive]}>Monthly</Text>
              </TouchableOpacity>
            </View>

            <HealthChart title="Glucose Trend" unit="mg/dL" points={gPoints} primaryLabel="Glucose" />
            <HealthChart
              title="Blood Pressure Trend"
              unit="mmHg"
              points={bpPoints}
              primaryLabel="Systolic"
              secondaryLabel="Diastolic"
            />
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.background },
  container: { padding: SPACING.md, paddingBottom: SPACING.xxl },
  title: { ...TYPOGRAPHY.family.h1, color: COLORS.textPrimary, marginBottom: SPACING.md },
  rangeRow: { flexDirection: 'row', gap: 8, marginBottom: SPACING.md },
  chip: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: RADII.full, backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.border },
  chipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  chipText: { fontSize: 13, fontWeight: '600', color: COLORS.textSecondary },
  chipTextActive: { color: COLORS.white },
});
