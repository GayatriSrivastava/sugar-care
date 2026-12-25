import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  Modal,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { startOfDay, endOfDay } from 'date-fns';
import { COLORS, RADII, SPACING, TYPOGRAPHY } from '../../constants/theme';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import { Card, Button, Input, Badge, EmptyState } from '../../components/UI';
import { MealPlan, MealLog, MedicineSchedule, MedicineLog, MealCategory } from '../../types/sugarcare';

export default function PatientRoutineScreen() {
  const { profile } = useAuth();
  const [tab, setTab] = useState<'meals' | 'medicines'>('meals');
  const [meals, setMeals] = useState<MealPlan[]>([]);
  const [todayMealLogs, setTodayMealLogs] = useState<Record<string, MealLog>>({});
  const [medicines, setMedicines] = useState<MedicineSchedule[]>([]);
  const [todayMedLogs, setTodayMedLogs] = useState<Record<string, MedicineLog>>({});
  const [submittingId, setSubmittingId] = useState<string | null>(null);

  // "I ate" modal
  const [ateModal, setAteModal] = useState<MealPlan | null>(null);
  const [actualMeal, setActualMeal] = useState('');
  const [mealNotes, setMealNotes] = useState('');

  // Add meal modal
  const [addMealModal, setAddMealModal] = useState(false);
  const [newMealName, setNewMealName] = useState('');
  const [newMealCat] = useState<MealCategory>('breakfast');
  const [newMealTime, setNewMealTime] = useState('08:30');

  // Add medicine modal
  const [addMedModal, setAddMedModal] = useState(false);
  const [medName, setMedName] = useState('');
  const [medDosage, setMedDosage] = useState('');
  const [medTime, setMedTime] = useState('08:00');
  const [medInstructions, setMedInstructions] = useState('');

  const loadRoutine = useCallback(async () => {
    if (!profile) return;
    const start = startOfDay(new Date()).toISOString();
    const end = endOfDay(new Date()).toISOString();

    const [mRes, mLogRes, medRes, medLogRes] = await Promise.all([
      supabase.from('meal_plans').select('*').eq('patient_id', profile.id).eq('is_active', true).order('scheduled_time'),
      supabase.from('meal_logs').select('*').eq('patient_id', profile.id).gte('scheduled_for', start).lte('scheduled_for', end),
      supabase.from('medicine_schedules').select('*').eq('patient_id', profile.id).eq('is_active', true).order('scheduled_time'),
      supabase.from('medicine_logs').select('*').eq('patient_id', profile.id).gte('scheduled_for', start).lte('scheduled_for', end),
    ]);

    setMeals((mRes.data as MealPlan[]) ?? []);
    const mMap: Record<string, MealLog> = {};
    ((mLogRes.data as MealLog[]) ?? []).forEach((l) => {
      if (l.meal_plan_id) mMap[l.meal_plan_id] = l;
    });
    setTodayMealLogs(mMap);

    setMedicines((medRes.data as MedicineSchedule[]) ?? []);
    const medMap: Record<string, MedicineLog> = {};
    ((medLogRes.data as MedicineLog[]) ?? []).forEach((l) => {
      if (l.medicine_schedule_id) medMap[l.medicine_schedule_id] = l;
    });
    setTodayMedLogs(medMap);
  }, [profile]);

  useEffect(() => {
    loadRoutine();
  }, [loadRoutine]);

  const handleLogMeal = async (status: 'eaten' | 'skipped') => {
    if (!profile || !ateModal || submittingId) return;
    setSubmittingId(ateModal.id);

    const existing = todayMealLogs[ateModal.id];
    const payload = {
      patient_id: profile.id,
      meal_plan_id: ateModal.id,
      category: ateModal.category,
      planned_meal: ateModal.planned_meal,
      actual_meal: status === 'skipped' ? 'Skipped' : actualMeal.trim() || ateModal.planned_meal,
      scheduled_for: new Date().toISOString(),
      completed_at: status === 'eaten' ? new Date().toISOString() : null,
      status,
      notes: mealNotes.trim() || null,
    };

    const { error } = existing
      ? await supabase.from('meal_logs').update(payload).eq('id', existing.id)
      : await supabase.from('meal_logs').insert(payload);

    if (error) {
      Alert.alert('Error', error.message);
    } else {
      if (!existing) {
        await supabase.from('activities').insert({
          patient_id: profile.id,
          actor_id: profile.id,
          activity_type: 'meal',
          title: status === 'eaten' ? `Completed ${ateModal.category.replace('_', ' ')}` : `Skipped ${ateModal.category.replace('_', ' ')}`,
          subtitle: status === 'eaten' ? `Ate: ${payload.actual_meal}` : null,
        });
      }
      setAteModal(null);
      setMealNotes('');
      await loadRoutine();
    }
    setSubmittingId(null);
  };

  const handleUndoMeal = (log: MealLog) => {
    Alert.alert('Undo Completion', 'Remove today’s completion record for this meal?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Undo',
        style: 'destructive',
        onPress: async () => {
          await supabase.from('meal_logs').delete().eq('id', log.id);
          loadRoutine();
        },
      },
    ]);
  };

  const handleAddMeal = async () => {
    if (!profile || !newMealName.trim()) return;
    const { error } = await supabase.from('meal_plans').insert({
      patient_id: profile.id,
      category: newMealCat,
      planned_meal: newMealName.trim(),
      scheduled_time: newMealTime,
      created_by: profile.id,
    });
    if (error) Alert.alert('Error', error.message);
    else {
      setNewMealName('');
      setAddMealModal(false);
      loadRoutine();
    }
  };

  const handleAddMedicine = async () => {
    if (!profile || !medName.trim() || !medDosage.trim()) return;
    const { error } = await supabase.from('medicine_schedules').insert({
      patient_id: profile.id,
      name: medName.trim(),
      dosage: medDosage.trim(),
      scheduled_time: medTime,
      instructions: medInstructions.trim() || null,
    });
    if (error) Alert.alert('Error', error.message);
    else {
      setMedName('');
      setMedDosage('');
      setMedInstructions('');
      setAddMedModal(false);
      loadRoutine();
    }
  };

  const handleLogMedicine = async (med: MedicineSchedule, status: 'taken' | 'missed') => {
    if (!profile || submittingId) return;
    setSubmittingId(med.id);
    const existing = todayMedLogs[med.id];

    const payload = {
      patient_id: profile.id,
      medicine_schedule_id: med.id,
      medicine_name: med.name,
      dosage: med.dosage,
      scheduled_for: new Date().toISOString(),
      status,
      taken_at: status === 'taken' ? new Date().toISOString() : null,
    };

    const { error } = existing
      ? await supabase.from('medicine_logs').update(payload).eq('id', existing.id)
      : await supabase.from('medicine_logs').insert(payload);

    if (error) {
      Alert.alert('Error', error.message);
    } else {
      if (!existing) {
        await supabase.from('activities').insert({
          patient_id: profile.id,
          actor_id: profile.id,
          activity_type: 'medicine',
          title: `${med.name} marked as ${status}`,
          subtitle: med.dosage,
        });
      }
      await loadRoutine();
    }
    setSubmittingId(null);
  };

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.title}>My Routine</Text>

        <View style={styles.segmentRow}>
          <TouchableOpacity
            style={[styles.segmentBtn, tab === 'meals' && styles.segmentActive]}
            onPress={() => setTab('meals')}
          >
            <Text style={[styles.segmentText, tab === 'meals' && styles.segmentTextActive]}>Meals</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.segmentBtn, tab === 'medicines' && styles.segmentActive]}
            onPress={() => setTab('medicines')}
          >
            <Text style={[styles.segmentText, tab === 'medicines' && styles.segmentTextActive]}>Medicines</Text>
          </TouchableOpacity>
        </View>

        {tab === 'meals' ? (
          <>
            <Button title="Add Meal to Timetable" onPress={() => setAddMealModal(true)} size="md" style={{ marginBottom: SPACING.md }} />
            {meals.length === 0 ? (
              <EmptyState title="No meals planned" description="Add your daily meal timetable (e.g. Breakfast at 8:30 AM)." />
            ) : (
              meals.map((m) => {
                const log = todayMealLogs[m.id];
                return (
                  <Card key={m.id} style={styles.itemCard}>
                    <View style={styles.rowBetween}>
                      <View style={{ flex: 1 }}>
                        <Badge label={`${m.category.replace('_', ' ')} • ${m.scheduled_time}`} tone="primary" />
                        <Text style={styles.itemTitle}>{m.planned_meal}</Text>
                        {log ? (
                          <Text style={styles.completedText}>
                            {log.status === 'eaten' ? `Completed: ${log.actual_meal}` : 'Skipped today'}
                          </Text>
                        ) : null}
                      </View>
                      {log ? (
                        <Button title="Undo" variant="outline" size="md" onPress={() => handleUndoMeal(log)} />
                      ) : (
                        <Button
                          title="I ate"
                          size="md"
                          onPress={() => {
                            setAteModal(m);
                            setActualMeal(m.planned_meal);
                          }}
                        />
                      )}
                    </View>
                  </Card>
                );
              })
            )}
          </>
        ) : (
          <>
            <Button title="Add Medicine" onPress={() => setAddMedModal(true)} size="md" style={{ marginBottom: SPACING.md }} />
            {medicines.length === 0 ? (
              <EmptyState title="No medicines scheduled" description="Add your prescribed medicines to track daily doses." />
            ) : (
              medicines.map((med) => {
                const log = todayMedLogs[med.id];
                return (
                  <Card key={med.id} style={styles.itemCard}>
                    <View style={styles.rowBetween}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.itemTitle}>{med.name} ({med.dosage})</Text>
                        <Text style={styles.meta}>Scheduled at {med.scheduled_time}{med.instructions ? ` • ${med.instructions}` : ''}</Text>
                      </View>
                      {log ? <Badge label={log.status.toUpperCase()} tone={log.status === 'taken' ? 'success' : 'danger'} /> : null}
                    </View>
                    {!log && (
                      <View style={styles.medActions}>
                        <Button title="Taken" size="md" style={{ flex: 1 }} onPress={() => handleLogMedicine(med, 'taken')} />
                        <Button title="Missed" size="md" variant="outline" style={{ flex: 1 }} onPress={() => handleLogMedicine(med, 'missed')} />
                      </View>
                    )}
                  </Card>
                );
              })
            )}
          </>
        )}
      </ScrollView>

      {/* "I ate" Bottom Sheet Modal */}
      <Modal visible={Boolean(ateModal)} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Log Meal</Text>
            <Text style={styles.meta}>Planned: {ateModal?.planned_meal}</Text>
            <Input label="What did you actually eat?" value={actualMeal} onChangeText={setActualMeal} />
            <Input label="Notes (optional)" value={mealNotes} onChangeText={setMealNotes} placeholder="e.g. Smaller portion" />
            <View style={styles.medActions}>
              <Button title="Skipped" variant="outline" onPress={() => handleLogMeal('skipped')} style={{ flex: 1 }} />
              <Button title="Save Eaten" onPress={() => handleLogMeal('eaten')} style={{ flex: 1 }} />
            </View>
            <TouchableOpacity onPress={() => setAteModal(null)} style={{ marginTop: 12, alignItems: 'center' }}>
              <Text style={{ color: COLORS.textSecondary, fontWeight: '600' }}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Add Meal Modal */}
      <Modal visible={addMealModal} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Add Planned Meal</Text>
            <Input label="Meal Name" value={newMealName} onChangeText={setNewMealName} placeholder="e.g. Oats & Almonds" />
            <Input label="Scheduled Time (HH:MM)" value={newMealTime} onChangeText={setNewMealTime} placeholder="08:30" />
            <View style={styles.medActions}>
              <Button title="Cancel" variant="outline" onPress={() => setAddMealModal(false)} style={{ flex: 1 }} />
              <Button title="Save" onPress={handleAddMeal} style={{ flex: 1 }} />
            </View>
          </View>
        </View>
      </Modal>

      {/* Add Medicine Modal */}
      <Modal visible={addMedModal} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Add Medicine</Text>
            <Input label="Medicine Name" value={medName} onChangeText={setMedName} placeholder="e.g. Metformin" />
            <Input label="Prescribed Dosage" value={medDosage} onChangeText={setMedDosage} placeholder="e.g. 500mg" />
            <Input label="Scheduled Time (HH:MM)" value={medTime} onChangeText={setMedTime} placeholder="08:00" />
            <Input label="Instructions (optional)" value={medInstructions} onChangeText={setMedInstructions} placeholder="e.g. Before breakfast" />
            <View style={styles.medActions}>
              <Button title="Cancel" variant="outline" onPress={() => setAddMedModal(false)} style={{ flex: 1 }} />
              <Button title="Save" onPress={handleAddMedicine} style={{ flex: 1 }} />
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
  itemCard: { marginBottom: SPACING.sm },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  itemTitle: { fontSize: 17, fontWeight: '700', color: COLORS.textPrimary, marginTop: 6 },
  completedText: { fontSize: 13, fontWeight: '600', color: COLORS.success, marginTop: 4 },
  meta: { fontSize: 14, color: COLORS.textSecondary, marginTop: 4, marginBottom: 8 },
  medActions: { flexDirection: 'row', gap: 10, marginTop: 8 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
  modalContent: { backgroundColor: COLORS.white, borderTopLeftRadius: RADII.xl, borderTopRightRadius: RADII.xl, padding: SPACING.lg },
  modalTitle: { ...TYPOGRAPHY.patient.h2, color: COLORS.textPrimary, marginBottom: SPACING.sm },
});
