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
import { useRouter } from 'expo-router';
import { COLORS, SPACING, TYPOGRAPHY } from '../../constants/theme';
import { Button, Input } from '../../components/UI';
import { useAuth } from '../../contexts/AuthContext';
import { SugarCareLogo } from '../../components/Illustrations';

export default function LoginScreen() {
  const router = useRouter();
  const { signIn } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleLogin = async () => {
    setError(null);
    if (!email.trim() || !password) {
      setError('Please enter both your email and password.');
      return;
    }
    setLoading(true);
    const res = await signIn(email, password);
    setLoading(false);
    if (res.error) {
      setError(res.error);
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
            <Text style={styles.backText}>← Back</Text>
          </TouchableOpacity>

          <View style={styles.logoRow}>
            <SugarCareLogo size={42} />
            <Text style={styles.title}>Sign in to SugarCare</Text>
          </View>
          <Text style={styles.subtitle}>
            Welcome back. Enter your credentials to continue.
          </Text>

          {error ? (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{error}</Text>
            </View>
          ) : null}

          <Input
            label="Email Address"
            value={email}
            onChangeText={setEmail}
            placeholder="you@example.com"
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
          />

          <Input
            label="Password"
            value={password}
            onChangeText={setPassword}
            placeholder="Enter your password"
            secureTextEntry
            autoComplete="password"
          />

          <Button title="Sign In" onPress={handleLogin} loading={loading} style={{ marginTop: SPACING.sm }} />

          <TouchableOpacity onPress={() => router.replace('/')} style={styles.switchLink}>
            <Text style={styles.switchText}>New to SugarCare? Create an account</Text>
          </TouchableOpacity>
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
  logoRow: { flexDirection: 'row', alignItems: 'center', marginBottom: SPACING.xs, gap: 12 },
  title: { ...TYPOGRAPHY.patient.h1, color: COLORS.textPrimary },
  subtitle: { ...TYPOGRAPHY.patient.body, color: COLORS.textSecondary, marginBottom: SPACING.lg },
  errorBox: {
    backgroundColor: COLORS.dangerLight,
    padding: SPACING.md,
    borderRadius: 12,
    marginBottom: SPACING.md,
  },
  errorText: { color: COLORS.danger, fontSize: 15, fontWeight: '500' },
  switchLink: { marginTop: SPACING.lg, alignItems: 'center', padding: 8 },
  switchText: { color: COLORS.primary, fontSize: 15, fontWeight: '600' },
});
