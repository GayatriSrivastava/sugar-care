import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  Modal,
  Alert,
  Switch,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { format, subDays } from 'date-fns';
import { COLORS, RADII, SPACING, TYPOGRAPHY } from '../../constants/theme';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import { Card, Button, Input, Badge, EmptyState } from '../../components/UI';
import { HealthChart, ChartPoint } from '../../components/HealthChart';
import {
  GlucoseReading,
  BloodPressureReading,
  GlucoseReadingType,
} from '../../types/sugarcare';

type HealthTab = 'glucose' | 'bp';
type RangeFilter = 'week' | 'month';

export default function PatientHealthScreen() {
  const { profile } = useAuth();
  const [tab, setTab] = useState<HealthTab>('glucose');
  const [range, setRange] = useState<RangeFilter>('week');
  const [glucoseList, setGlucoseList] = useState<GlucoseReading[]>([]);
  const [bpList, setBpList] = useState<BloodPressureReading[]>([]);
  const [modalVisible, setModalVisible] = useState(false);
  const [isRetrospective, setIsRetrospective] = useState(false);

  // Glucose form
  const [gValue, setGValue] = useState('');
  const [gType, setGType] = useState<GlucoseReadingType>('fasting');
  const [gNotes, setGNotes] = useState('');
  const [retroDate, setRetroDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [retroTime, setRetroTime] = useState(format(new Date(), 'HH:mm'));

  // BP form
  const [systolic, setSystolic] = useState('');
  const [diastolic, setDiastolic] = useState('');
  const [pulse, setPulse] = useState('');
  const [bpNotes, setBpNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const loadReadings = useCallback(async () => {
    if (!profile) return;
    const since = subDays(new Date(), range === 'week' ? 7 : 30).toISOString();

    const [gRes, bpRes] = await Promise.all([
      supabase
        .from('glucose_readings')
        .select('*')
        .eq('patient_id', profile.id)
        .gte('measured_at', since)
        .order('measured_at', { ascending: false }),
      supabase
        .from('blood_pressure_readings')
        .select('*')
        .eq('patient_id', profile.id)
        .gte('measured_at', since)
        .order('measured_at', { ascending: false }),
    ]);

    setGlucoseList((gRes.data as GlucoseReading[]) ?? []);
    setBpList((bpRes.data as BloodPressureReading[]) ?? []);
  }, [profile, range]);

  useEffect(() => {
    loadReadings();
  }, [loadReadings]);

  const openModal = (retro: boolean) => {
    setIsRetrospective(retro);
    setRetroDate(format(new Date(), 'yyyy-MM-dd'));
    setRetroTime(format(new Date(), 'HH:mm'));
    setModalVisible(true);
  };

  const handleSave = async () => {
    if (!profile || saving) return;
    const measuredAt = isRetrospective
      ? new Date(`${retroDate}T${retroTime}:00`).toISOString()
      : new Date().toISOString();

    setSaving(true);
    if (tab === 'glucose') {
      const val = Number(gValue);
      if (!val || val <= 0 || val >= 1500) {
        Alert.alert('Invalid Reading', 'Please enter a valid glucose value in mg/dL.');
        setSaving(false);
        return;
      }
      const { error } = await supabase.from('glucose_readings').insert({
        patient_id: profile.id,
        value_mg_dl: val,
        reading_type: gType,
        notes: gNotes.trim() || null,
        measured_at: measuredAt,
        is_retrospective: isRetrospective,
      });
      if (error) {
        Alert.alert('Error', error.message);
      } else {
        await supabase.from('activities').insert({
          patient_id: profile.id,
          actor_id: profile.id,
          activity_type: 'glucose',
          title: `Glucose recorded: ${val} mg/dL`,
          subtitle: gType.replace('_', ' '),
        });
        setGValue('');
        setGNotes('');
        setModalVisible(false);
        loadReadings();
      }
    } else {
      const sys = Number(systolic);
      const dia = Number(diastolic);
      const pul = pulse ? Number(pulse) : null;
      if (!sys || !dia || sys < 40 || dia < 25) {
        Alert.alert('Invalid Reading', 'Please enter valid systolic and diastolic values.');
        setSaving(false);
        return;
      }
      const { error } = await supabase.from('blood_pressure_readings').insert({
        patient_id: profile.id,
        systolic: sys,
        diastolic: dia,
        pulse: pul,
        notes: bpNotes.trim() || null,
        measured_at: measuredAt,
        is_retrospective: isRetrospective,
      });
      if (error) {
        Alert.alert('Error', error.message);
      } else {
        await supabase.from('activities').insert({
          patient_id: profile.id,
          actor_id: profile.id,
          activity_type: 'bp',
          title: `BP recorded: ${sys}/${dia} mmHg`,
          subtitle: pul ? `Pulse ${pul} bpm` : null,
        });
        setSystolic('');
        setDiastolic('');
        setPulse('');
        setBpNotes('');
        setModalVisible(false);
        loadReadings();
      }
    }
    setSaving(false);
  };

  const handleDelete = (id: string, type: HealthTab) => {
    Alert.alert('Delete Reading', 'Are you sure you want to delete this reading?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          const table = type === 'glucose' ? 'glucose_readings' : 'blood_pressure_readings';
          await supabase.from(table).delete().eq('id', id);
          if (profile) {
            await supabase.from('audit_logs').insert({
              user_id: profile.id,
              action: 'delete',
              entity_type: table,
              entity_id: id,
            });
          }
          loadReadings();
        },
      },
    ]);
  };

  const glucosePoints: ChartPoint[] = [...glucoseList]
    .reverse()
    .map((r) => ({
      id: r.id,
      label: format(new Date(r.measured_at), 'MM/dd'),
      value: Number(r.value_mg_dl),
      dateStr: format(new Date(r.measured_at), 'MMM d, h:mm a'),
      detail: `${r.value_mg_dl} mg/dL (${r.reading_type.replace('_', ' ')})`,
    }));

  const bpPoints: ChartPoint[] = [...bpList]
    .reverse()
    .map((r) => ({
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
        <Text style={styles.title}>My Health</Text>

        {/* Tab Switcher */}
        <View style={styles.segmentRow}>
          <TouchableOpacity
            style={[styles.segmentBtn, tab === 'glucose' && styles.segmentActive]}
            onPress={() => setTab('glucose')}
          >
            <Text style={[styles.segmentText, tab === 'glucose' && styles.segmentTextActive]}>
              Blood Glucose
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.segmentBtn, tab === 'bp' && styles.segmentActive]}
            onPress={() => setTab('bp')}
          >
            <Text style={[styles.segmentText, tab === 'bp' && styles.segmentTextActive]}>
              Blood Pressure
            </Text>
          </TouchableOpacity>
        </View>

        {/* Action Buttons */}
        <View style={styles.actionRow}>
          <Button
            title={tab === 'glucose' ? 'Add Glucose' : 'Add BP'}
            onPress={() => openModal(false)}
            size="md"
            style={{ flex: 1 }}
          />
          <Button
            title="Add Previous Reading"
            onPress={() => openModal(true)}
            variant="secondary"
            size="md"
            style={{ flex: 1 }}
          />
        </View>

        {/* Range Switcher */}
        <View style={styles.rangeRow}>
          <TouchableOpacity
            style={[styles.rangeChip, range === 'week' && styles.rangeChipActive]}
            onPress={() => setRange('week')}
          >
            <Text style={[styles.rangeText, range === 'week' && styles.rangeTextActive]}>
              Weekly
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.rangeChip, range === 'month' && styles.rangeChipActive]}
            onPress={() => setRange('month')}
          >
            <Text style={[styles.rangeText, range === 'month' && styles.rangeTextActive]}>
              Monthly
            </Text>
          </TouchableOpacity>
        </View>

        {/* Chart */}
        {tab === 'glucose' ? (
          <HealthChart
            title="Glucose Trend"
            unit="mg/dL"
            points={glucosePoints}
            primaryLabel="Glucose"
          />
        ) : (
          <HealthChart
            title="Blood Pressure Trend"
            unit="mmHg"
            points={bpPoints}
            primaryLabel="Systolic"
            secondaryLabel="Diastolic"
          />
        )}

        {/* History List */}
        <Text style={styles.sectionTitle}>Reading History</Text>
        {tab === 'glucose' ? (
          glucoseList.length === 0 ? (
            <EmptyState
              title="No glucose readings"
              description="Tap Add Glucose to record your first reading."
            />
          ) : (
            glucoseList.map((item) => (
              <Card key={item.id} style={styles.historyCard}>
                <View style={styles.historyRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.historyValue}>{item.value_mg_dl} mg/dL</Text>
                    <Text style={styles.historyMeta}>
                      {item.reading_type.replace('_', ' ')} •{' '}
                      {format(new Date(item.measured_at), 'MMM d, yyyy h:mm a')}
                    </Text>
                    {item.is_retrospective ? (
                      <View style={{ marginTop: 4 }}>
                        <Badge label="Added retrospectively" tone="warning" />
                      </View>
                    ) : null}
                  </View>
                  <TouchableOpacity onPress={() => handleDelete(item.id, 'glucose')}>
                    <Text style={styles.deleteText}>Delete</Text>
                  </TouchableOpacity>
                </View>
              </Card>
            ))
          )
        ) : bpList.length === 0 ? (
          <EmptyState
            title="No BP readings"
            description="Tap Add BP to record your first blood pressure reading."
          />
        ) : (
          bpList.map((item) => (
            <Card key={item.id} style={styles.historyCard}>
              <View style={styles.historyRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.historyValue}>
                    {item.systolic}/{item.diastolic} mmHg
                  </Text>
                  <Text style={styles.historyMeta}>
                    {item.pulse ? `Pulse ${item.pulse} bpm • ` : ''}
                    {format(new Date(item.measured_at), 'MMM d, yyyy h:mm a')}
                  </Text>
                  {item.is_retrospective ? (
                    <View style={{ marginTop: 4 }}>
                      <Badge label="Added retrospectively" tone="warning" />
                    </View>
                  ) : null}
                </View>
                <TouchableOpacity onPress={() => handleDelete(item.id, 'bp')}>
                  <Text style={styles.deleteText}>Delete</Text>
                </TouchableOpacity>
              </View>
            </Card>
          ))
        )}
      </ScrollView>

      {/* Add Reading Modal */}
      <Modal visible={modalVisible} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>
              {isRetrospective ? 'Add Previous Reading' : tab === 'glucose' ? 'Log Blood Glucose' : 'Log Blood Pressure'}
            </Text>

            {isRetrospective && (
              <View style={styles.retroRow}>
                <View style={{ flex: 1 }}>
                  <Input label="Date (YYYY-MM-DD)" value={retroDate} onChangeText={setRetroDate} />
                </View>
                <View style={{ flex: 1 }}>
                  <Input label="Time (HH:MM)" value={retroTime} onChangeText={setRetroTime} />
                </View>
              </View>
            )}

            {tab === 'glucose' ? (
              <>
                <Input
                  label="Glucose Value (mg/dL)"
                  value={gValue}
                  onChangeText={setGValue}
                  keyboardType="numeric"
                  placeholder="e.g. 110"
                />
                <View style={styles.typeRow}>
                  {(['fasting', 'post_meal', 'random', 'bedtime'] as GlucoseReadingType[]).map((t) => (
                    <TouchableOpacity
                      key={t}
                      style={[styles.typeChip, gType === t && styles.typeChipActive]}
                      onPress={() => setGType(t)}
                    >
                      <Text style={[styles.typeText, gType === t && styles.typeTextActive]}>
                        {t.replace('_', ' ')}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
                <Input label="Notes (optional)" value={gNotes} onChangeText={setGNotes} placeholder="Before breakfast..." />
              </>
            ) : (
              <>
                <View style={styles.retroRow}>
                  <View style={{ flex: 1 }}>
                    <Input label="Systolic (mmHg)" value={systolic} onChangeText={setSystolic} keyboardType="numeric" placeholder="120" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Input label="Diastolic (mmHg)" value={diastolic} onChangeText={setDiastolic} keyboardType="numeric" placeholder="80" />
                  </View>
                </View>
                <Input label="Pulse (bpm, optional)" value={pulse} onChangeText={setPulse} keyboardType="numeric" placeholder="72" />
                <Input label="Notes (optional)" value={bpNotes} onChangeText={setBpNotes} placeholder="Resting..." />
              </>
            )}

            <View style={styles.modalActions}>
              <Button title="Cancel" variant="outline" onPress={() => setModalVisible(false)} style={{ flex: 1 }} />
              <Button title="Save" onPress={handleSave} loading={saving} style={{ flex: 1 }} />
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.background },
  container: { padding: SPACING.md, paddingBottom: SPACING.xxl },
  title: { ...TYPOGRAPHY.patient.h1, color: COLORS.textPrimary, marginBottom: SPACING.md },
  segmentRow: { flexDirection: 'row', backgroundColor: COLORS.border, borderRadius: RADII.md, padding: 4, marginBottom: SPACING.md },
  segmentBtn: { flex: 1, paddingVertical: 10, alignItems: 'center', borderRadius: RADII.sm },
  segmentActive: { backgroundColor: COLORS.white },
  segmentText: { fontSize: 15, fontWeight: '600', color: COLORS.textSecondary },
  segmentTextActive: { color: COLORS.primary },
  actionRow: { flexDirection: 'row', gap: 10, marginBottom: SPACING.md },
  rangeRow: { flexDirection: 'row', gap: 8, marginBottom: SPACING.sm },
  rangeChip: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: RADII.full, backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.border },
  rangeChipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  rangeText: { fontSize: 13, fontWeight: '600', color: COLORS.textSecondary },
  rangeTextActive: { color: COLORS.white },
  sectionTitle: { ...TYPOGRAPHY.patient.h2, color: COLORS.textPrimary, marginBottom: SPACING.sm },
  historyCard: { marginBottom: SPACING.sm },
  historyRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  historyValue: { fontSize: 18, fontWeight: '700', color: COLORS.textPrimary },
  historyMeta: { fontSize: 13, color: COLORS.textSecondary, marginTop: 2 },
  deleteText: { color: COLORS.danger, fontSize: 14, fontWeight: '600', padding: 8 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
  modalContent: { backgroundColor: COLORS.white, borderTopLeftRadius: RADII.xl, borderTopRightRadius: RADII.xl, padding: SPACING.lg },
  modalTitle: { ...TYPOGRAPHY.patient.h2, color: COLORS.textPrimary, marginBottom: SPACING.md },
  retroRow: { flexDirection: 'row', gap: 12 },
  typeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: SPACING.md },
  typeChip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: RADII.full, backgroundColor: COLORS.background, borderWidth: 1, borderColor: COLORS.border },
  typeChipActive: { backgroundColor: COLORS.primaryLight, borderColor: COLORS.primary },
  typeText: { fontSize: 13, fontWeight: '600', color: COLORS.textSecondary, textTransform: 'capitalize' },
  typeTextActive: { color: COLORS.primary },
  modalActions: { flexDirection: 'row', gap: 12, marginTop: SPACING.sm },
});
