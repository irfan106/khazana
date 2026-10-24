import { router, useLocalSearchParams } from 'expo-router';
import {
  ChevronLeft,
  Copy,
  Eye,
  EyeOff,
  ImagePlus,
  Pencil,
  Share2,
  Trash2,
} from 'lucide-react-native';
import { type ReactNode, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  DocumentGallery,
  DocumentTypeIcon,
  ExpiryBadge,
  RenewalChecklist,
  renewalIsOpen,
} from '@/components/documents';
import { DOCUMENT_TYPES } from '@/constants/documentTypes';
import {
  Button,
  Divider,
  IconButton,
  riseIn,
  Screen,
  SCREEN_GUTTER,
  Text,
  useTheme,
  useToast,
} from '@/design-system';
import { useConfirmIdentity } from '@/hooks/useConfirmIdentity';
import { useRenewalChecks, useRenewalCheckToggle } from '@/hooks/useDocumentSharing';
import {
  useDocument,
  useDocumentFiles,
  useDocumentMutations,
  useDocuments,
} from '@/hooks/useDocuments';
import { useSecureCopy } from '@/hooks/useSecureCopy';
import { useScanRevealStore } from '@/stores/scanRevealStore';
import { formatLongDate, parseDisplayDate } from '@/utils/dates';
import { formatAadhaar } from '@/utils/documentNumbers';

const REVEAL_SECONDS = 20;

export default function DocumentDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { colors, haptics } = useTheme();
  const toast = useToast();
  const document = useDocument(id);
  const { data: files = [] } = useDocumentFiles(id);
  const { remove } = useDocumentMutations();
  const confirmIdentity = useConfirmIdentity();
  const secureCopy = useSecureCopy();
  const { data: allDocuments = [] } = useDocuments();
  const { data: renewalDone = new Set<string>() } = useRenewalChecks(id);
  const toggleRenewal = useRenewalCheckToggle(id);

  const [revealed, setRevealed] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const revealScans = useScanRevealStore((state) => state.reveal);
  const hideScans = useScanRevealStore((state) => state.hide);

  useEffect(() => {
    if (!revealed) return;
    const timer = setTimeout(() => setRevealed(false), REVEAL_SECONDS * 1000);
    return () => clearTimeout(timer);
  }, [revealed]);

  // The full-screen viewer only shows these scans while this reveal is live.
  useEffect(() => {
    if (!id) return;
    if (revealed) revealScans(id, REVEAL_SECONDS * 1000);
    else hideScans(id);
  }, [hideScans, id, revealScans, revealed]);

  if (!document) {
    return <Screen>{null}</Screen>;
  }

  const spec = DOCUMENT_TYPES[document.type];
  const galleryWidth = width - SCREEN_GUTTER * 2;
  const sensitive = !!spec.number.sensitive;
  const number = document.number ?? '';
  const displayNumber =
    document.type === 'aadhaar'
      ? revealed || !sensitive
        ? formatAadhaar(number)
        : `XXXX XXXX ${number.slice(-4)}`
      : number;

  const reveal = async (reason: string) => {
    if (await confirmIdentity(reason)) {
      haptics.impact('light');
      setRevealed(true);
    }
  };

  const toggleReveal = async () => {
    if (revealed) return setRevealed(false);
    await reveal(`Show ${spec.number.label}`);
  };

  const copyNumber = async () => {
    if (sensitive && !revealed && !(await confirmIdentity(`Copy ${spec.number.label}`))) return;
    await secureCopy(number, spec.number.label);
  };

  const handleDelete = () => {
    if (!confirmDelete) {
      haptics.notify('warning');
      setConfirmDelete(true);
      return;
    }
    remove.mutate(document.id, {
      onSuccess: () => {
        toast.show({ message: 'Document deleted', tone: 'success' });
        router.back();
      },
    });
  };

  const extras = spec.fields.flatMap((field) => {
    const value = document.fields[field.key];
    if (!value) return [];
    const iso = field.keyboard === 'date' ? parseDisplayDate(value) : null;
    return [{ key: field.key, label: field.label, value: iso ? formatLongDate(iso) : value }];
  });

  return (
    <Screen padded={false} contentStyle={styles.screen}>
      <View style={styles.header}>
        <IconButton icon={ChevronLeft} accessibilityLabel="Back" onPress={() => router.back()} />
        <Text variant="headline" numberOfLines={1} style={styles.headerTitle}>
          {document.title}
        </Text>
        <IconButton
          icon={Pencil}
          accessibilityLabel="Edit document"
          onPress={() =>
            router.push({ pathname: '/documents/[id]/edit', params: { id: document.id } })
          }
        />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}
      >
        <Animated.View entering={riseIn(0)}>
          {files.length > 0 ? (
            <DocumentGallery
              files={files}
              width={galleryWidth}
              hidden={!!spec.hideScans && !revealed}
              onReveal={() => void reveal(`Show your ${spec.label} scans`)}
              onOpen={(file) =>
                router.push({
                  pathname: '/documents/[id]/file/[fileId]',
                  params: { id: document.id, fileId: file.id },
                })
              }
            />
          ) : (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Add photos"
              onPress={() =>
                router.push({ pathname: '/documents/[id]/edit', params: { id: document.id } })
              }
              style={[
                styles.noFiles,
                { height: galleryWidth / 1.45, borderColor: colors.hairline },
              ]}
            >
              <ImagePlus size={32} color={colors.inkMuted} strokeWidth={1.4} />
              <Text variant="label" color="inkMuted">
                Add a scan or photo
              </Text>
            </Pressable>
          )}
        </Animated.View>

        <Animated.View entering={riseIn(1)} style={styles.identity}>
          <DocumentTypeIcon type={document.type} size={44} />
          <View style={styles.flex}>
            <Text variant="label" color="inkMuted">
              {spec.label}
            </Text>
            <Text variant="headline" numberOfLines={1}>
              {document.holderName || document.title}
            </Text>
          </View>
        </Animated.View>
        {document.expiresOn && (
          <Animated.View entering={riseIn(1)}>
            <ExpiryBadge expiresOn={document.expiresOn} />
          </Animated.View>
        )}

        <Animated.View entering={riseIn(2)}>
          <Panel>
            {number ? (
              <InfoRow label={spec.number.label}>
                <Text tabular style={styles.value} numberOfLines={1} selectable={false}>
                  {displayNumber}
                </Text>
                {sensitive && (
                  <IconAction
                    label={revealed ? 'Hide number' : 'Show number'}
                    icon={revealed ? EyeOff : Eye}
                    onPress={toggleReveal}
                  />
                )}
                <IconAction label={`Copy ${spec.number.label}`} icon={Copy} onPress={copyNumber} />
              </InfoRow>
            ) : null}
            <Rows
              rows={[
                spec.holderLabel && document.holderName
                  ? { key: 'holder', label: spec.holderLabel, value: document.holderName }
                  : null,
                spec.issuerLabel && document.issuer
                  ? { key: 'issuer', label: spec.issuerLabel, value: document.issuer }
                  : null,
                document.issuedOn
                  ? { key: 'issued', label: 'Issued on', value: formatLongDate(document.issuedOn) }
                  : null,
                document.expiresOn
                  ? {
                      key: 'expires',
                      label: spec.expiryLabel,
                      value: formatLongDate(document.expiresOn),
                    }
                  : null,
                ...extras,
              ]}
              leadingDivider={!!number}
              onCopy={(label, value) => secureCopy(value, label)}
            />
          </Panel>
        </Animated.View>

        {renewalIsOpen(document) && (
          <Animated.View entering={riseIn(3)}>
            <RenewalChecklist
              document={document}
              done={renewalDone}
              onToggle={(itemId, done) => toggleRenewal.mutate({ itemId, done })}
              documents={allDocuments}
              onOpenDocument={(other) =>
                router.push({ pathname: '/documents/[id]', params: { id: other.id } })
              }
              onAddDocument={(type) =>
                router.push({ pathname: '/documents/new', params: { type } })
              }
            />
          </Animated.View>
        )}

        {document.notes ? (
          <Animated.View entering={riseIn(3)}>
            <Panel>
              <Text variant="caption" color="inkMuted">
                Notes
              </Text>
              <Text>{document.notes}</Text>
            </Panel>
          </Animated.View>
        ) : null}

        <Animated.View entering={riseIn(4)} style={styles.actions}>
          {files.length > 0 && (
            <Button
              label="Share a copy"
              icon={Share2}
              variant="glass"
              fullWidth
              onPress={() =>
                router.push({ pathname: '/documents/[id]/share', params: { id: document.id } })
              }
            />
          )}
          <Button
            label={confirmDelete ? 'Tap again to delete' : 'Delete document'}
            icon={Trash2}
            variant={confirmDelete ? 'danger' : 'glass'}
            fullWidth
            loading={remove.isPending}
            onPress={handleDelete}
          />
        </Animated.View>
      </ScrollView>
    </Screen>
  );
}

interface RowData {
  key: string;
  label: string;
  value: string;
}

function Rows({
  rows,
  leadingDivider,
  onCopy,
}: {
  rows: (RowData | null)[];
  leadingDivider: boolean;
  onCopy: (label: string, value: string) => void;
}) {
  const visible = rows.filter((row): row is RowData => row != null);
  return (
    <>
      {visible.map((row, index) => (
        <View key={row.key} style={styles.rowGroup}>
          {(index > 0 || leadingDivider) && <Divider />}
          <InfoRow label={row.label}>
            <Text style={styles.value} numberOfLines={2}>
              {row.value}
            </Text>
            <IconAction
              label={`Copy ${row.label}`}
              icon={Copy}
              onPress={() => onCopy(row.label, row.value)}
            />
          </InfoRow>
        </View>
      ))}
    </>
  );
}

function Panel({ children }: { children: ReactNode }) {
  const { colors, radius } = useTheme();
  return (
    <View
      style={[styles.panel, { backgroundColor: colors.surfaceSunken, borderRadius: radius.lg }]}
    >
      {children}
    </View>
  );
}

function InfoRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={styles.infoRow}>
      <Text variant="caption" color="inkMuted">
        {label}
      </Text>
      <View style={styles.infoValue}>{children}</View>
    </View>
  );
}

function IconAction({
  label,
  icon: Icon,
  onPress,
}: {
  label: string;
  icon: typeof Copy;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} hitSlop={10} onPress={onPress}>
      <Icon size={19} color={colors.inkMuted} strokeWidth={1.7} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { gap: 4 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: SCREEN_GUTTER,
    paddingVertical: 8,
  },
  headerTitle: { flex: 1, textAlign: 'center' },
  content: { paddingHorizontal: SCREEN_GUTTER, gap: 16, paddingTop: 4 },
  noFiles: {
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  identity: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  flex: { flex: 1 },
  panel: { padding: 16, gap: 10 },
  rowGroup: { gap: 10 },
  infoRow: { gap: 4, paddingVertical: 2 },
  infoValue: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  value: { flex: 1 },
  actions: { gap: 10, marginTop: 4 },
});
