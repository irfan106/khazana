import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BUNDLE_PRESETS, type BundlePreset, pickPresetDocuments } from '@/constants/bundlePresets';
import { Button, Chip, SCREEN_GUTTER, Text, TextField, useTheme } from '@/design-system';
import type { DocumentRecord, NewBundleInput } from '@/interfaces';

import { DocumentPickList } from './BundleParts';

interface BundleFormProps {
  documents: DocumentRecord[];
  initial: NewBundleInput;
  submitLabel: string;
  onSubmit: (values: NewBundleInput) => Promise<void>;
  /** New bundles offer the ready-made sets. */
  showPresets?: boolean;
}

/** Name a bundle and tick the documents in it (in the order they're ticked). */
export function BundleForm({
  documents,
  initial,
  submitLabel,
  onSubmit,
  showPresets = false,
}: BundleFormProps) {
  const insets = useSafeAreaInsets();
  const { haptics } = useTheme();
  const [name, setName] = useState(initial.name);
  const [presetId, setPresetId] = useState(initial.presetId ?? null);
  const [selected, setSelected] = useState<string[]>(initial.documentIds);
  const [notes, setNotes] = useState(initial.notes ?? '');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const applyPreset = (preset: BundlePreset) => {
    setPresetId(preset.id);
    setName(preset.name);
    setError(null);
    setSelected(pickPresetDocuments(preset, documents));
  };

  const toggle = (id: string) =>
    setSelected((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
    );

  const submit = async () => {
    if (!name.trim()) {
      haptics.notify('error');
      setError('Give the bundle a name.');
      return;
    }
    setSaving(true);
    try {
      await onSubmit({ name, presetId, notes, documentIds: selected });
    } finally {
      setSaving(false);
    }
  };

  return (
    <KeyboardAwareScrollView
      bottomOffset={24}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}
    >
      {showPresets && (
        <View style={styles.section}>
          <Text variant="overline" color="inkMuted" uppercase>
            Start from
          </Text>
          <View style={styles.chips}>
            {BUNDLE_PRESETS.map((preset) => (
              <Chip
                key={preset.id}
                label={preset.name}
                selected={presetId === preset.id}
                onPress={() => applyPreset(preset)}
              />
            ))}
          </View>
          {presetId && (
            <Text variant="caption" color="inkMuted">
              {BUNDLE_PRESETS.find((preset) => preset.id === presetId)?.hint}
            </Text>
          )}
        </View>
      )}

      <TextField
        label="Bundle name"
        value={name}
        onChangeText={(text) => {
          setName(text);
          setError(null);
        }}
        maxLength={40}
        autoCapitalize="sentences"
        error={error ?? undefined}
      />

      <View style={styles.section}>
        <Text variant="overline" color="inkMuted" uppercase>
          Documents · {selected.length} chosen
        </Text>
        {documents.length > 0 ? (
          <DocumentPickList documents={documents} selected={selected} onToggle={toggle} />
        ) : (
          <Text color="inkMuted">Add documents first, then group them here.</Text>
        )}
        <Text variant="caption" color="inkMuted">
          They&apos;re shared in the order you tick them.
        </Text>
      </View>

      <TextField
        label="Notes (optional)"
        value={notes}
        onChangeText={setNotes}
        maxLength={300}
        multiline
      />

      <Button label={submitLabel} fullWidth loading={saving} onPress={submit} />
    </KeyboardAwareScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: SCREEN_GUTTER, gap: 20, paddingTop: 4 },
  section: { gap: 10 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
