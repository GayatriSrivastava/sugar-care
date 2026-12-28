import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, ScrollView, StyleSheet, TouchableOpacity, Alert, Platform, Linking } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { format } from 'date-fns';
import { COLORS, RADII, SPACING, TYPOGRAPHY } from '../../constants/theme';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import { Card, Button, Input, Badge, EmptyState } from '../../components/UI';

const CATEGORIES = [
  'Laboratory Reports',
  'Prescriptions',
  'Doctor Visits',
  'Blood Sugar Reports',
  'Blood Pressure Reports',
  'Other Documents',
] as const;

interface MedicalDoc {
  id: string;
  patient_id: string;
  title: string;
  category: string;
  report_date: string;
  description: string | null;
  file_path: string;
  file_type: string;
  created_at: string;
}

export default function MedicalDocumentsScreen() {
  const { profile } = useAuth();
  const router = useRouter();
  const [docs, setDocs] = useState<MedicalDoc[]>([]);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<string>(CATEGORIES[0]);
  const [reportDate, setReportDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [uploading, setUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadDocs = useCallback(async () => {
    if (!profile) return;
    const { data } = await supabase
      .from('medical_documents')
      .select('*')
      .eq('patient_id', profile.id)
      .eq('is_archived', false)
      .order('report_date', { ascending: false });
    setDocs((data as MedicalDoc[]) ?? []);
  }, [profile]);

  useEffect(() => {
    loadDocs();
  }, [loadDocs]);

  const handleWebUpload = async () => {
    setErrorMsg(null);
    if (!profile) {
      setErrorMsg('Please sign in to upload documents.');
      return;
    }
    if (Platform.OS !== 'web') {
      Alert.alert('Mobile Upload', 'Use expo-document-picker on native builds.');
      return;
    }
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*,application/pdf';
    input.style.display = 'none';
    document.body.appendChild(input);

    input.onchange = async (e: any) => {
      const file = e.target?.files?.[0];
      document.body.removeChild(input);
      if (!file) return;

      const docTitle = title.trim() || file.name.replace(/\.[^/.]+$/, '');
      setUploading(true);
      const ext = file.name.split('.').pop() || 'pdf';
      const filePath = `${profile.id}/${Date.now()}.${ext}`;

      const { error: uploadErr } = await supabase.storage
        .from('medical-documents')
        .upload(filePath, file, { contentType: file.type });

      if (uploadErr) {
        setErrorMsg(`Upload failed: ${uploadErr.message}`);
      } else {
        const { error: dbErr } = await supabase.from('medical_documents').insert({
          patient_id: profile.id,
          uploaded_by: profile.id,
          title: docTitle,
          category,
          report_date: reportDate,
          file_path: filePath,
          file_type: file.type || ext,
          file_size: file.size,
        });
        if (dbErr) {
          setErrorMsg(`Saved file but database insert failed: ${dbErr.message}`);
        } else {
          setTitle('');
          await loadDocs();
        }
      }
      setUploading(false);
    };
    input.click();
  };

  const handleView = async (doc: MedicalDoc) => {
    const { data, error } = await supabase.storage
      .from('medical-documents')
      .createSignedUrl(doc.file_path, 300);
    if (error || !data?.signedUrl) {
      Alert.alert('Error', error?.message || 'Could not generate signed URL.');
      return;
    }
    Linking.openURL(data.signedUrl);
  };

  const handleDelete = (doc: MedicalDoc) => {
    Alert.alert('Delete Document', `Delete "${doc.title}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await supabase.storage.from('medical-documents').remove([doc.file_path]);
          await supabase.from('medical_documents').delete().eq('id', doc.id);
          loadDocs();
        },
      },
    ]);
  };

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.container}>
        <TouchableOpacity onPress={() => (router.canGoBack() ? router.back() : router.replace('/(patient)/profile'))}>
          <Text style={styles.backText}>← Back</Text>
        </TouchableOpacity>
        <Text style={styles.title}>Medical Documents</Text>

        <Card style={styles.uploadCard}>
          <Input label="Document Title" value={title} onChangeText={setTitle} placeholder="e.g. HbA1c Lab Report" />
          <Input label="Report Date (YYYY-MM-DD)" value={reportDate} onChangeText={setReportDate} />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: SPACING.md }}>
            {CATEGORIES.map((cat) => (
              <TouchableOpacity
                key={cat}
                style={[styles.chip, category === cat && styles.chipActive]}
                onPress={() => setCategory(cat)}
              >
                <Text style={[styles.chipText, category === cat && styles.chipTextActive]}>{cat}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
          {errorMsg ? (
            <Text style={{ color: COLORS.danger, fontSize: 14, marginBottom: 8 }}>{errorMsg}</Text>
          ) : null}
          <Button title="Upload Image or PDF" onPress={handleWebUpload} loading={uploading} size="md" />
        </Card>

        {docs.length === 0 ? (
          <EmptyState title="No documents uploaded" description="Upload lab reports, prescriptions, or doctor notes." />
        ) : (
          docs.map((d) => (
            <Card key={d.id} style={styles.docCard}>
              <Badge label={d.category} tone="primary" />
              <Text style={styles.docTitle}>{d.title}</Text>
              <Text style={styles.meta}>Report Date: {d.report_date}</Text>
              <View style={styles.actions}>
                <Button title="View / Download" size="md" style={{ flex: 1 }} onPress={() => handleView(d)} />
                <Button title="Delete" size="md" variant="danger" onPress={() => handleDelete(d)} />
              </View>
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
  backText: { fontSize: 16, fontWeight: '600', color: COLORS.primary, marginBottom: 8 },
  title: { ...TYPOGRAPHY.patient.h1, color: COLORS.textPrimary, marginBottom: SPACING.md },
  uploadCard: { marginBottom: SPACING.md },
  chip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: RADII.full, backgroundColor: COLORS.background, borderWidth: 1, borderColor: COLORS.border, marginRight: 8 },
  chipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  chipText: { fontSize: 13, fontWeight: '600', color: COLORS.textSecondary },
  chipTextActive: { color: COLORS.white },
  docCard: { marginBottom: SPACING.sm },
  docTitle: { fontSize: 17, fontWeight: '700', color: COLORS.textPrimary, marginTop: 6 },
  meta: { fontSize: 13, color: COLORS.textSecondary, marginTop: 2, marginBottom: 8 },
  actions: { flexDirection: 'row', gap: 10 },
});
