import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { Session, User } from '@supabase/supabase-js';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { Profile, UserRole } from '../types/sugarcare';

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  profile: Profile | null;
  loading: boolean;
  isConfigured: boolean;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signUp: (params: {
    email: string;
    password: string;
    displayName: string;
    username: string;
    role: UserRole;
  }) => Promise<{ error: string | null; needsVerification?: boolean }>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function generateSugarCareId(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const part = (len: number) =>
    Array.from({ length: len }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
  return `SC-${part(4)}-${part(4)}`;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchProfile = useCallback(async (userId: string) => {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle();

    if (!error && data) {
      setProfile(data as Profile);
    } else {
      // Auto-create profile if user exists in auth.users but not yet in public.profiles
      const { data: userData } = await supabase.auth.getUser();
      const u = userData?.user;
      if (u && u.id === userId) {
        const meta = u.user_metadata || {};
        const fallbackUsername =
          (meta.username as string) ||
          (u.email ? u.email.split('@')[0].toLowerCase().replace(/[^a-z0-9_]/g, '') : `user_${userId.slice(0, 6)}`);
        const newProfile = {
          id: u.id,
          email: u.email ?? null,
          username: `${fallbackUsername}_${Math.floor(100 + Math.random() * 900)}`,
          sugarcare_id: generateSugarCareId(),
          display_name: (meta.display_name as string) || fallbackUsername,
          role: (meta.role as UserRole) === 'family' ? 'family' : 'patient',
        };
        const { data: inserted } = await supabase.from('profiles').insert(newProfile).select().maybeSingle();
        if (inserted) {
          setProfile(inserted as Profile);
          return;
        }
      }
      setProfile(null);
    }
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }

    supabase.auth.getSession().then(({ data: { session: s } }) => {
      setSession(s);
      if (s?.user) {
        fetchProfile(s.user.id).finally(() => setLoading(false));
      } else {
        setLoading(false);
      }
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, s) => {
      setSession(s);
      if (s?.user) {
        fetchProfile(s.user.id);
      } else {
        setProfile(null);
      }
    });

    return () => {
      listener.subscription.unsubscribe();
    };
  }, [fetchProfile]);

  const signIn = async (email: string, password: string) => {
    if (!isSupabaseConfigured) {
      return { error: 'Supabase is not configured. Please add EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY to .env.local.' };
    }
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    return { error: error ? error.message : null };
  };

  const signUp = async ({
    email,
    password,
    displayName,
    username,
    role,
  }: {
    email: string;
    password: string;
    displayName: string;
    username: string;
    role: UserRole;
  }) => {
    if (!isSupabaseConfigured) {
      return { error: 'Supabase is not configured. Please add EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY to .env.local.' };
    }

    const cleanUsername = username.trim().toLowerCase().replace(/^@/, '');

    // Check username uniqueness
    const { data: existing } = await supabase
      .from('profiles')
      .select('id')
      .eq('username', cleanUsername)
      .maybeSingle();

    if (existing) {
      return { error: 'That username is already taken. Please choose another.' };
    }

    const { data: authData, error: authError } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: {
          display_name: displayName.trim(),
          username: cleanUsername,
          role,
        },
      },
    });

    if (authError) {
      return { error: authError.message };
    }

    if (authData.user) {
      const sugarcareId = generateSugarCareId();
      const { error: profileError } = await supabase.from('profiles').insert({
        id: authData.user.id,
        email: email.trim(),
        username: cleanUsername,
        sugarcare_id: sugarcareId,
        display_name: displayName.trim(),
        role,
      });

      if (profileError) {
        return { error: profileError.message };
      }

      await supabase.from('user_preferences').insert({ user_id: authData.user.id });
      await supabase.from('notification_preferences').insert({ user_id: authData.user.id });

      if (authData.session) {
        await fetchProfile(authData.user.id);
      }
    }

    return {
      error: null,
      needsVerification: !authData.session,
    };
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    setProfile(null);
    setSession(null);
  };

  const refreshProfile = async () => {
    if (session?.user) {
      await fetchProfile(session.user.id);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        session,
        user: session?.user ?? null,
        profile,
        loading,
        isConfigured: isSupabaseConfigured,
        signIn,
        signUp,
        signOut,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
