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

import { DocumentGallery, DocumentTypeIcon, ExpiryBadge } from '@/components/documents';
import { DOCUMENT_TYPES, FILE_ROLE_LABELS } from '@/constants/documentTypes';
import {
  Button,
  Divider,
  IconButton,
  riseIn,
  Screen,
  SCREEN_GUTTER,
  Sheet,
  Text,
  useTheme,
  useToast,
} from '@/design-system';
import { useConfirmIdentity } from '@/hooks/useConfirmIdentity';
import {
  useDocument,
  useDocumentFiles,
  useDocumentMutations,
  useShareDocumentFile,
} from '@/hooks/useDocuments';
import { useSecureCopy } from '@/hooks/useSecureCopy';
import type { DocumentFile } from '@/interfaces';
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
  const shareFile = useShareDocumentFile();

  const [revealed, setRevealed] = useState(false);
  const [page, setPage] = useState(0);
  const [shareOpen, setShareOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!revealed) return;
    const timer = setTimeout(() => setRevealed(false), REVEAL_SECONDS * 1000);
    return () => clearTimeout(timer);
  }, [revealed]);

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
  const shareTarget: DocumentFile | undefined = files[Math.min(page, files.length - 1)];

  const toggleReveal = async () => {
    if (revealed) return setRevealed(false);
    if (await confirmIdentity(`Show ${spec.number.label}`)) {
      haptics.impact('light');
      setRevealed(true);
    }
  };

  const copyNumber = async () => {
    if (sensitive && !revealed && !(await confirmIdentity(`Copy ${spec.number.label}`))) return;
    await secureCopy(number, spec.number.label);
  };

  const share = async () => {
    if (!shareTarget) return;
    setShareOpen(false);
    try {
      await shareFile(shareTarget, document.title);
    } catch {
      toast.show({ message: "Couldn't open the share sheet.", tone: 'error' });
    }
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
              onIndexChange={setPage}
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
          {shareTarget && (
            <Button
              label="Share a copy"
              icon={Share2}
              variant="glass"
              fullWidth
              onPress={() => setShareOpen(true)}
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

      <Sheet visible={shareOpen} onClose={() => setShareOpen(false)} title="Share a copy?">
        <View style={styles.sheetBody}>
          <Text color="inkMuted">
            This shares an unencrypted copy of the{' '}
            {shareTarget ? FILE_ROLE_LABELS[shareTarget.role].toLowerCase() : 'file'}
            {files.length > 1 ? ' you are viewing' : ''}. Whoever receives it can keep it.
          </Text>
          <Button label="Share" icon={Share2} fullWidth onPress={share} />
          <Button label="Cancel" variant="ghost" fullWidth onPress={() => setShareOpen(false)} />
        </View>
      </Sheet>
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
  sheetBody: { gap: 12 },
});
