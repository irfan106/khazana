import { router } from 'expo-router';
import { ArrowLeft, RotateCw } from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';

import {
  Button,
  GlassSurface,
  IconButton,
  riseIn,
  Screen,
  Skeleton,
  Text,
  useToast,
} from '@/design-system';
import { useTestData } from '@/hooks/useTestData';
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
      <ResultSection title="Security stack" results={security} placeholders={7} />
      <TestDataSection />
    </Screen>
  );
}

function TestDataSection() {
  const toast = useToast();
  const testData = useTestData();

  const add = async () => {
    try {
      const added = await testData.add({ cards: 50, documents: 50 });
      toast.show({
        message: `Added ${added.cards} cards, ${added.documents} documents, ${added.files} files`,
        tone: 'success',
      });
    } catch (error) {
      toast.show({ message: error instanceof Error ? error.message : 'Failed', tone: 'error' });
    }
  };

  const addHeavy = async (megabytes: number) => {
    try {
      const added = await testData.addHeavy(megabytes);
      toast.show({
        message: `Added ${added.documents} documents, ${added.files} files (~${megabytes} MB)`,
        tone: 'success',
      });
    } catch (error) {
      toast.show({ message: error instanceof Error ? error.message : 'Failed', tone: 'error' });
    }
  };

  const addDemo = async () => {
    try {
      const added = await testData.addDemo();
      toast.show({
        message: `Added ${added.cards} cards, ${added.documents} documents for screenshots`,
        tone: 'success',
      });
    } catch (error) {
      toast.show({ message: error instanceof Error ? error.message : 'Failed', tone: 'error' });
    }
  };

  const remove = async () => {
    try {
      const removed = await testData.remove();
      toast.show({
        message: `Removed ${removed.cards} cards and ${removed.documents} documents`,
        tone: 'success',
      });
    } catch (error) {
      toast.show({ message: error instanceof Error ? error.message : 'Failed', tone: 'error' });
    }
  };

  return (
    <View style={styles.section}>
      <Text variant="overline" color="inkMuted" uppercase>
        Performance test data
      </Text>
      <GlassSurface style={styles.testData}>
        <Text variant="caption" color="inkMuted">
          Adds 50 cards and 50 documents (with photos and PDFs) to the open vault. Only items added
          here are removed.
        </Text>
        {testData.progress && (
          <Text variant="label" tabular>
            Adding {testData.progress.done} of {testData.progress.total}
            {testData.progress.unit ? ` ${testData.progress.unit}` : ''}…
          </Text>
        )}
        <Button
          label="Add 50 cards + 50 documents"
          loading={testData.busy}
          disabled={testData.busy}
          fullWidth
          onPress={add}
        />
        <Button
          label="Add store screenshot data"
          variant="glass"
          disabled={testData.busy}
          fullWidth
          onPress={addDemo}
        />
        <Button
          label="Add ~100 MB of heavy files"
          variant="glass"
          disabled={testData.busy}
          fullWidth
          onPress={() => addHeavy(100)}
        />
        <Button
          label="Remove test data"
          variant="ghost"
          disabled={testData.busy}
          fullWidth
          onPress={remove}
        />
      </GlassSurface>
    </View>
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
        <Animated.View key={result.name} entering={riseIn(index)}>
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
  testData: { padding: 16, gap: 12 },
});
