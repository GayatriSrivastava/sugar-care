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
import { COLORS, RADII, SPACING, TYPOGRAPHY } from '../../constants/theme';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import { Card, Button, Input, Badge, EmptyState } from '../../components/UI';
import { MealPlan, MedicineSchedule, MealCategory } from '../../types/sugarcare';

export default function PatientRoutineScreen() {
  const { profile } = useAuth();
  const [tab, setTab] = useState<'meals' | 'medicines'>('meals');
  const [meals, setMeals] = useState<MealPlan[]>([]);
  const [medicines, setMedicines] = useState<MedicineSchedule[]>([]);

  // "I ate" modal
  const [ateModal, setAteModal] = useState<MealPlan | null>(null);
  const [actualMeal, setActualMeal] = useState('');
  const [mealNotes, setMealNotes] = useState('');

  // Add meal modal
  const [addMealModal, setAddMealModal] = useState(false);
  const [newMealName, setNewMealName] = useState('');
  const [newMealCat, setNewMealCat] = useState<MealCategory>('breakfast');
  const [newMealTime, setNewMealTime] = useState('08:30');

  // Add medicine modal
  const [addMedModal, setAddMedModal] = useState(false);
  const [medName, setMedName] = useState('');
  const [medDosage, setMedDosage] = useState('');
  const [medTime, setMedTime] = useState('08:00');
  const [medInstructions, setMedInstructions] = useState('');

  const loadRoutine = useCallback(async () => {
    if (!profile) return;
    const [mRes, medRes] = await Promise.all([
      supabase.from('meal_plans').select('*').eq('patient_id', profile.id).eq('is_active', true).order('scheduled_time'),
      supabase.from('medicine_schedules').select('*').eq('patient_id', profile.id).eq('is_active', true).order('scheduled_time'),
    ]);
    setMeals((mRes.data as MealPlan[]) ?? []);
    setMedicines((medRes.data as MedicineSchedule[]) ?? []);
  }, [profile]);

  useEffect(() => {
    loadRoutine();
  }, [loadRoutine]);

  const handleLogMeal = async (status: 'eaten' | 'skipped') => {
    if (!profile || !ateModal) return;
    const { error } = await supabase.from('meal_logs').insert({
      patient_id: profile.id,
      meal_plan_id: ateModal.id,
      category: ateModal.category,
      planned_meal: ateModal.planned_meal,
      actual_meal: status === 'skipped' ? 'Skipped' : actualMeal.trim() || ateModal.planned_meal,
      scheduled_for: new Date().toISOString(),
      completed_at: status === 'eaten' ? new Date().toISOString() : null,
      status,
      notes: mealNotes.trim() || null,
    });
    if (error) Alert.alert('Error', error.message);
    else {
      await supabase.from('activities').insert({
        patient_id: profile.id,
        actor_id: profile.id,
        activity_type: 'meal',
        title: status === 'eaten' ? `Completed ${ateModal.category.replace('_', ' ')}` : `Skipped ${ateModal.category.replace('_', ' ')}`,
        subtitle: status === 'eaten' ? `Ate: ${actualMeal.trim() || ateModal.planned_meal}` : null,
      });
      setAteModal(null);
      setMealNotes('');
    }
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
    if (!profile) return;
    const { error } = await supabase.from('medicine_logs').insert({
      patient_id: profile.id,
      medicine_schedule_id: med.id,
      medicine_name: med.name,
      dosage: med.dosage,
      scheduled_for: new Date().toISOString(),
      status,
      taken_at: status === 'taken' ? new Date().toISOString() : null,
    });
    if (error) Alert.alert('Error', error.message);
    else {
      await supabase.from('activities').insert({
        patient_id: profile.id,
        actor_id: profile.id,
        activity_type: 'medicine',
        title: `${med.name} marked as ${status}`,
        subtitle: med.dosage,
      });
      Alert.alert('Saved', `${med.name} marked as ${status}.`);
    }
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
              meals.map((m) => (
                <Card key={m.id} style={styles.itemCard}>
                  <View style={styles.rowBetween}>
                    <View style={{ flex: 1 }}>
                      <Badge label={`${m.category.replace('_', ' ')} • ${m.scheduled_time}`} tone="primary" />
                      <Text style={styles.itemTitle}>{m.planned_meal}</Text>
                    </View>
                    <Button
                      title="I ate"
                      size="md"
                      onPress={() => {
                        setAteModal(m);
                        setActualMeal(m.planned_meal);
                      }}
                    />
                  </View>
                </Card>
              ))
            )}
          </>
        ) : (
          <>
            <Button title="Add Medicine" onPress={() => setAddMedModal(true)} size="md" style={{ marginBottom: SPACING.md }} />
            {medicines.length === 0 ? (
              <EmptyState title="No medicines scheduled" description="Add your prescribed medicines to track daily doses." />
            ) : (
              medicines.map((med) => (
                <Card key={med.id} style={styles.itemCard}>
                  <Text style={styles.itemTitle}>{med.name} ({med.dosage})</Text>
                  <Text style={styles.meta}>Scheduled at {med.scheduled_time}{med.instructions ? ` • ${med.instructions}` : ''}</Text>
                  <View style={styles.medActions}>
                    <Button title="Taken" size="md" style={{ flex: 1 }} onPress={() => handleLogMedicine(med, 'taken')} />
                    <Button title="Missed" size="md" variant="outline" style={{ flex: 1 }} onPress={() => handleLogMedicine(med, 'missed')} />
                  </View>
                </Card>
              ))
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
  meta: { fontSize: 14, color: COLORS.textSecondary, marginTop: 4, marginBottom: 8 },
  medActions: { flexDirection: 'row', gap: 10, marginTop: 8 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
  modalContent: { backgroundColor: COLORS.white, borderTopLeftRadius: RADII.xl, borderTopRightRadius: RADII.xl, padding: SPACING.lg },
  modalTitle: { ...TYPOGRAPHY.patient.h2, color: COLORS.textPrimary, marginBottom: SPACING.sm },
});
