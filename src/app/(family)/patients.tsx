import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, ScrollView, StyleSheet, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { COLORS, SPACING, TYPOGRAPHY } from '../../constants/theme';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import { Card, Button, Input, Badge, EmptyState } from '../../components/UI';
import { Profile, FamilyMembership } from '../../types/sugarcare';

export default function FamilyPatientsScreen() {
  const { profile } = useAuth();
  const [query, setQuery] = useState('');
  const [foundPatient, setFoundPatient] = useState<Profile | null>(null);
  const [connections, setConnections] = useState<FamilyMembership[]>([]);
  const [searching, setSearching] = useState(false);

  const loadConnections = useCallback(async () => {
    if (!profile) return;
    const { data } = await supabase
      .from('family_memberships')
      .select('*, patient:profiles!family_memberships_patient_id_fkey(*)')
      .eq('family_member_id', profile.id)
      .eq('status', 'active');
    setConnections((data as any[]) ?? []);
  }, [profile]);

  useEffect(() => {
    loadConnections();
  }, [loadConnections]);

  const handleSearch = async () => {
    if (!query.trim()) return;
    setSearching(true);
    const clean = query.trim().replace(/^@/, '');
    const { data } = await supabase
      .from('profiles')
      .select('*')
      .eq('role', 'patient')
      .or(`sugarcare_id.ilike.${clean},username.ilike.${clean},email.ilike.${clean}`)
      .maybeSingle();
    setSearching(false);
    setFoundPatient((data as Profile) ?? null);
    if (!data) {
      Alert.alert('Not Found', 'No patient found with that SugarCare ID or username.');
    }
  };

  const sendRequest = async (patientId: string) => {
    if (!profile) return;
    const { error } = await supabase.from('connection_requests').insert({
      patient_id: patientId,
      family_member_id: profile.id,
      status: 'pending',
    });
    if (error) {
      Alert.alert('Request Status', error.message);
    } else {
      Alert.alert('Request Sent', 'The patient will receive your connection request.');
      setFoundPatient(null);
      setQuery('');
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.title}>Patients</Text>

        <Card style={styles.searchCard}>
          <Input
            label="Connect with a Patient"
            value={query}
            onChangeText={setQuery}
            placeholder="Enter SugarCare ID, username, or email"
            autoCapitalize="none"
          />
          <Button title="Search" onPress={handleSearch} loading={searching} size="md" />
        </Card>

        {foundPatient && (
          <Card style={styles.resultCard}>
            <Text style={styles.name}>{foundPatient.display_name}</Text>
            <Text style={styles.meta}>@{foundPatient.username} • {foundPatient.sugarcare_id}</Text>
            <Button
              title="Send Connection Request"
              onPress={() => sendRequest(foundPatient.id)}
              size="md"
              style={{ marginTop: SPACING.sm }}
            />
          </Card>
        )}

        <Text style={styles.sectionTitle}>Connected Patients ({connections.length})</Text>
        {connections.length === 0 ? (
          <EmptyState
            title="No connected patients"
            description="Search above to send a connection request."
          />
        ) : (
          connections.map((c) => (
            <Card key={c.id} style={styles.resultCard}>
              <View style={styles.rowBetween}>
                <View>
                  <Text style={styles.name}>{c.patient?.display_name}</Text>
                  <Text style={styles.meta}>@{c.patient?.username}</Text>
                </View>
                <Badge label="Connected" tone="success" />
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
  title: { ...TYPOGRAPHY.family.h1, color: COLORS.textPrimary, marginBottom: SPACING.md },
  searchCard: { marginBottom: SPACING.md },
  resultCard: { marginBottom: SPACING.sm },
  sectionTitle: { ...TYPOGRAPHY.family.h2, color: COLORS.textPrimary, marginTop: SPACING.md, marginBottom: SPACING.sm },
  name: { fontSize: 17, fontWeight: '700', color: COLORS.textPrimary },
  meta: { fontSize: 14, color: COLORS.textSecondary, marginTop: 2 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
});
