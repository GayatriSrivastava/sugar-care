import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, ScrollView, StyleSheet, Switch, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { COLORS, SPACING, TYPOGRAPHY } from '../../constants/theme';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import { Card, Button, Badge, EmptyState } from '../../components/UI';
import { ConnectionRequest, FamilyMembership } from '../../types/sugarcare';

export default function PatientFamilyScreen() {
  const { profile } = useAuth();
  const [requests, setRequests] = useState<ConnectionRequest[]>([]);
  const [members, setMembers] = useState<FamilyMembership[]>([]);

  const loadConnections = useCallback(async () => {
    if (!profile) return;
    const [reqRes, memRes] = await Promise.all([
      supabase
        .from('connection_requests')
        .select('*, family_member:profiles!connection_requests_family_member_id_fkey(*)')
        .eq('patient_id', profile.id)
        .eq('status', 'pending'),
      supabase
        .from('family_memberships')
        .select('*, family_member:profiles!family_memberships_family_member_id_fkey(*), permissions:patient_permissions(*)')
        .eq('patient_id', profile.id)
        .eq('status', 'active'),
    ]);
    setRequests((reqRes.data as any[]) ?? []);
    setMembers((memRes.data as any[]) ?? []);
  }, [profile]);

  useEffect(() => {
    loadConnections();
  }, [loadConnections]);

  const handleRespond = async (req: ConnectionRequest, accept: boolean) => {
    if (!profile) return;
    await supabase
      .from('connection_requests')
      .update({ status: accept ? 'accepted' : 'rejected', responded_at: new Date().toISOString() })
      .eq('id', req.id);

    if (accept) {
      const { data: mem } = await supabase
        .from('family_memberships')
        .upsert({
          patient_id: profile.id,
          family_member_id: req.family_member_id,
          status: 'active',
        })
        .select()
        .single();

      if (mem) {
        await supabase.from('patient_permissions').upsert({
          membership_id: mem.id,
          patient_id: profile.id,
          family_member_id: req.family_member_id,
        });
      }
    }
    loadConnections();
  };

  const togglePerm = async (membershipId: string, field: string, val: boolean) => {
    await supabase.from('patient_permissions').update({ [field]: val }).eq('membership_id', membershipId);
    loadConnections();
  };

  const revokeMember = (membershipId: string, name: string) => {
    Alert.alert('Revoke Access', `Remove ${name}'s access to your health records?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Revoke',
        style: 'destructive',
        onPress: async () => {
          await supabase
            .from('family_memberships')
            .update({ status: 'revoked', revoked_at: new Date().toISOString() })
            .eq('id', membershipId);
          loadConnections();
        },
      },
    ]);
  };

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.title}>Family Connections</Text>

        <Card style={styles.idCard}>
          <Text style={styles.idLabel}>Your SugarCare ID</Text>
          <Text style={styles.idValue}>{profile?.sugarcare_id}</Text>
          <Text style={styles.idSub}>Username: @{profile?.username}</Text>
        </Card>

        {requests.length > 0 && (
          <>
            <Text style={styles.sectionTitle}>Pending Requests</Text>
            {requests.map((r) => (
              <Card key={r.id} style={styles.card}>
                <Text style={styles.name}>{r.family_member?.display_name || 'Family Member'}</Text>
                <Text style={styles.meta}>@{r.family_member?.username}</Text>
                <View style={styles.btnRow}>
                  <Button title="Accept" size="md" style={{ flex: 1 }} onPress={() => handleRespond(r, true)} />
                  <Button title="Decline" size="md" variant="outline" style={{ flex: 1 }} onPress={() => handleRespond(r, false)} />
                </View>
              </Card>
            ))}
          </>
        )}

        <Text style={styles.sectionTitle}>Connected Family ({members.length})</Text>
        {members.length === 0 ? (
          <EmptyState
            title="No family connected yet"
            description="Share your SugarCare ID with family members so they can send a connection request."
          />
        ) : (
          members.map((m) => {
            const p: any = Array.isArray(m.permissions) ? m.permissions[0] : m.permissions;
            return (
              <Card key={m.id} style={styles.card}>
                <View style={styles.rowBetween}>
                  <View>
                    <Text style={styles.name}>{m.family_member?.display_name}</Text>
                    <Text style={styles.meta}>@{m.family_member?.username}</Text>
                  </View>
                  <Badge label="Active" tone="success" />
                </View>

                {p && (
                  <View style={styles.permList}>
                    {[
                      ['can_view_glucose', 'View Glucose'],
                      ['can_view_bp', 'View Blood Pressure'],
                      ['can_view_meals', 'View Meals'],
                      ['can_view_medicines', 'View Medicines'],
                      ['can_comment', 'Add Comments'],
                      ['can_chat', 'Chat'],
                    ].map(([key, label]) => (
                      <View key={key} style={styles.permRow}>
                        <Text style={styles.permLabel}>{label}</Text>
                        <Switch
                          value={Boolean(p[key])}
                          onValueChange={(v) => togglePerm(m.id, key, v)}
                          trackColor={{ true: COLORS.primary, false: COLORS.border }}
                        />
                      </View>
                    ))}
                  </View>
                )}

                <Button
                  title="Revoke Access"
                  variant="danger"
                  size="md"
                  style={{ marginTop: SPACING.sm }}
                  onPress={() => revokeMember(m.id, m.family_member?.display_name || 'this member')}
                />
              </Card>
            );
          })
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.background },
  container: { padding: SPACING.md, paddingBottom: SPACING.xxl },
  title: { ...TYPOGRAPHY.patient.h1, color: COLORS.textPrimary, marginBottom: SPACING.md },
  idCard: { backgroundColor: COLORS.primary, marginBottom: SPACING.lg },
  idLabel: { color: COLORS.primaryLight, fontSize: 13, fontWeight: '600' },
  idValue: { color: COLORS.white, fontSize: 24, fontWeight: '700', marginTop: 4, letterSpacing: 1 },
  idSub: { color: COLORS.primaryLight, fontSize: 14, marginTop: 4 },
  sectionTitle: { ...TYPOGRAPHY.patient.h2, color: COLORS.textPrimary, marginBottom: SPACING.sm },
  card: { marginBottom: SPACING.md },
  name: { fontSize: 17, fontWeight: '700', color: COLORS.textPrimary },
  meta: { fontSize: 14, color: COLORS.textSecondary, marginTop: 2 },
  btnRow: { flexDirection: 'row', gap: 10, marginTop: SPACING.sm },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  permList: { marginTop: SPACING.md, borderTopWidth: 1, borderTopColor: COLORS.border, paddingTop: SPACING.sm },
  permRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 6 },
  permLabel: { fontSize: 15, color: COLORS.textPrimary },
});
