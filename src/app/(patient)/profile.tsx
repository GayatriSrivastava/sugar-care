import React from 'react';
import { View, Text, ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { COLORS, SPACING, TYPOGRAPHY } from '../../constants/theme';
import { useAuth } from '../../contexts/AuthContext';
import { Card, Button, Badge } from '../../components/UI';

export default function PatientProfileScreen() {
  const { profile, signOut } = useAuth();

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.title}>Profile</Text>

        <Card style={styles.card}>
          <Badge label={profile?.role === 'patient' ? 'Patient Account' : 'Family Account'} tone="primary" />
          <Text style={styles.name}>{profile?.display_name}</Text>
          <Text style={styles.meta}>@{profile?.username}</Text>
          <Text style={styles.meta}>SugarCare ID: {profile?.sugarcare_id}</Text>
          <Text style={styles.meta}>Email: {profile?.email}</Text>
        </Card>

        <Button title="Sign Out" variant="danger" onPress={signOut} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.background },
  container: { padding: SPACING.md, paddingBottom: SPACING.xxl },
  title: { ...TYPOGRAPHY.patient.h1, color: COLORS.textPrimary, marginBottom: SPACING.md },
  card: { marginBottom: SPACING.lg, gap: 6 },
  name: { fontSize: 22, fontWeight: '700', color: COLORS.textPrimary, marginTop: 6 },
  meta: { fontSize: 15, color: COLORS.textSecondary },
});
