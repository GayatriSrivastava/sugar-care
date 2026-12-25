import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { format } from 'date-fns';
import { COLORS, RADII, SPACING, TYPOGRAPHY } from '../../constants/theme';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import { Card, EmptyState } from '../../components/UI';
import { Conversation, MessageItem } from '../../types/sugarcare';

export default function MessagesScreen() {
  const { profile } = useAuth();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConvo, setActiveConvo] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<MessageItem[]>([]);
  const [draft, setDraft] = useState('');

  const loadConversations = useCallback(async () => {
    if (!profile) return;
    const { data } = await supabase
      .from('conversations')
      .select('*, conversation_members!inner(user_id)')
      .eq('conversation_members.user_id', profile.id)
      .order('created_at', { ascending: false });
    setConversations((data as Conversation[]) ?? []);
  }, [profile]);

  const loadMessages = useCallback(async (convoId: string) => {
    const { data } = await supabase
      .from('messages')
      .select('*, sender:profiles!messages_sender_id_fkey(*)')
      .eq('conversation_id', convoId)
      .order('created_at', { ascending: true });
    setMessages((data as MessageItem[]) ?? []);
  }, []);

  useEffect(() => {
    loadConversations();
  }, [loadConversations]);

  useEffect(() => {
    if (!activeConvo) return;
    loadMessages(activeConvo.id);

    const channel = supabase
      .channel(`messages:${activeConvo.id}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'messages', filter: `conversation_id=eq.${activeConvo.id}` },
        () => loadMessages(activeConvo.id)
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [activeConvo, loadMessages]);

  const sendMessage = async () => {
    if (!profile || !activeConvo || !draft.trim()) return;
    const content = draft.trim();
    setDraft('');
    await supabase.from('messages').insert({
      conversation_id: activeConvo.id,
      sender_id: profile.id,
      content,
    });
  };

  if (activeConvo) {
    return (
      <SafeAreaView style={styles.safe}>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={styles.chatHeader}>
            <TouchableOpacity onPress={() => setActiveConvo(null)}>
              <Text style={styles.backText}>← Back</Text>
            </TouchableOpacity>
            <Text style={styles.chatTitle}>{activeConvo.name || 'Conversation'}</Text>
          </View>

          <FlatList
            data={messages}
            keyExtractor={(item) => item.id}
            contentContainerStyle={{ padding: SPACING.md }}
            renderItem={({ item }) => {
              const isMe = item.sender_id === profile?.id;
              return (
                <View style={[styles.bubble, isMe ? styles.bubbleMe : styles.bubbleOther]}>
                  {!isMe && (
                    <Text style={styles.senderName}>{item.sender?.display_name || 'Family'}</Text>
                  )}
                  <Text style={[styles.bubbleText, isMe && { color: COLORS.white }]}>
                    {item.is_deleted ? 'Message deleted' : item.content}
                  </Text>
                  <Text style={[styles.timeText, isMe && { color: COLORS.primaryLight }]}>
                    {format(new Date(item.created_at), 'h:mm a')}
                  </Text>
                </View>
              );
            }}
          />

          <View style={styles.inputBar}>
            <TextInput
              style={styles.chatInput}
              value={draft}
              onChangeText={setDraft}
              placeholder="Write a message..."
              placeholderTextColor={COLORS.textSecondary}
            />
            <TouchableOpacity style={styles.sendBtn} onPress={sendMessage}>
              <Text style={styles.sendText}>Send</Text>
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.container}>
        <Text style={styles.title}>Messages</Text>
        {conversations.length === 0 ? (
          <EmptyState
            title="No conversations yet"
            description="Once connected with family, your 1-on-1 and group chats will appear here."
          />
        ) : (
          <FlatList
            data={conversations}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => (
              <Card style={{ marginBottom: SPACING.sm }} onPress={() => setActiveConvo(item)}>
                <Text style={styles.convoName}>{item.name || (item.type === 'group' ? 'Family Group' : 'Direct Chat')}</Text>
                <Text style={styles.convoMeta}>{item.type === 'group' ? 'Group Chat' : 'Direct Message'}</Text>
              </Card>
            )}
          />
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.background },
  container: { flex: 1, padding: SPACING.md },
  title: { ...TYPOGRAPHY.patient.h1, color: COLORS.textPrimary, marginBottom: SPACING.md },
  convoName: { fontSize: 17, fontWeight: '700', color: COLORS.textPrimary },
  convoMeta: { fontSize: 13, color: COLORS.textSecondary, marginTop: 2 },
  chatHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: SPACING.md,
    backgroundColor: COLORS.white,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    gap: 12,
  },
  backText: { fontSize: 16, fontWeight: '600', color: COLORS.primary },
  chatTitle: { fontSize: 18, fontWeight: '700', color: COLORS.textPrimary },
  bubble: {
    maxWidth: '80%',
    padding: 12,
    borderRadius: RADII.lg,
    marginBottom: 8,
  },
  bubbleMe: { backgroundColor: COLORS.primary, alignSelf: 'flex-end' },
  bubbleOther: { backgroundColor: COLORS.white, alignSelf: 'flex-start', borderWidth: 1, borderColor: COLORS.border },
  senderName: { fontSize: 12, fontWeight: '700', color: COLORS.primary, marginBottom: 2 },
  bubbleText: { fontSize: 15, color: COLORS.textPrimary },
  timeText: { fontSize: 11, color: COLORS.textSecondary, marginTop: 4, alignSelf: 'flex-end' },
  inputBar: {
    flexDirection: 'row',
    padding: SPACING.sm,
    backgroundColor: COLORS.white,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    gap: 8,
  },
  chatInput: {
    flex: 1,
    backgroundColor: COLORS.background,
    borderRadius: RADII.full,
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontSize: 15,
    color: COLORS.textPrimary,
  },
  sendBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: RADII.full,
    paddingHorizontal: 18,
    justifyContent: 'center',
  },
  sendText: { color: COLORS.white, fontWeight: '700', fontSize: 15 },
});
