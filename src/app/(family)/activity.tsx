import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, ScrollView, StyleSheet, TouchableOpacity, TextInput } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { format } from 'date-fns';
import { COLORS, RADII, SPACING, TYPOGRAPHY } from '../../constants/theme';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import { Card, EmptyState } from '../../components/UI';
import { ActivityItem, ReactionEmoji } from '../../types/sugarcare';

const REACTIONS: ReactionEmoji[] = ['❤️', '👏', '👍', '💚', '🎉'];

export default function FamilyActivityScreen() {
  const { profile } = useAuth();
  const [activities, setActivities] = useState<ActivityItem[]>([]);
  const [commentText, setCommentText] = useState<Record<string, string>>({});

  const loadActivities = useCallback(async () => {
    if (!profile) return;
    const { data } = await supabase
      .from('activities')
      .select('*, actor:profiles!activities_actor_id_fkey(*)')
      .order('created_at', { ascending: false })
      .limit(30);
    setActivities((data as any[]) ?? []);
  }, [profile]);

  useEffect(() => {
    loadActivities();
  }, [loadActivities]);

  const sendReaction = async (activityId: string, emoji: ReactionEmoji) => {
    if (!profile) return;
    await supabase.from('reactions').upsert({
      target_type: 'activity',
      target_id: activityId,
      user_id: profile.id,
      emoji,
    });
  };

  const sendComment = async (act: ActivityItem) => {
    if (!profile) return;
    const text = (commentText[act.id] || '').trim();
    if (!text) return;
    await supabase.from('comments').insert({
      activity_id: act.id,
      patient_id: act.patient_id,
      author_id: profile.id,
      content: text,
    });
    setCommentText((prev) => ({ ...prev, [act.id]: '' }));
  };

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.title}>Family Activity</Text>

        {activities.length === 0 ? (
          <EmptyState
            title="No activity yet"
            description="When your loved one logs meals, medicines, or readings, you can react and cheer them on here."
          />
        ) : (
          activities.map((act) => (
            <Card key={act.id} style={styles.card}>
              <Text style={styles.actor}>{act.actor?.display_name || 'Patient'}</Text>
              <Text style={styles.actTitle}>{act.title}</Text>
              {act.subtitle ? <Text style={styles.actSub}>{act.subtitle}</Text> : null}
              <Text style={styles.time}>{format(new Date(act.created_at), 'MMM d, h:mm a')}</Text>

              <View style={styles.reactionRow}>
                {REACTIONS.map((emoji) => (
                  <TouchableOpacity key={emoji} style={styles.emojiBtn} onPress={() => sendReaction(act.id, emoji)}>
                    <Text style={styles.emoji}>{emoji}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <View style={styles.commentRow}>
                <TextInput
                  style={styles.commentInput}
                  value={commentText[act.id] || ''}
                  onChangeText={(t) => setCommentText((prev) => ({ ...prev, [act.id]: t }))}
                  placeholder="Write an encouraging comment..."
                  placeholderTextColor={COLORS.textSecondary}
                />
                <TouchableOpacity style={styles.sendBtn} onPress={() => sendComment(act)}>
                  <Text style={styles.sendText}>Post</Text>
                </TouchableOpacity>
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
  card: { marginBottom: SPACING.md },
  actor: { fontSize: 13, fontWeight: '700', color: COLORS.primary },
  actTitle: { fontSize: 16, fontWeight: '700', color: COLORS.textPrimary, marginTop: 4 },
  actSub: { fontSize: 14, color: COLORS.textSecondary, marginTop: 2 },
  time: { fontSize: 12, color: COLORS.textSecondary, marginTop: 4 },
  reactionRow: { flexDirection: 'row', gap: 8, marginTop: 10 },
  emojiBtn: { padding: 6, backgroundColor: COLORS.background, borderRadius: RADII.full },
  emoji: { fontSize: 18 },
  commentRow: { flexDirection: 'row', gap: 8, marginTop: 10 },
  commentInput: {
    flex: 1,
    backgroundColor: COLORS.background,
    borderRadius: RADII.md,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 14,
    color: COLORS.textPrimary,
  },
  sendBtn: { backgroundColor: COLORS.primary, borderRadius: RADII.md, paddingHorizontal: 14, justifyContent: 'center' },
  sendText: { color: COLORS.white, fontWeight: '600', fontSize: 14 },
});
