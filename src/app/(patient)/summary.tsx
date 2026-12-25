import React, { useState } from 'react';
import { View, Text, ScrollView, StyleSheet, TouchableOpacity, Platform, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { format, subDays } from 'date-fns';
import { COLORS, RADII, SPACING, TYPOGRAPHY } from '../../constants/theme';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import { Card, Button } from '../../components/UI';

export default function DoctorVisitSummaryScreen() {
  const { profile } = useAuth();
  const router = useRouter();
  const [days, setDays] = useState<7 | 30>(30);
  const [generating, setGenerating] = useState(false);

  const generateReport = async () => {
    if (!profile) return;
    setGenerating(true);
    const since = subDays(new Date(), days).toISOString();

    const [gRes, bpRes, mRes, medRes] = await Promise.all([
      supabase.from('glucose_readings').select('*').eq('patient_id', profile.id).gte('measured_at', since).order('measured_at', { ascending: false }),
      supabase.from('blood_pressure_readings').select('*').eq('patient_id', profile.id).gte('measured_at', since).order('measured_at', { ascending: false }),
      supabase.from('meal_logs').select('*').eq('patient_id', profile.id).gte('scheduled_for', since).order('scheduled_for', { ascending: false }),
      supabase.from('medicine_logs').select('*').eq('patient_id', profile.id).gte('scheduled_for', since).order('scheduled_for', { ascending: false }),
    ]);

    const glucose = gRes.data ?? [];
    const bp = bpRes.data ?? [];
    const meals = mRes.data ?? [];
    const meds = medRes.data ?? [];

    const html = `
      <html>
        <head>
          <title>SugarCare Doctor Visit Summary</title>
          <style>
            body { font-family: Arial, sans-serif; padding: 24px; color: #233431; }
            h1 { color: #176B62; }
            table { width: 100%; border-collapse: collapse; margin-bottom: 20px; }
            th, td { border: 1px solid #E3EAE6; padding: 8px; text-align: left; font-size: 13px; }
            th { background: #F6F8F7; }
            .note { font-size: 12px; color: #71817C; margin-top: 24px; }
          </style>
        </head>
        <body>
          <h1>SugarCare — Doctor Visit Summary</h1>
          <p><strong>Patient:</strong> ${profile.display_name} (@${profile.username} • ${profile.sugarcare_id})</p>
          <p><strong>Period:</strong> Last ${days} days • <strong>Generated:</strong> ${format(new Date(), 'MMM d, yyyy h:mm a')}</p>

          <h2>Blood Glucose Readings (${glucose.length})</h2>
          ${glucose.length === 0 ? '<p>No glucose readings recorded in this period.</p>' : `
            <table>
              <tr><th>Date & Time</th><th>Value</th><th>Type</th><th>Notes</th></tr>
              ${glucose.map((g: any) => `<tr><td>${format(new Date(g.measured_at), 'MMM d, yyyy h:mm a')}</td><td>${g.value_mg_dl} mg/dL</td><td>${g.reading_type}</td><td>${g.notes || '-'}</td></tr>`).join('')}
            </table>
          `}

          <h2>Blood Pressure Readings (${bp.length})</h2>
          ${bp.length === 0 ? '<p>No blood pressure readings recorded in this period.</p>' : `
            <table>
              <tr><th>Date & Time</th><th>Systolic/Diastolic</th><th>Pulse</th><th>Notes</th></tr>
              ${bp.map((b: any) => `<tr><td>${format(new Date(b.measured_at), 'MMM d, yyyy h:mm a')}</td><td>${b.systolic}/${b.diastolic} mmHg</td><td>${b.pulse || '-'}</td><td>${b.notes || '-'}</td></tr>`).join('')}
            </table>
          `}

          <h2>Meal & Medicine Logs</h2>
          <p>Meals logged: ${meals.length} • Medicine doses logged: ${meds.length}</p>

          <p class="note">Disclaimer: This summary is a record of patient-entered data and does not constitute a medical diagnosis.</p>
        </body>
      </html>
    `;

    if (Platform.OS === 'web') {
      const win = window.open('', '_blank');
      if (win) {
        win.document.write(html);
        win.document.close();
        win.print();
      }
    } else {
      Alert.alert('Report Ready', 'Summary generated. Use Print/PDF on web or expo-print on native.');
    }
    setGenerating(false);
  };

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.container}>
        <TouchableOpacity onPress={() => (router.canGoBack() ? router.back() : router.replace('/(patient)/profile'))}>
          <Text style={styles.backText}>← Back</Text>
        </TouchableOpacity>
        <Text style={styles.title}>Doctor Visit Summary</Text>
        <Text style={styles.subtitle}>
          Generate a printable PDF summary of your real glucose, blood pressure, meal, and medicine records.
        </Text>

        <Card style={styles.card}>
          <Text style={styles.label}>Select Reporting Period</Text>
          <View style={styles.row}>
            <TouchableOpacity style={[styles.chip, days === 7 && styles.chipActive]} onPress={() => setDays(7)}>
              <Text style={[styles.chipText, days === 7 && styles.chipTextActive]}>Last 7 Days</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.chip, days === 30 && styles.chipActive]} onPress={() => setDays(30)}>
              <Text style={[styles.chipText, days === 30 && styles.chipTextActive]}>Last 30 Days</Text>
            </TouchableOpacity>
          </View>
          <Button title="Generate Printable PDF" onPress={generateReport} loading={generating} />
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.background },
  container: { padding: SPACING.md, paddingBottom: SPACING.xxl },
  backText: { fontSize: 16, fontWeight: '600', color: COLORS.primary, marginBottom: 8 },
  title: { ...TYPOGRAPHY.patient.h1, color: COLORS.textPrimary },
  subtitle: { ...TYPOGRAPHY.patient.body, color: COLORS.textSecondary, marginTop: 4, marginBottom: SPACING.lg },
  card: { gap: 12 },
  label: { fontSize: 15, fontWeight: '700', color: COLORS.textPrimary },
  row: { flexDirection: 'row', gap: 10 },
  chip: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: RADII.full, backgroundColor: COLORS.background, borderWidth: 1, borderColor: COLORS.border },
  chipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  chipText: { fontSize: 14, fontWeight: '600', color: COLORS.textSecondary },
  chipTextActive: { color: COLORS.white },
});
