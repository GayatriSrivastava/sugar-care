import React, { useState } from 'react';
import {
  View,
  Text,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { COLORS, SPACING, TYPOGRAPHY } from '../../constants/theme';
import { Button, Input, Badge } from '../../components/UI';
import { useAuth } from '../../contexts/AuthContext';
import { UserRole } from '../../types/sugarcare';

export default function RegisterScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ role?: string }>();
  const role: UserRole = params.role === 'family' ? 'family' : 'patient';

  const { signUp } = useAuth();
  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const handleRegister = async () => {
    setError(null);
    if (!displayName.trim() || !username.trim() || !email.trim() || password.length < 6) {
      setError('Please fill all fields. Password must be at least 6 characters.');
      return;
    }
    setLoading(true);
    const res = await signUp({ email, password, displayName, username, role });
    setLoading(false);

    if (res.error) {
      setError(res.error);
    } else if (res.needsVerification) {
      setSuccessMsg('Account created! Please check your email to verify your account, then sign in.');
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
          <TouchableOpacity onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} style={styles.backBtn}>
            <Text style={styles.backText}>← Change Role</Text>
          </TouchableOpacity>

          <Badge
            label={role === 'patient' ? 'Patient Account' : 'Family Member Account'}
            tone="primary"
          />
          <Text style={styles.title}>Create your account</Text>
          <Text style={styles.subtitle}>
            {role === 'patient'
              ? 'We will generate your unique SugarCare ID so family can connect with your approval.'
              : 'Connect with your loved ones using their SugarCare ID or username.'}
          </Text>

          {error ? (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{error}</Text>
            </View>
          ) : null}

          {successMsg ? (
            <View style={styles.successBox}>
              <Text style={styles.successText}>{successMsg}</Text>
              <Button
                title="Go to Sign In"
                onPress={() => router.replace('/(auth)/login')}
                style={{ marginTop: SPACING.md }}
              />
            </View>
          ) : (
            <>
              <Input
                label="Full Name"
                value={displayName}
                onChangeText={setDisplayName}
                placeholder="e.g. Gayatri Srivastava"
              />

              <Input
                label="Username"
                value={username}
                onChangeText={setUsername}
                placeholder="e.g. gayatri_s"
                autoCapitalize="none"
                helperText="Unique handle used for family connections"
              />

              <Input
                label="Email Address"
                value={email}
                onChangeText={setEmail}
                placeholder="you@example.com"
                keyboardType="email-address"
                autoCapitalize="none"
              />

              <Input
                label="Password"
                value={password}
                onChangeText={setPassword}
                placeholder="At least 6 characters"
                secureTextEntry
              />

              <Button
                title="Create Account"
                onPress={handleRegister}
                loading={loading}
                style={{ marginTop: SPACING.sm }}
              />
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.background },
  container: { padding: SPACING.lg, paddingBottom: SPACING.xxl },
  backBtn: { marginBottom: SPACING.md, paddingVertical: 8 },
  backText: { fontSize: 16, fontWeight: '600', color: COLORS.primary },
  title: { ...TYPOGRAPHY.patient.h1, color: COLORS.textPrimary, marginTop: SPACING.sm },
  subtitle: { ...TYPOGRAPHY.family.body, color: COLORS.textSecondary, marginTop: 4, marginBottom: SPACING.lg },
  errorBox: {
    backgroundColor: COLORS.dangerLight,
    padding: SPACING.md,
    borderRadius: 12,
    marginBottom: SPACING.md,
  },
  errorText: { color: COLORS.danger, fontSize: 15, fontWeight: '500' },
  successBox: {
    backgroundColor: COLORS.successLight,
    padding: SPACING.md,
    borderRadius: 12,
    marginBottom: SPACING.md,
  },
  successText: { color: COLORS.success, fontSize: 15, fontWeight: '600' },
});
