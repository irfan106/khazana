import { router, useLocalSearchParams } from 'expo-router';
import { FileText, FolderOpen, Plus, Search } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { FlatList, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { EmptyState, TAB_BAR_CLEARANCE } from '@/components/common';
import { DocumentTile } from '@/components/documents';
import { PersonSwitcher } from '@/components/people';
import { DOCUMENT_TYPE_ORDER, DOCUMENT_TYPES } from '@/constants/documentTypes';
import {
  Chip,
  fadeIn,
  IconButton,
  riseIn,
  Screen,
  SCREEN_GUTTER,
  Skeleton,
  Text,
  useAfterFirstFrame,
} from '@/design-system';
import { useDocumentCovers, useDocuments } from '@/hooks/useDocuments';
import { useActiveProfile } from '@/hooks/useProfiles';
import type { DocumentRecord, DocumentType } from '@/interfaces';
import { expiryStatus } from '@/utils/dates';

const COLUMN_GAP = 12;
/** Only the first screenful rises in; tiles further down just appear as you scroll. */
const ANIMATED_TILES = 6;
const SKELETON_TILES = 4;

export default function DocumentsScreen() {
  const { width } = useWindowDimensions();
  const { data: documents, isLoading } = useDocuments();
  const people = useActiveProfile();
  // The frame and a skeleton show at once; the grid mounts right after.
  const ready = useAfterFirstFrame();
  const { data: covers = {} } = useDocumentCovers();
  const [filter, setFilter] = useState<DocumentType | 'all'>('all');
  const { type: requestedType } = useLocalSearchParams<{ type?: DocumentType }>();

  // Opened from Home with a type: show that filter (adjusting state during render, once per request).
  const [handledType, setHandledType] = useState<string | null>(null);
  if (requestedType && requestedType !== handledType) {
    setHandledType(requestedType);
    setFilter(requestedType);
  } else if (!requestedType && handledType) {
    setHandledType(null);
  }
  useEffect(() => {
    if (requestedType && requestedType === handledType) router.setParams({ type: undefined });
  }, [requestedType, handledType]);

  const list = people.filter(documents ?? []);
  const presentTypes = DOCUMENT_TYPE_ORDER.filter((type) => list.some((doc) => doc.type === type));
  const activeFilter = filter !== 'all' && presentTypes.includes(filter) ? filter : 'all';
  const visible = activeFilter === 'all' ? list : list.filter((doc) => doc.type === activeFilter);
  const tileWidth = (width - SCREEN_GUTTER * 2 - COLUMN_GAP) / 2;
  const attention = list.filter(
    (doc) => doc.expiresOn && expiryStatus(doc.expiresOn) !== 'valid',
  ).length;

  return (
    <Screen padded={false} contentStyle={styles.content} edges={['top']}>
      <View style={styles.header}>
        <Animated.View entering={riseIn(0)} style={styles.headerText}>
          <Text variant="title">Documents</Text>
          {list.length > 0 && (
            <Text variant="caption" color={attention > 0 ? 'warning' : 'inkMuted'}>
              {attention > 0
                ? `${attention} need${attention === 1 ? 's' : ''} attention · ${list.length} total`
                : `${list.length} kept safe`}
            </Text>
          )}
        </Animated.View>
        <IconButton
          icon={FolderOpen}
          accessibilityLabel="Bundles"
          onPress={() => router.push('/bundles')}
        />
        <IconButton
          icon={Search}
          accessibilityLabel="Search documents"
          onPress={() => router.push({ pathname: '/search', params: { scope: 'documents' } })}
        />
        <IconButton
          icon={Plus}
          accessibilityLabel="Add document"
          onPress={() => router.push('/documents/new')}
        />
      </View>

      {people.hasFamily && (
        <View style={styles.switcher}>
          <PersonSwitcher
            profiles={people.profiles}
            active={people.active}
            onChange={people.setActiveId}
            onManage={() => router.push('/family')}
          />
        </View>
      )}

      {isLoading || !ready ? (
        <View style={styles.grid}>
          {Array.from({ length: SKELETON_TILES }, (_, index) => (
            <Skeleton key={index} width={tileWidth} height={tileWidth * 1.15} radius="lg" />
          ))}
        </View>
      ) : list.length === 0 ? (
        <Animated.View entering={riseIn(1, { stagger: 80 })} style={styles.empty}>
          <EmptyState
            icon={FileText}
            title={people.active ? `No documents for ${people.active.name}` : 'No documents yet'}
            body="Keep Aadhaar, PAN, passport and more — encrypted, always with you."
            actionLabel="Add document"
            onAction={() => router.push('/documents/new')}
          />
        </Animated.View>
      ) : (
        // Virtualised: only the tiles on screen (and a little beyond) are drawn, so a
        // vault with 50 documents opens as fast as one with 4. A new person or filter
        // means a fresh list.
        <FlatList
          key={`${people.activeId ?? 'everyone'}:${activeFilter}`}
          data={visible}
          keyExtractor={(document) => document.id}
          numColumns={2}
          columnWrapperStyle={styles.row}
          contentContainerStyle={styles.scroll}
          showsVerticalScrollIndicator={false}
          initialNumToRender={6}
          maxToRenderPerBatch={6}
          windowSize={5}
          removeClippedSubviews
          ListHeaderComponent={
            presentTypes.length > 1 ? (
              <Animated.View entering={fadeIn(1)}>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.chips}
                >
                  <Chip
                    label="All"
                    selected={activeFilter === 'all'}
                    onPress={() => setFilter('all')}
                  />
                  {presentTypes.map((type) => (
                    <Chip
                      key={type}
                      label={DOCUMENT_TYPES[type].shortLabel}
                      selected={activeFilter === type}
                      onPress={() => setFilter(type)}
                    />
                  ))}
                </ScrollView>
              </Animated.View>
            ) : null
          }
          renderItem={({ item: document, index }: { item: DocumentRecord; index: number }) => (
            <Animated.View
              entering={index < ANIMATED_TILES ? riseIn(index + 1, { stagger: 40 }) : undefined}
            >
              <DocumentTile
                document={document}
                cover={covers[document.id]}
                width={tileWidth}
                onPress={() =>
                  router.push({ pathname: '/documents/[id]', params: { id: document.id } })
                }
              />
            </Animated.View>
          )}
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  switcher: { paddingHorizontal: SCREEN_GUTTER },
  content: { paddingTop: 8, gap: 12 },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    paddingHorizontal: SCREEN_GUTTER,
  },
  headerText: { flex: 1, gap: 2 },
  scroll: { gap: COLUMN_GAP, paddingBottom: TAB_BAR_CLEARANCE + 16 },
  row: { gap: COLUMN_GAP, paddingHorizontal: SCREEN_GUTTER },
  chips: { gap: 8, paddingHorizontal: SCREEN_GUTTER },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: COLUMN_GAP,
    paddingHorizontal: SCREEN_GUTTER,
  },
  empty: { flex: 1, justifyContent: 'center', paddingBottom: TAB_BAR_CLEARANCE },
});
