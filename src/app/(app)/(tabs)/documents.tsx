import { router, useLocalSearchParams } from 'expo-router';
import { FileText, FolderOpen, Plus, Search } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { LinearTransition } from 'react-native-reanimated';

import { EmptyState, TAB_BAR_CLEARANCE } from '@/components/common';
import { DocumentTile } from '@/components/documents';
import { PersonSwitcher } from '@/components/people';
import { DOCUMENT_TYPE_ORDER, DOCUMENT_TYPES } from '@/constants/documentTypes';
import {
  Chip,
  fadeIn,
  fadeOut,
  IconButton,
  riseIn,
  Screen,
  SCREEN_GUTTER,
  Skeleton,
  Text,
} from '@/design-system';
import { useDocumentCovers, useDocuments } from '@/hooks/useDocuments';
import { useActiveProfile } from '@/hooks/useProfiles';
import type { DocumentRecord, DocumentType } from '@/interfaces';
import { expiryStatus } from '@/utils/dates';

const COLUMN_GAP = 12;

export default function DocumentsScreen() {
  const { width } = useWindowDimensions();
  const { data: documents, isLoading } = useDocuments();
  const people = useActiveProfile();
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

  const list = useMemo(() => people.filter(documents ?? []), [people, documents]);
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

      {isLoading ? (
        <View style={styles.grid}>
          <Skeleton width={tileWidth} height={tileWidth * 1.15} radius="lg" />
          <Skeleton width={tileWidth} height={tileWidth * 1.15} radius="lg" />
        </View>
      ) : list.length === 0 ? (
        <Animated.View entering={riseIn(1, { stagger: 80 })} style={styles.empty}>
          <EmptyState
            icon={FileText}
            title="No documents yet"
            body="Keep Aadhaar, PAN, passport and more — encrypted, always with you."
            actionLabel="Add document"
            onAction={() => router.push('/documents/new')}
          />
        </Animated.View>
      ) : (
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
          {presentTypes.length > 1 && (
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
          )}

          {/* A new person means a new grid: tiles never animate across a switch. */}
          <View key={people.activeId ?? 'everyone'} style={styles.grid}>
            {visible.map((document: DocumentRecord, index) => (
              <Animated.View
                key={document.id}
                entering={riseIn(index + 2, { stagger: 40 })}
                exiting={fadeOut()}
                layout={LinearTransition.duration(240)}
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
            ))}
          </View>
        </ScrollView>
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
  scroll: { gap: 14, paddingBottom: TAB_BAR_CLEARANCE + 16 },
  chips: { gap: 8, paddingHorizontal: SCREEN_GUTTER },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: COLUMN_GAP,
    paddingHorizontal: SCREEN_GUTTER,
  },
  empty: { flex: 1, justifyContent: 'center', paddingBottom: TAB_BAR_CLEARANCE },
});
