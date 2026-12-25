import React from 'react';
import { View, Text, ScrollView, StyleSheet, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { COLORS, RADII, SPACING, TYPOGRAPHY } from '../constants/theme';
import {
  SugarCareLogo,
  PatientHeroIllustration,
  FamilyHeroIllustration,
} from '../components/Illustrations';
import { Card } from '../components/UI';

export default function LandingScreen() {
  const router = useRouter();

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <SugarCareLogo size={48} />
          <Text style={styles.brand}>SugarCare</Text>
        </View>

        <Text style={styles.title}>Welcome to SugarCare</Text>
        <Text style={styles.subtitle}>How would you like to use SugarCare?</Text>

        <Card
          style={styles.roleCard}
          onPress={() => router.push({ pathname: '/(auth)/register', params: { role: 'patient' } })}
          accessibilityLabel="I'm a Patient. Manage your health, follow your daily routine and stay connected with your family."
        >
          <View style={styles.roleRow}>
            <View style={styles.roleTextCol}>
              <Text style={styles.roleTitle}>I'm a Patient</Text>
              <Text style={styles.roleDesc}>
                Manage your health, follow your daily routine and stay connected with your family.
              </Text>
            </View>
            <PatientHeroIllustration width={110} height={90} />
          </View>
        </Card>

        <Card
          style={[styles.roleCard, styles.familyCard]}
          onPress={() => router.push({ pathname: '/(auth)/register', params: { role: 'family' } })}
          accessibilityLabel="I'm a Family Member. Stay connected with your loved ones, monitor shared progress and support their healthcare journey."
        >
          <View style={styles.roleRow}>
            <View style={styles.roleTextCol}>
              <Text style={styles.roleTitle}>I'm a Family Member</Text>
              <Text style={styles.roleDesc}>
                Stay connected with your loved ones, monitor shared progress and support their healthcare journey.
              </Text>
            </View>
            <FamilyHeroIllustration width={110} height={90} />
          </View>
        </Card>

        <View style={styles.footer}>
          <Text style={styles.footerText}>Already have an account?</Text>
          <TouchableOpacity
            onPress={() => router.push('/(auth)/login')}
            style={styles.signInBtn}
            accessibilityRole="button"
          >
            <Text style={styles.signInText}>Sign In</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  container: {
    padding: SPACING.lg,
    paddingBottom: SPACING.xxl,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: SPACING.lg,
  },
  brand: {
    fontSize: 22,
    fontWeight: '700',
    color: COLORS.primary,
    marginLeft: SPACING.sm,
  },
  title: {
    ...TYPOGRAPHY.patient.hero,
    color: COLORS.textPrimary,
    marginBottom: SPACING.xs,
  },
  subtitle: {
    ...TYPOGRAPHY.patient.body,
    color: COLORS.textSecondary,
    marginBottom: SPACING.lg,
  },
  roleCard: {
    marginBottom: SPACING.md,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    padding: SPACING.md,
  },
  familyCard: {
    borderColor: '#CFE5DA',
  },
  roleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  roleTextCol: {
    flex: 1,
    paddingRight: SPACING.sm,
  },
  roleTitle: {
    ...TYPOGRAPHY.patient.h2,
    color: COLORS.primary,
    marginBottom: 6,
  },
  roleDesc: {
    ...TYPOGRAPHY.family.body,
    color: COLORS.textSecondary,
  },
  footer: {
    marginTop: SPACING.lg,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  footerText: {
    fontSize: 16,
    color: COLORS.textSecondary,
  },
  signInBtn: {
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  signInText: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.primary,
  },
});
