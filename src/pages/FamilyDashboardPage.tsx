import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { format } from 'date-fns';
import {
  Users,
  Heart,
  Send,
  Trash2,
  Activity,
  UserPlus,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import type { ActivityLog, FamilyComment } from '../types/database';

export const FamilyDashboardPage: React.FC = () => {
  const { user, activePatientId, activePatientProfile } = useAuth();
  const [activities, setActivities] = useState<ActivityLog[]>([]);
  const [comments, setComments] = useState<FamilyComment[]>([]);
  const [newComment, setNewComment] = useState('');
  const [loading, setLoading] = useState(true);

  const loadFamilyData = useCallback(async () => {
    if (!activePatientId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const [aRes, cRes] = await Promise.all([
      supabase
        .from('activity_logs')
        .select('*')
        .eq('patient_id', activePatientId)
        .order('occurred_at', { ascending: false })
        .limit(20),
      supabase
        .from('family_comments')
        .select('*, author:profiles!family_comments_author_id_fkey(full_name)')
        .eq('patient_id', activePatientId)
        .order('created_at', { ascending: false }),
    ]);
    setActivities((aRes.data || []) as ActivityLog[]);
    setComments((cRes.data || []) as FamilyComment[]);
    setLoading(false);
  }, [activePatientId]);

  useEffect(() => {
    loadFamilyData();
  }, [loadFamilyData]);

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePatientId || !user || !newComment.trim()) return;
    await supabase.from('family_comments').insert({
      patient_id: activePatientId,
      author_id: user.id,
      comment_text: newComment.trim(),
    });
    setNewComment('');
    loadFamilyData();
  };

  const handleLike = async (c: FamilyComment) => {
    if (!user) return;
    const alreadyLiked = (c.liked_by || []).includes(user.id);
    const nextLikedBy = alreadyLiked
      ? c.liked_by.filter((id) => id !== user.id)
      : [...(c.liked_by || []), user.id];

    await supabase
      .from('family_comments')
      .update({
        liked_by: nextLikedBy,
        likes_count: nextLikedBy.length,
      })
      .eq('id', c.id);
    loadFamilyData();
  };

  const handleDeleteComment = async (id: string) => {
    await supabase.from('family_comments').delete().eq('id', id);
    loadFamilyData();
  };

  if (!activePatientId) {
    return (
      <div className="card-surface text-center py-10 space-y-4">
        <UserPlus className="w-12 h-12 text-primary mx-auto" />
        <h2 className="text-xl font-bold text-ink">No Patient Connected</h2>
        <Link to="/family-connect" className="btn-primary inline-flex">
          Connect Family Account
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="card-surface flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-ink flex items-center gap-2">
            <Users className="w-6 h-6 text-primary" />
            Family Care & Encouragement
          </h1>
          <p className="text-sm text-muted mt-1">
            Monitoring {activePatientProfile?.full_name || 'Patient'}’s daily routine
          </p>
        </div>
        <Link to="/family-connect" className="btn-secondary text-sm">
          <UserPlus className="w-4 h-4" />
          Manage Connections
        </Link>
      </div>

      {/* Encouragement & Comments */}
      <div className="card-surface space-y-4">
        <h2 className="text-lg font-bold text-ink">Send Encouragement</h2>
        <form onSubmit={handleAddComment} className="flex gap-2">
          <input
            type="text"
            required
            value={newComment}
            onChange={(e) => setNewComment(e.target.value)}
            placeholder="e.g. Great job completing your meals on time!"
            className="input-field flex-1"
          />
          <button type="submit" className="btn-primary px-5">
            <Send className="w-5 h-5" />
          </button>
        </form>

        <div className="space-y-3">
          {comments.length === 0 ? (
            <p className="text-sm text-muted">No comments yet. Leave a supportive message!</p>
          ) : (
            comments.map((c) => (
              <div key={c.id} className="p-4 rounded-xl bg-mint/40 border border-primary/15 space-y-2">
                <p className="text-base text-ink">{c.comment_text}</p>
                <div className="flex items-center justify-between text-xs text-muted">
                  <span>
                    {c.author?.full_name || 'Family'} •{' '}
                    {format(new Date(c.created_at), 'd MMM, h:mm a')}
                  </span>
                  <div className="flex items-center gap-3">
                    <button
                      onClick={() => handleLike(c)}
                      className="inline-flex items-center gap-1 text-primary font-semibold"
                    >
                      <Heart
                        className={`w-4 h-4 ${
                          user && (c.liked_by || []).includes(user.id) ? 'fill-primary' : ''
                        }`}
                      />
                      {c.likes_count || 0}
                    </button>
                    {user?.id === c.author_id && (
                      <button
                        onClick={() => handleDeleteComment(c.id)}
                        className="text-alert hover:underline"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Activity Timeline */}
      <div className="card-surface space-y-3">
        <h2 className="text-lg font-bold text-ink flex items-center gap-2">
          <Activity className="w-5 h-5 text-primary" />
          Recent Activity Timeline
        </h2>
        {loading ? (
          <p className="text-sm text-muted">Loading activity...</p>
        ) : activities.length === 0 ? (
          <p className="text-sm text-muted">No recorded activities yet.</p>
        ) : (
          <div className="space-y-2.5">
            {activities.map((a) => (
              <div key={a.id} className="p-3 rounded-xl bg-surface border border-border">
                <div className="font-semibold text-ink">{a.title}</div>
                {a.details && <div className="text-sm text-muted">{a.details}</div>}
                <div className="text-xs text-muted mt-1">
                  {format(new Date(a.occurred_at), 'd MMM yyyy, h:mm a')}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
