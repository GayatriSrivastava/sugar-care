import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, ScrollView, StyleSheet, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { COLORS, SPACING, TYPOGRAPHY } from '../../constants/theme';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import { Card, Button, Input, EmptyState } from '../../components/UI';
import { Conversation } from '../../types/sugarcare';

export default function FamilyGroupsScreen() {
  const { profile } = useAuth();
  const [groups, setGroups] = useState<Conversation[]>([]);
  const [groupName, setGroupName] = useState('');
  const [creating, setCreating] = useState(false);

  const loadGroups = useCallback(async () => {
    if (!profile) return;
    const { data } = await supabase
      .from('conversations')
      .select('*, conversation_members!inner(user_id)')
      .eq('type', 'group')
      .eq('conversation_members.user_id', profile.id)
      .order('created_at', { ascending: false });
    setGroups((data as Conversation[]) ?? []);
  }, [profile]);

  useEffect(() => {
    loadGroups();
  }, [loadGroups]);

  const createGroup = async () => {
    if (!profile || !groupName.trim()) return;
    setCreating(true);
    const { data: convo, error } = await supabase
      .from('conversations')
      .insert({
        type: 'group',
        name: groupName.trim(),
        created_by: profile.id,
      })
      .select()
      .single();

    if (error) {
      Alert.alert('Error', error.message);
    } else if (convo) {
      await supabase.from('conversation_members').insert({
        conversation_id: convo.id,
        user_id: profile.id,
        role: 'admin',
      });
      setGroupName('');
      loadGroups();
    }
    setCreating(false);
  };

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.title}>Family Groups</Text>

        <Card style={styles.createCard}>
          <Input
            label="Create a Family Group"
            value={groupName}
            onChangeText={setGroupName}
            placeholder="e.g. Our Family ❤️"
          />
          <Button title="Create Group" onPress={createGroup} loading={creating} size="md" />
        </Card>

        {groups.length === 0 ? (
          <EmptyState
            title="No family groups yet"
            description="Create a group to chat together and support your loved one."
          />
        ) : (
          groups.map((g) => (
            <Card key={g.id} style={styles.groupCard}>
              <Text style={styles.groupName}>{g.name || 'Family Group'}</Text>
              <Text style={styles.meta}>Group Chat</Text>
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
  createCard: { marginBottom: SPACING.md },
  groupCard: { marginBottom: SPACING.sm },
  groupName: { fontSize: 17, fontWeight: '700', color: COLORS.textPrimary },
  meta: { fontSize: 13, color: COLORS.textSecondary, marginTop: 2 },
});
