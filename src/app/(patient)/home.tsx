import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, ScrollView, StyleSheet, RefreshControl, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { format } from 'date-fns';
import { COLORS, RADII, SPACING, TYPOGRAPHY } from '../../constants/theme';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import { Card, Badge, Button, EmptyState } from '../../components/UI';
import {
  GlucoseReading,
  BloodPressureReading,
  MealPlan,
  MedicineSchedule,
  ActivityItem,
} from '../../types/sugarcare';

export default function PatientHomeScreen() {
  const { profile } = useAuth();
  const router = useRouter();
  const [refreshing, setRefreshing] = useState(false);
  const [latestGlucose, setLatestGlucose] = useState<GlucoseReading | null>(null);
  const [latestBp, setLatestBp] = useState<BloodPressureReading | null>(null);
  const [nextMeal, setNextMeal] = useState<MealPlan | null>(null);
  const [nextMed, setNextMed] = useState<MedicineSchedule | null>(null);
  const [recentActivities, setRecentActivities] = useState<ActivityItem[]>([]);

  const loadDashboard = useCallback(async () => {
    if (!profile) return;
    const [gRes, bpRes, mRes, medRes, actRes] = await Promise.all([
      supabase
        .from('glucose_readings')
        .select('*')
        .eq('patient_id', profile.id)
        .order('measured_at', { ascending: false })
        .limit(1)
        .maybeSingle(),
      supabase
        .from('blood_pressure_readings')
        .select('*')
        .eq('patient_id', profile.id)
        .order('measured_at', { ascending: false })
        .limit(1)
        .maybeSingle(),
      supabase
        .from('meal_plans')
        .select('*')
        .eq('patient_id', profile.id)
        .eq('is_active', true)
        .order('scheduled_time', { ascending: true })
        .limit(1)
        .maybeSingle(),
      supabase
        .from('medicine_schedules')
        .select('*')
        .eq('patient_id', profile.id)
        .eq('is_active', true)
        .order('scheduled_time', { ascending: true })
        .limit(1)
        .maybeSingle(),
      supabase
        .from('activities')
        .select('*')
        .eq('patient_id', profile.id)
        .order('created_at', { ascending: false })
        .limit(3),
    ]);

    setLatestGlucose((gRes.data as GlucoseReading) ?? null);
    setLatestBp((bpRes.data as BloodPressureReading) ?? null);
    setNextMeal((mRes.data as MealPlan) ?? null);
    setNextMed((medRes.data as MedicineSchedule) ?? null);
    setRecentActivities((actRes.data as ActivityItem[]) ?? []);
  }, [profile]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadDashboard();
    setRefreshing(false);
  };

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView
        contentContainerStyle={styles.container}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={COLORS.primary} />}
      >
        <Text style={styles.dateText}>{format(new Date(), 'EEEE, MMMM d')}</Text>
        <Text style={styles.greeting}>Hello, {profile?.display_name || 'Friend'}</Text>

        {/* Quick Actions */}
        <View style={styles.quickRow}>
          <Button
            title="Log Glucose"
            size="md"
            style={{ flex: 1 }}
            onPress={() => router.push('/(patient)/health')}
          />
          <Button
            title="Log BP"
            size="md"
            variant="secondary"
            style={{ flex: 1 }}
            onPress={() => router.push('/(patient)/health')}
          />
          <Button
            title="Reports & Rx"
            size="md"
            variant="outline"
            style={{ flex: 1 }}
            onPress={() => router.push('/(patient)/documents')}
          />
        </View>

        {/* Latest Health Readings */}
        <Text style={styles.sectionTitle}>Latest Health Readings</Text>
        <View style={styles.gridRow}>
          <Card style={styles.halfCard} onPress={() => router.push('/(patient)/health')}>
            <Text style={styles.cardLabel}>Blood Glucose</Text>
            {latestGlucose ? (
              <>
                <Text style={styles.bigValue}>{latestGlucose.value_mg_dl} <Text style={styles.unit}>mg/dL</Text></Text>
                <Badge label={latestGlucose.reading_type.replace('_', ' ')} tone="primary" />
                <Text style={styles.timeMeta}>
                  {format(new Date(latestGlucose.measured_at), 'MMM d, h:mm a')}
                </Text>
              </>
            ) : (
              <Text style={styles.emptyMeta}>No readings yet. Tap to add.</Text>
            )}
          </Card>

          <Card style={styles.halfCard} onPress={() => router.push('/(patient)/health')}>
            <Text style={styles.cardLabel}>Blood Pressure</Text>
            {latestBp ? (
              <>
                <Text style={styles.bigValue}>
                  {latestBp.systolic}/{latestBp.diastolic}
                </Text>
                <Text style={styles.unit}>mmHg {latestBp.pulse ? `• ${latestBp.pulse} bpm` : ''}</Text>
                <Text style={styles.timeMeta}>
                  {format(new Date(latestBp.measured_at), 'MMM d, h:mm a')}
                </Text>
              </>
            ) : (
              <Text style={styles.emptyMeta}>No readings yet. Tap to add.</Text>
            )}
          </Card>
        </View>

        {/* Next Meal & Next Medicine */}
        <Text style={styles.sectionTitle}>Today's Next Steps</Text>
        <Card style={styles.stepCard} onPress={() => router.push('/(patient)/routine')}>
          <View style={styles.stepRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.cardLabel}>Next Meal</Text>
              {nextMeal ? (
                <>
                  <Text style={styles.stepTitle}>{nextMeal.planned_meal}</Text>
                  <Text style={styles.timeMeta}>
                    {nextMeal.category.replace('_', ' ')} • {nextMeal.scheduled_time}
                  </Text>
                </>
              ) : (
                <Text style={styles.emptyMeta}>No meals planned yet. Tap to set up.</Text>
              )}
            </View>
            <Badge label="Routine" tone="success" />
          </View>
        </Card>

        <Card style={styles.stepCard} onPress={() => router.push('/(patient)/routine')}>
          <View style={styles.stepRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.cardLabel}>Next Medicine</Text>
              {nextMed ? (
                <>
                  <Text style={styles.stepTitle}>{nextMed.name} ({nextMed.dosage})</Text>
                  <Text style={styles.timeMeta}>Scheduled at {nextMed.scheduled_time}</Text>
                </>
              ) : (
                <Text style={styles.emptyMeta}>No medicines scheduled. Tap to add.</Text>
              )}
            </View>
            <Badge label="Medicine" tone="warning" />
          </View>
        </Card>

        {/* Recent Activities */}
        <Text style={styles.sectionTitle}>Recent Activity</Text>
        {recentActivities.length === 0 ? (
          <EmptyState
            title="Start your daily log"
            description="Your glucose checks, meals, and medicines will appear here."
          />
        ) : (
          recentActivities.map((act) => (
            <Card key={act.id} style={styles.actCard}>
              <Text style={styles.stepTitle}>{act.title}</Text>
              {act.subtitle ? <Text style={styles.timeMeta}>{act.subtitle}</Text> : null}
              <Text style={styles.timeMeta}>{format(new Date(act.created_at), 'MMM d, h:mm a')}</Text>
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
  dateText: { ...TYPOGRAPHY.patient.caption, color: COLORS.textSecondary },
  greeting: { ...TYPOGRAPHY.patient.hero, color: COLORS.textPrimary, marginBottom: SPACING.md },
  quickRow: { flexDirection: 'row', gap: 12, marginBottom: SPACING.lg },
  sectionTitle: { ...TYPOGRAPHY.patient.h2, color: COLORS.textPrimary, marginBottom: SPACING.sm, marginTop: SPACING.sm },
  gridRow: { flexDirection: 'row', gap: 12, marginBottom: SPACING.md },
  halfCard: { flex: 1 },
  cardLabel: { fontSize: 13, fontWeight: '600', color: COLORS.textSecondary, marginBottom: 4 },
  bigValue: { fontSize: 24, fontWeight: '700', color: COLORS.primary },
  unit: { fontSize: 13, fontWeight: '500', color: COLORS.textSecondary },
  timeMeta: { fontSize: 13, color: COLORS.textSecondary, marginTop: 4 },
  emptyMeta: { fontSize: 14, color: COLORS.textSecondary, marginTop: 6 },
  stepCard: { marginBottom: SPACING.sm },
  stepRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  stepTitle: { fontSize: 17, fontWeight: '600', color: COLORS.textPrimary },
  actCard: { marginBottom: SPACING.sm },
});
