import { Stack } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { type DiagnosticResult, runNativeDiagnostics } from '@/services/diagnostics';

/** Dev-only screen: confirms every native module is linked into the current dev build. */
export default function DiagnosticsScreen() {
  const [results, setResults] = useState<DiagnosticResult[] | null>(null);

  useEffect(() => {
    runNativeDiagnostics().then(setResults);
  }, []);

  return (
    <ScrollView contentContainerStyle={styles.content} style={styles.screen}>
      <Stack.Screen options={{ headerShown: true, title: 'Diagnostics' }} />
      {results === null && <Text style={styles.muted}>Running checks…</Text>}
      {results?.map((result) => (
        <View key={result.name} style={styles.row}>
          <Text style={[styles.status, { color: result.ok ? '#2F8F6B' : '#C2493D' }]}>
            {result.ok ? 'PASS' : 'FAIL'}
          </Text>
          <View style={styles.rowText}>
            <Text style={styles.name}>{result.name}</Text>
            <Text style={styles.muted}>{result.detail}</Text>
          </View>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#EEF2F7' },
  content: { padding: 20, gap: 12 },
  row: {
    flexDirection: 'row',
    gap: 14,
    alignItems: 'center',
    padding: 16,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
  },
  rowText: { flex: 1, gap: 2 },
  status: { fontSize: 13, fontWeight: '600', width: 40 },
  name: { fontSize: 15, fontWeight: '500', color: '#0F1B2D' },
  muted: { fontSize: 13, color: '#6B7A90' },
});
