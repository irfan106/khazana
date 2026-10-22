import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, Chip, Sheet, Text, TextField, useTheme } from '@/design-system';
import type { NewProfileInput, Profile, ProfileRelation } from '@/interfaces';

import { RELATION_LABELS } from './PeopleParts';

const RELATIONS: ProfileRelation[] = ['spouse', 'parent', 'child', 'sibling', 'other'];

interface PersonSheetProps {
  visible: boolean;
  onClose: () => void;
  /** Editing this person; omit to add someone new. */
  person?: Profile;
  /** Prefills the name, e.g. from a card's printed name. */
  suggestedName?: string;
  onSave: (input: NewProfileInput) => Promise<void>;
  /** Shown for people other than "Me". */
  onRemove?: () => Promise<void>;
}

/** Add or edit a person: name and how they're related to you. */
export function PersonSheet({
  visible,
  onClose,
  person,
  suggestedName,
  onSave,
  onRemove,
}: PersonSheetProps) {
  return (
    <Sheet visible={visible} onClose={onClose} title={person ? 'Edit person' : 'Add a person'}>
      {visible && (
        <PersonFields
          key={person?.id ?? 'new'}
          person={person}
          suggestedName={suggestedName}
          onSave={onSave}
          onRemove={onRemove}
        />
      )}
    </Sheet>
  );
}

function PersonFields({
  person,
  suggestedName,
  onSave,
  onRemove,
}: Omit<PersonSheetProps, 'visible' | 'onClose'>) {
  const { haptics } = useTheme();
  const [name, setName] = useState(person?.name ?? suggestedName ?? '');
  const [relation, setRelation] = useState<ProfileRelation>(person?.relation ?? 'spouse');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const isMe = person?.relation === 'self';

  const save = async () => {
    if (!name.trim()) {
      haptics.notify('error');
      setError('Add a name.');
      return;
    }
    setSaving(true);
    try {
      await onSave({ name, relation: isMe ? 'self' : relation });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Couldn't save.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={styles.body}>
      <TextField
        label="Name"
        value={name}
        onChangeText={(text) => {
          setName(text);
          setError(null);
        }}
        autoCapitalize="words"
        maxLength={60}
        error={error ?? undefined}
      />
      {!isMe && (
        <View style={styles.relations}>
          <Text variant="caption" color="inkMuted">
            Related to you as
          </Text>
          <View style={styles.chips}>
            {RELATIONS.map((option) => (
              <Chip
                key={option}
                label={RELATION_LABELS[option]}
                selected={relation === option}
                onPress={() => setRelation(option)}
              />
            ))}
          </View>
        </View>
      )}
      <Button label={person ? 'Save' : 'Add person'} fullWidth loading={saving} onPress={save} />
      {onRemove && !isMe && (
        <>
          <Button
            label={confirmRemove ? 'Tap again to remove' : 'Remove person'}
            variant={confirmRemove ? 'danger' : 'ghost'}
            fullWidth
            onPress={() => {
              if (!confirmRemove) {
                haptics.notify('warning');
                setConfirmRemove(true);
              } else {
                void onRemove();
              }
            }}
          />
          <Text variant="caption" color="inkMuted" align="center">
            Their cards, documents, accounts and passwords move to you — nothing is deleted.
          </Text>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  body: { gap: 14 },
  relations: { gap: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
