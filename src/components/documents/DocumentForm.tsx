import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useRef, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { documentTypeSpec, type ExtraFieldSpec } from '@/constants/documentTypes';
import { OwnerField } from '@/components/people';
import {
  Button,
  riseIn,
  SCREEN_GUTTER,
  Text,
  TextField,
  useTheme,
  useToast,
} from '@/design-system';
import {
  type CaptureSource,
  type PendingAttachment,
  useDocumentCapture,
} from '@/hooks/useDocuments';
import type { DocumentFile, DocumentFileRole } from '@/interfaces';
import { formatDateInput } from '@/utils/dates';
import { documentFormSchema, type DocumentFormValues } from '@/validation/documentSchema';

import { type AttachmentItem, AttachmentTray } from './AttachmentTray';
import { DocumentTypeIcon } from './DocumentTypeIcon';

export interface DocumentFormResult {
  values: DocumentFormValues;
  attachments: PendingAttachment[];
  removedFileIds: string[];
}

interface DocumentFormProps {
  initialValues: DocumentFormValues;
  existingFiles?: DocumentFile[];
  submitLabel: string;
  onSubmit: (result: DocumentFormResult) => Promise<boolean>;
  /** Editing keeps the owner; new documents follow the holder's name. */
  editing?: boolean;
}

const MAX_ATTACHMENTS = 8;
const ROLE_CYCLE: DocumentFileRole[] = ['front', 'back', 'page'];

let keySeed = 0;
const nextKey = () => `pending-${++keySeed}`;

/** Add / edit a document: attachments first (scan is the fastest path), then typed fields. */
export function DocumentForm({
  initialValues,
  existingFiles = [],
  submitLabel,
  onSubmit,
  editing = false,
}: DocumentFormProps) {
  const insets = useSafeAreaInsets();
  const { haptics } = useTheme();
  const toast = useToast();
  const capture = useDocumentCapture();
  const spec = documentTypeSpec(initialValues.type);

  const [items, setItems] = useState<AttachmentItem[]>(() =>
    existingFiles.map((file) => ({ kind: 'stored', key: file.id, file })),
  );
  const [removedFileIds, setRemovedFileIds] = useState<string[]>([]);
  const [capturing, setCapturing] = useState(false);

  // Plaintext captures that never get saved are deleted when the form goes away.
  const pendingRef = useRef<CaptureSource[]>([]);
  const submittedRef = useRef(false);
  useEffect(() => {
    pendingRef.current = items.flatMap((item) => (item.kind === 'pending' ? [item.source] : []));
  }, [items]);
  useEffect(
    () => () => {
      if (!submittedRef.current) capture.discard(pendingRef.current);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- unmount only
    [],
  );

  const {
    control,
    handleSubmit,
    formState: { isSubmitting },
  } = useForm<DocumentFormValues>({
    resolver: zodResolver(documentFormSchema),
    defaultValues: initialValues,
    mode: 'onTouched',
  });
  const holderName = useWatch({ control, name: 'holderName' });

  const addCaptures = async (launch: () => Promise<CaptureSource[]>) => {
    if (capturing) return;
    setCapturing(true);
    try {
      const sources = await launch();
      if (sources.length === 0) return;
      setItems((current) => {
        const room = Math.max(MAX_ATTACHMENTS - current.length, 0);
        const accepted = sources.slice(0, room);
        capture.discard(sources.slice(room));
        if (sources.length > room) {
          toast.show({ message: `Up to ${MAX_ATTACHMENTS} files per document`, tone: 'info' });
        }
        const next = [...current];
        for (const source of accepted) {
          next.push({
            kind: 'pending',
            key: nextKey(),
            source,
            role: nextRole(next, spec.sides, source),
          });
        }
        return next;
      });
      haptics.impact('light');
    } catch {
      toast.show({ message: "Couldn't open that. Try again.", tone: 'error' });
    } finally {
      setCapturing(false);
    }
  };

  const removeItem = (item: AttachmentItem) => {
    setItems((current) => current.filter((candidate) => candidate.key !== item.key));
    if (item.kind === 'stored') setRemovedFileIds((ids) => [...ids, item.file.id]);
    else capture.discard([item.source]);
  };

  const cycleRole = (item: AttachmentItem) => {
    if (item.kind !== 'pending') {
      toast.show({ message: 'Remove and re-add a saved file to change its side', tone: 'info' });
      return;
    }
    const nextIndex = (ROLE_CYCLE.indexOf(item.role) + 1) % ROLE_CYCLE.length;
    setItems((current) =>
      current.map((candidate) =>
        candidate.key === item.key ? { ...item, role: ROLE_CYCLE[nextIndex]! } : candidate,
      ),
    );
  };

  const save = async (values: DocumentFormValues) => {
    const attachments = items.flatMap((item) =>
      item.kind === 'pending' ? [{ source: item.source, role: item.role }] : [],
    );
    submittedRef.current = true;
    const saved = await onSubmit({ values, attachments, removedFileIds });
    // On failure the service has already deleted the captures it consumed.
    if (!saved) {
      setItems((current) => current.filter((item) => item.kind === 'stored'));
      submittedRef.current = false;
    }
  };
  const submit = () => handleSubmit(save, () => haptics.notify('error'))();

  return (
    <KeyboardAwareScrollView
      bottomOffset={24}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}
    >
      <Animated.View entering={riseIn(0)} style={styles.identity}>
        <DocumentTypeIcon type={spec.type} size={48} />
        <View style={styles.flex}>
          <Text variant="headline">{spec.label}</Text>
          <Text variant="caption" color="inkMuted">
            Encrypted on this device. Never uploaded.
          </Text>
        </View>
      </Animated.View>

      <Section title="Photos & files" index={1}>
        <AttachmentTray
          items={items}
          busy={capturing || isSubmitting}
          onScan={() => addCaptures(capture.scan)}
          onPhotos={() => addCaptures(() => capture.photos(MAX_ATTACHMENTS - items.length))}
          onPdf={() => addCaptures(capture.pdf)}
          onRemove={removeItem}
          onCycleRole={cycleRole}
          hideStoredScans={!!spec.hideScans}
        />
      </Section>

      <Section title="Details" index={2}>
        {spec.type === 'custom' && (
          <FormText control={control} name="title" label="Document name" autoCapitalize="words" />
        )}
        <Controller
          control={control}
          name="number"
          render={({ field, fieldState }) => (
            <TextField
              label={spec.number.required ? spec.number.label : `${spec.number.label} (optional)`}
              value={field.value}
              onBlur={field.onBlur}
              onChangeText={field.onChange}
              format={spec.number.format}
              keyboardType={spec.number.keyboard ?? 'default'}
              autoCapitalize="characters"
              autoCorrect={false}
              error={fieldState.error?.message}
            />
          )}
        />
        {spec.holderLabel && (
          <FormText
            control={control}
            name="holderName"
            label={spec.holderLabel}
            autoCapitalize="words"
          />
        )}
        <OwnerField control={control} holderName={holderName} followName={!editing} />
        {spec.issuerLabel && (
          <FormText
            control={control}
            name="issuer"
            label={spec.issuerRequired ? spec.issuerLabel : `${spec.issuerLabel} (optional)`}
            autoCapitalize="words"
          />
        )}
        {spec.type !== 'custom' && (
          <FormText
            control={control}
            name="title"
            label="Label (optional)"
            helper={`Shown in your list instead of “${spec.label}”, e.g. “Mum's ${spec.shortLabel}”.`}
            autoCapitalize="sentences"
          />
        )}
      </Section>

      {(spec.hasIssuedOn || spec.expiry !== 'none') && (
        <Section title="Validity" index={3}>
          <View style={styles.row}>
            {spec.hasIssuedOn && (
              <View style={styles.flex}>
                <DateField control={control} name="issuedOn" label="Issued on" />
              </View>
            )}
            {spec.expiry !== 'none' && (
              <View style={styles.flex}>
                <DateField
                  control={control}
                  name="expiresOn"
                  label={
                    spec.expiry === 'required' ? spec.expiryLabel : `${spec.expiryLabel} (opt.)`
                  }
                />
              </View>
            )}
          </View>
        </Section>
      )}

      {spec.fields.length > 0 && (
        <Section title="More details" index={4}>
          {spec.fields.map((fieldSpec) => (
            <ExtraField key={fieldSpec.key} control={control} spec={fieldSpec} />
          ))}
        </Section>
      )}

      <Section title="Notes" index={5}>
        <FormText control={control} name="notes" label="Notes (optional)" />
      </Section>

      <Button
        label={submitLabel}
        fullWidth
        loading={isSubmitting}
        disabled={capturing}
        onPress={submit}
      />
    </KeyboardAwareScrollView>
  );
}

/** First unused suggested side (front, then back…), else "page". PDFs are always "pdf". */
function nextRole(
  items: AttachmentItem[],
  sides: DocumentFileRole[],
  source: CaptureSource,
): DocumentFileRole {
  if (source.kind === 'pdf') return 'pdf';
  const used = new Set(items.map((item) => (item.kind === 'stored' ? item.file.role : item.role)));
  return sides.find((side) => side !== 'page' && !used.has(side)) ?? 'page';
}

function Section({
  title,
  index,
  children,
}: {
  title: string;
  index: number;
  children: React.ReactNode;
}) {
  return (
    <Animated.View entering={riseIn(index, { stagger: 40 })} style={styles.section}>
      <Text variant="overline" color="inkMuted" uppercase>
        {title}
      </Text>
      {children}
    </Animated.View>
  );
}

type FormControl = ReturnType<typeof useForm<DocumentFormValues>>['control'];

function FormText({
  control,
  name,
  label,
  helper,
  autoCapitalize,
}: {
  control: FormControl;
  name: 'title' | 'holderName' | 'issuer' | 'notes';
  label: string;
  helper?: string;
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
}) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <TextField
          label={label}
          helper={helper}
          value={field.value}
          onBlur={field.onBlur}
          onChangeText={field.onChange}
          autoCapitalize={autoCapitalize}
          error={fieldState.error?.message}
        />
      )}
    />
  );
}

function DateField({
  control,
  name,
  label,
}: {
  control: FormControl;
  name: 'issuedOn' | 'expiresOn';
  label: string;
}) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <TextField
          label={label}
          value={field.value}
          onBlur={field.onBlur}
          onChangeText={field.onChange}
          format={formatDateInput}
          keyboardType="number-pad"
          maxLength={10}
          helper="DD/MM/YYYY"
          error={fieldState.error?.message}
        />
      )}
    />
  );
}

function ExtraField({ control, spec }: { control: FormControl; spec: ExtraFieldSpec }) {
  const isDate = spec.keyboard === 'date';
  return (
    <Controller
      control={control}
      name={`fields.${spec.key}`}
      render={({ field, fieldState }) => (
        <TextField
          label={`${spec.label} (optional)`}
          helper={isDate ? 'DD/MM/YYYY' : undefined}
          value={field.value ?? ''}
          onBlur={field.onBlur}
          onChangeText={field.onChange}
          format={isDate ? formatDateInput : undefined}
          keyboardType={isDate || spec.keyboard === 'number-pad' ? 'number-pad' : 'default'}
          maxLength={isDate ? 10 : 80}
          autoCapitalize={spec.autoCapitalize ?? 'sentences'}
          error={fieldState.error?.message}
        />
      )}
    />
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: SCREEN_GUTTER, gap: 24 },
  identity: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingTop: 4 },
  section: { gap: 12 },
  row: { flexDirection: 'row', gap: 12 },
  flex: { flex: 1 },
});
