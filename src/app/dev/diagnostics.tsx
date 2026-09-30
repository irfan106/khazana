import { router } from 'expo-router';
import { ArrowLeft, RotateCw } from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { GlassSurface, IconButton, Screen, Skeleton, Text } from '@/design-system';
import {
  type DiagnosticResult,
  runNativeDiagnostics,
  runSecurityDiagnostics,
} from '@/services/diagnostics';

/** Dev-only: confirms native modules are linked and the security stack works on-device. */
export default function DiagnosticsScreen() {
  const [native, setNative] = useState<DiagnosticResult[] | null>(null);
  const [security, setSecurity] = useState<DiagnosticResult[] | null>(null);

  const [runId, setRunId] = useState(0);

  useEffect(() => {
    void runNativeDiagnostics().then(setNative);
    void runSecurityDiagnostics().then(setSecurity);
  }, [runId]);

  const run = useCallback(() => {
    setNative(null);
    setSecurity(null);
    setRunId((id) => id + 1);
  }, []);

  return (
    <Screen scroll contentStyle={styles.content}>
      <View style={styles.header}>
        <IconButton icon={ArrowLeft} accessibilityLabel="Back" onPress={() => router.back()} />
        <Text variant="title" style={styles.title}>
          Diagnostics
        </Text>
        <IconButton icon={RotateCw} accessibilityLabel="Run again" onPress={run} />
      </View>
      <ResultSection title="Native modules" results={native} placeholders={5} />
      <ResultSection title="Security stack" results={security} placeholders={4} />
    </Screen>
  );
}

function ResultSection({
  title,
  results,
  placeholders,
}: {
  title: string;
  results: DiagnosticResult[] | null;
  placeholders: number;
}) {
  return (
    <View style={styles.section}>
      <Text variant="overline" color="inkMuted" uppercase>
        {title}
      </Text>
      {results === null &&
        Array.from({ length: placeholders }, (_, index) => (
          <Skeleton key={index} height={72} radius="lg" />
        ))}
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
    </View>
  );
}

const styles = StyleSheet.create({
  content: { gap: 24, paddingBottom: 32 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingVertical: 8 },
  title: { flex: 1 },
  section: { gap: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16 },
  rowText: { flex: 1, gap: 2 },
  status: { width: 40 },
});
