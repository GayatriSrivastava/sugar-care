import React, { useEffect } from 'react';
import { Slot, useRouter, useSegments } from 'expo-router';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { View, ActivityIndicator, StyleSheet } from 'react-native';
import { AuthProvider, useAuth } from '../contexts/AuthContext';
import { COLORS } from '../constants/theme';

function RootNavigator() {
  const { session, profile, loading } = useAuth();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;

    const inAuthGroup = segments[0] === '(auth)' || !segments[0];
    const inPatientGroup = segments[0] === '(patient)';
    const inFamilyGroup = segments[0] === '(family)';

    if (!session || !profile) {
      if (inPatientGroup || inFamilyGroup) {
        router.replace('/');
      }
      return;
    }

    if (profile.role === 'patient' && !inPatientGroup) {
      router.replace('/(patient)/home');
    } else if (profile.role === 'family' && !inFamilyGroup) {
      router.replace('/(family)/overview');
    } else if (inAuthGroup) {
      router.replace(profile.role === 'patient' ? '/(patient)/home' : '/(family)/overview');
    }
  }, [session, profile, loading, segments, router]);

  if (loading) {
    return (
      <View style={styles.loader}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  return <Slot />;
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <StatusBar style="dark" />
        <RootNavigator />
      </AuthProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  loader: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.background,
  },
});
