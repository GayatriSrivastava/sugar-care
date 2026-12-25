import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, ScrollView, StyleSheet, TouchableOpacity, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { format } from 'date-fns';
import { COLORS, RADII, SPACING, TYPOGRAPHY } from '../../constants/theme';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import { Card, Badge, EmptyState } from '../../components/UI';
import { FamilyMembership, GlucoseReading, BloodPressureReading } from '../../types/sugarcare';

export default function FamilyOverviewScreen() {
  const { profile } = useAuth();
  const router = useRouter();
  const [patients, setPatients] = useState<FamilyMembership[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [latestGlucose, setLatestGlucose] = useState<GlucoseReading | null>(null);
  const [latestBp, setLatestBp] = useState<BloodPressureReading | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const loadPatients = useCallback(async () => {
    if (!profile) return;
    const { data } = await supabase
      .from('family_memberships')
      .select('*, patient:profiles!family_memberships_patient_id_fkey(*)')
      .eq('family_member_id', profile.id)
      .eq('status', 'active');

    const list = (data as any[]) ?? [];
    setPatients(list);
    if (list.length > 0 && !selectedId) {
      setSelectedId(list[0].patient_id);
    }
  }, [profile, selectedId]);

  const loadSelectedHealth = useCallback(async () => {
    if (!selectedId) return;
    const [gRes, bpRes] = await Promise.all([
      supabase
        .from('glucose_readings')
        .select('*')
        .eq('patient_id', selectedId)
        .order('measured_at', { ascending: false })
        .limit(1)
        .maybeSingle(),
      supabase
        .from('blood_pressure_readings')
        .select('*')
        .eq('patient_id', selectedId)
        .order('measured_at', { ascending: false })
        .limit(1)
        .maybeSingle(),
    ]);
    setLatestGlucose((gRes.data as GlucoseReading) ?? null);
    setLatestBp((bpRes.data as BloodPressureReading) ?? null);
  }, [selectedId]);

  useEffect(() => {
    loadPatients();
  }, [loadPatients]);

  useEffect(() => {
    loadSelectedHealth();
  }, [loadSelectedHealth]);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadPatients();
    await loadSelectedHealth();
    setRefreshing(false);
  };

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView
        contentContainerStyle={styles.container}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={COLORS.primary} />}
      >
        <Text style={styles.title}>Family Overview</Text>
        <Text style={styles.subtitle}>Hello, {profile?.display_name}</Text>

        {patients.length === 0 ? (
          <EmptyState
            title="No connected patients yet"
            description="Search for your loved one using their SugarCare ID or username in the Patients tab."
            actionLabel="Find Patient"
            onAction={() => router.push('/(family)/patients')}
          />
        ) : (
          <>
            {/* Patient Switcher */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.switcher}>
              {patients.map((m) => (
                <TouchableOpacity
                  key={m.id}
                  style={[styles.chip, selectedId === m.patient_id && styles.chipActive]}
                  onPress={() => setSelectedId(m.patient_id)}
                >
                  <Text style={[styles.chipText, selectedId === m.patient_id && styles.chipTextActive]}>
                    {m.patient?.display_name || 'Patient'}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            <View style={styles.gridRow}>
              <Card style={styles.halfCard}>
                <Text style={styles.cardLabel}>Latest Glucose</Text>
                {latestGlucose ? (
                  <>
                    <Text style={styles.bigVal}>{latestGlucose.value_mg_dl} mg/dL</Text>
                    <Badge label={latestGlucose.reading_type.replace('_', ' ')} tone="primary" />
                    <Text style={styles.meta}>{format(new Date(latestGlucose.measured_at), 'MMM d, h:mm a')}</Text>
                  </>
                ) : (
                  <Text style={styles.meta}>No shared readings</Text>
                )}
              </Card>

              <Card style={styles.halfCard}>
                <Text style={styles.cardLabel}>Latest BP</Text>
                {latestBp ? (
                  <>
                    <Text style={styles.bigVal}>{latestBp.systolic}/{latestBp.diastolic}</Text>
                    <Text style={styles.meta}>mmHg {latestBp.pulse ? `• ${latestBp.pulse} bpm` : ''}</Text>
                    <Text style={styles.meta}>{format(new Date(latestBp.measured_at), 'MMM d, h:mm a')}</Text>
                  </>
                ) : (
                  <Text style={styles.meta}>No shared readings</Text>
                )}
              </Card>
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.background },
  container: { padding: SPACING.md, paddingBottom: SPACING.xxl },
  title: { ...TYPOGRAPHY.family.h1, color: COLORS.textPrimary },
  subtitle: { ...TYPOGRAPHY.family.body, color: COLORS.textSecondary, marginBottom: SPACING.md },
  switcher: { flexDirection: 'row', marginBottom: SPACING.md },
  chip: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: RADII.full,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginRight: 8,
  },
  chipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  chipText: { fontSize: 14, fontWeight: '600', color: COLORS.textSecondary },
  chipTextActive: { color: COLORS.white },
  gridRow: { flexDirection: 'row', gap: 12 },
  halfCard: { flex: 1 },
  cardLabel: { fontSize: 13, fontWeight: '600', color: COLORS.textSecondary, marginBottom: 4 },
  bigVal: { fontSize: 22, fontWeight: '700', color: COLORS.primary, marginBottom: 4 },
  meta: { fontSize: 13, color: COLORS.textSecondary, marginTop: 4 },
});
