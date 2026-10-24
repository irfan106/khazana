import { router, useLocalSearchParams } from 'expo-router';
import { Check, EyeOff, FileText, Pencil, Share2, X } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { FormSkeleton } from '@/components/common';
import { MaskEditor, ShareLabel } from '@/components/documents';
import { DOCUMENT_TYPES, FILE_ROLE_LABELS } from '@/constants/documentTypes';
import {
  Button,
  Chip,
  GlassSurface,
  IconButton,
  PressableScale,
  Screen,
  SCREEN_GUTTER,
  Switch,
  Text,
  useTheme,
  useToast,
} from '@/design-system';
import { useShareCopy, useSuggestMasks } from '@/hooks/useDocumentSharing';
import { useDocument, useDocumentFiles } from '@/hooks/useDocuments';
import { useDocumentScreenGate } from '@/hooks/useDocumentScreenGate';
import { useScreenProtection } from '@/hooks/useScreenProtection';
import type { DocumentFile } from '@/interfaces';
import type { MaskRect } from '@/utils/masking';

type Box = MaskRect & { auto?: boolean };

/**
 * Share a copy of one document with parts hidden: the number (all but its last
 * four, found on the scan automatically) and anything else boxed by hand, plus
 * an optional line written across it.
 */
export default function ShareDocumentScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { colors } = useTheme();
  const document = useDocument(id);
  // The pages here show the full number until masked: same check as revealing them.
  const { allowed, checked } = useDocumentScreenGate(id, document, 'Share');
  const { data: files = [] } = useDocumentFiles(id);
  const suggestMasks = useSuggestMasks();
  const shareCopy = useShareCopy();
  useScreenProtection();

  const images = files.filter((file) => file.mime === 'image/jpeg');
  const pdfs = files.filter((file) => file.mime === 'application/pdf');
  const sensitive = document ? !!DOCUMENT_TYPES[document.type].number.sensitive : false;
  // Aadhaar numbers can be spotted on the scan even when the number wasn't saved.
  const canHideNumber = !!document && (!!document.number || document.type === 'aadhaar');

  const [excluded, setExcluded] = useState<Set<string>>(new Set());
  const [boxes, setBoxes] = useState<Record<string, Box[]>>({});
  const [hideNumber, setHideNumber] = useState(sensitive);
  const [finding, setFinding] = useState(false);
  const [found, setFound] = useState<number | null>(null);
  const [drawingOn, setDrawingOn] = useState<string | null>(null);
  const [label, setLabel] = useState('');
  const [asPdf, setAsPdf] = useState(false);
  const [sharing, setSharing] = useState(false);
  const searched = useRef(false);

  const included = images.filter((file) => !excluded.has(file.id));
  const includedPdfs = pdfs.filter((file) => !excluded.has(file.id));
  const canBePhoto = included.length === 1 && includedPdfs.length === 0;
  const pageWidth = width - SCREEN_GUTTER * 2 - 28;

  async function findNumber(pages: DocumentFile[]) {
    if (!document) return;
    setFinding(true);
    let total = 0;
    const next: Record<string, Box[]> = {};
    for (const page of pages) {
      try {
        const masks = await suggestMasks(page, {
          number: document.number,
          digitGroups: document.type === 'aadhaar',
        });
        next[page.id] = masks.map((mask) => ({ ...mask, auto: true }));
        total += masks.length;
      } catch {
        next[page.id] = [];
      }
    }
    setBoxes((current) => {
      const merged = { ...current };
      for (const [fileId, autoBoxes] of Object.entries(next)) {
        merged[fileId] = [...(current[fileId] ?? []).filter((box) => !box.auto), ...autoBoxes];
      }
      return merged;
    });
    setFound(total);
    setFinding(false);
  }

  // Look for the number once the pages are known, if hiding it is on.
  useEffect(() => {
    if (!allowed || !hideNumber || !canHideNumber || images.length === 0 || searched.current) {
      return;
    }
    searched.current = true;
    void findNumber(images);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allowed, hideNumber, canHideNumber, images.length]);

  const toggleHideNumber = (next: boolean) => {
    setHideNumber(next);
    if (next) {
      void findNumber(images);
    } else {
      setFound(null);
      setBoxes((current) =>
        Object.fromEntries(
          Object.entries(current).map(([fileId, list]) => [fileId, list.filter((b) => !b.auto)]),
        ),
      );
    }
  };

  const toggleIncluded = (fileId: string) =>
    setExcluded((current) => {
      const next = new Set(current);
      if (next.has(fileId)) next.delete(fileId);
      else next.add(fileId);
      return next;
    });

  const share = async () => {
    if (!document || included.length + includedPdfs.length === 0) return;
    setSharing(true);
    setDrawingOn(null);
    try {
      const result = await shareCopy(
        [
          {
            pages: included.map((file) => ({ file, masks: boxes[file.id] ?? [] })),
            pdfs: includedPdfs,
          },
        ],
        { title: document.title, label, asImage: canBePhoto && !asPdf },
        { confirmed: checked },
      );
      // Null: the identity check was cancelled; nothing was shared.
      if (result && result.skipped > 0) {
        toast.show({ message: 'A password-protected PDF was left out.', tone: 'info' });
      }
    } catch {
      toast.show({ message: "Couldn't prepare the copy. Try again.", tone: 'error' });
    } finally {
      setSharing(false);
    }
  };

  const status = finding
    ? 'Looking for the number on the scan…'
    : found == null
      ? 'Shows only the last 4 characters, like a masked Aadhaar.'
      : found > 0
        ? `Hidden in ${found} place${found === 1 ? '' : 's'}. Check each page below.`
        : "Couldn't find the number on the scan. Draw over it yourself below.";

  if (!document) return <Screen>{null}</Screen>;
  if (!allowed) {
    return (
      <Screen padded={false} contentStyle={styles.screen}>
        <View style={styles.header}>
          <IconButton icon={X} accessibilityLabel="Close" onPress={() => router.back()} />
          <Text variant="headline" numberOfLines={1} style={styles.title}>
            Share a copy
          </Text>
          <View style={styles.spacer} />
        </View>
        <FormSkeleton />
      </Screen>
    );
  }

  return (
    <Screen padded={false} contentStyle={styles.screen}>
      <View style={styles.header}>
        <IconButton icon={X} accessibilityLabel="Close" onPress={() => router.back()} />
        <Text variant="headline" numberOfLines={1} style={styles.title}>
          Share a copy
        </Text>
        <View style={styles.spacer} />
      </View>

      <ScrollView
        scrollEnabled={drawingOn == null}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}
      >
        <Text color="inkMuted">
          The copy isn&apos;t encrypted — whoever gets it can keep it. Hide what they don&apos;t
          need.
        </Text>

        {images.length > 0 && canHideNumber ? (
          <GlassSurface style={styles.option}>
            <View style={styles.optionText}>
              <Text variant="bodyStrong">Hide {DOCUMENT_TYPES[document.type].number.label}</Text>
              <Text variant="caption" color={found === 0 ? 'warning' : 'inkMuted'}>
                {status}
              </Text>
            </View>
            <Switch
              value={hideNumber}
              onValueChange={toggleHideNumber}
              disabled={finding}
              accessibilityLabel="Hide the number"
            />
          </GlassSurface>
        ) : null}

        {images.map((file) => {
          const isIncluded = !excluded.has(file.id);
          const drawing = drawingOn === file.id;
          const manual = (boxes[file.id] ?? []).filter((box) => !box.auto).length;
          return (
            <GlassSurface key={file.id} style={styles.page}>
              <View style={styles.pageHead}>
                <Text variant="label" style={styles.flex}>
                  {FILE_ROLE_LABELS[file.role]}
                </Text>
                {files.length > 1 && (
                  <IncludeTick checked={isIncluded} onPress={() => toggleIncluded(file.id)} />
                )}
              </View>
              {isIncluded && (
                <>
                  <MaskEditor
                    fileId={file.id}
                    width={pageWidth}
                    masks={boxes[file.id] ?? []}
                    drawing={drawing}
                    onChange={(masks) => setBoxes((current) => ({ ...current, [file.id]: masks }))}
                  />
                  {drawing && (
                    <Text variant="caption" color="inkMuted">
                      Drag over anything to hide. Tap a box to remove it.
                    </Text>
                  )}
                  <View style={styles.pageActions}>
                    <Button
                      label={drawing ? 'Done' : 'Hide more'}
                      icon={drawing ? Check : Pencil}
                      variant={drawing ? 'primary' : 'glass'}
                      size="sm"
                      onPress={() => setDrawingOn(drawing ? null : file.id)}
                    />
                    {manual > 0 && (
                      <Button
                        label="Clear my boxes"
                        variant="ghost"
                        size="sm"
                        onPress={() =>
                          setBoxes((current) => ({
                            ...current,
                            [file.id]: (current[file.id] ?? []).filter((box) => box.auto),
                          }))
                        }
                      />
                    )}
                  </View>
                </>
              )}
            </GlassSurface>
          );
        })}

        {pdfs.map((file, index) => (
          <GlassSurface key={file.id} style={styles.option}>
            <FileText size={22} strokeWidth={1.6} color={colors.inkMuted} />
            <View style={styles.optionText}>
              <Text variant="bodyStrong">PDF{pdfs.length > 1 ? ` ${index + 1}` : ''}</Text>
              <Text variant="caption" color="inkMuted">
                Shared as it is — parts of a PDF can&apos;t be hidden. The line below is added.
              </Text>
            </View>
            {files.length > 1 && (
              <IncludeTick
                checked={!excluded.has(file.id)}
                onPress={() => toggleIncluded(file.id)}
              />
            )}
          </GlassSurface>
        ))}

        <ShareLabel value={label} onChange={setLabel} />

        {canBePhoto && (
          <View style={styles.formats}>
            <Text variant="caption" color="inkMuted">
              Send as
            </Text>
            <Chip label="Photo" selected={!asPdf} onPress={() => setAsPdf(false)} />
            <Chip label="PDF" selected={asPdf} onPress={() => setAsPdf(true)} />
          </View>
        )}

        <Button
          label="Share copy"
          icon={hideNumber || label ? EyeOff : Share2}
          fullWidth
          loading={sharing}
          disabled={finding || included.length + includedPdfs.length === 0}
          onPress={share}
        />
      </ScrollView>
    </Screen>
  );
}

function IncludeTick({ checked, onPress }: { checked: boolean; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <PressableScale
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      accessibilityLabel="Include in the copy"
      hitSlop={8}
      onPress={onPress}
      style={styles.include}
    >
      <Text variant="caption" color="inkMuted">
        Include
      </Text>
      <View
        style={[
          styles.tick,
          checked
            ? { backgroundColor: colors.primary, borderColor: colors.primary }
            : { borderColor: colors.inkSubtle },
        ]}
      >
        {checked && <Check size={13} color={colors.onPrimary} strokeWidth={3} />}
      </View>
    </PressableScale>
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
  title: { flex: 1, textAlign: 'center' },
  spacer: { width: 48 },
  content: { paddingHorizontal: SCREEN_GUTTER, gap: 16, paddingTop: 4 },
  option: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
  optionText: { flex: 1, gap: 2 },
  page: { padding: 14, gap: 10 },
  pageHead: { flexDirection: 'row', alignItems: 'center' },
  pageActions: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  flex: { flex: 1 },
  include: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  tick: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  formats: { flexDirection: 'row', alignItems: 'center', gap: 8 },
});
