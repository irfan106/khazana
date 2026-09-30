import { router } from 'expo-router';
import { ArrowLeft } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { GlassSurface, IconButton, Screen, Skeleton, Text } from '@/design-system';
import { type DiagnosticResult, runNativeDiagnostics } from '@/services/diagnostics';

/** Dev-only screen: confirms every native module is linked into the current dev build. */
export default function DiagnosticsScreen() {
  const [results, setResults] = useState<DiagnosticResult[] | null>(null);

  useEffect(() => {
    runNativeDiagnostics().then(setResults);
  }, []);

  return (
    <Screen scroll contentStyle={styles.content}>
      <View style={styles.header}>
        <IconButton icon={ArrowLeft} accessibilityLabel="Back" onPress={() => router.back()} />
        <Text variant="title">Diagnostics</Text>
      </View>

      {results === null &&
        [0, 1, 2, 3, 4].map((index) => <Skeleton key={index} height={72} radius="lg" />)}

      {results?.map((result, index) => (
        <Animated.View key={result.name} entering={FadeInDown.delay(index * 60).springify()}>
          <GlassSurface style={styles.row}>
            <Text variant="overline" color={result.ok ? 'success' : 'danger'} style={styles.status}>
              {result.ok ? 'PASS' : 'FAIL'}
            </Text>
            <View style={styles.rowText}>
              <Text variant="bodyStrong">{result.name}</Text>
              <Text variant="caption" color="inkMuted">
                {result.detail}
              </Text>
            </View>
          </GlassSurface>
        </Animated.View>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: 12, paddingBottom: 32 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingVertical: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16 },
  rowText: { flex: 1, gap: 2 },
  status: { width: 40 },
});
