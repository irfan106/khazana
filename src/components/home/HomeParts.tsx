import {
  AlertTriangle,
  CalendarClock,
  ChevronRight,
  CreditCard,
  type LucideIcon,
} from 'lucide-react-native';
import type { ReactNode } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { BenefitIcon, CardFace, themeOf, toFaceData } from '@/components/cards';
import { DocumentTypeIcon } from '@/components/documents';
import { DOCUMENT_TYPES } from '@/constants/documentTypes';
import {
  Divider,
  GlassSurface,
  PressableScale,
  SCREEN_GUTTER,
  Text,
  useTheme,
} from '@/design-system';
import type { BenefitCategory, CardSummary, DocumentType } from '@/interfaces';
import type { AttentionItem } from '@/utils/attention';
import { BENEFIT_CATEGORY_LABELS } from '@/utils/benefits';
import { formatMoney } from '@/utils/money';

/** Section caption with an optional "See all" link. */
export function HomeSection({
  title,
  count,
  onSeeAll,
  seeAllLabel = 'See all',
  children,
}: {
  title: string;
  count?: number;
  onSeeAll?: () => void;
  seeAllLabel?: string;
  children: ReactNode;
}) {
  const { colors } = useTheme();
  return (
    <View style={styles.section}>
      <View style={styles.sectionHead}>
        <Text variant="overline" color="inkMuted" uppercase>
          {title}
          {count != null ? `  ·  ${count}` : ''}
        </Text>
        {onSeeAll && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${seeAllLabel}, ${title.toLowerCase()}`}
            hitSlop={8}
            onPress={onSeeAll}
            style={styles.seeAll}
          >
            <Text variant="caption" color="primary">
              {seeAllLabel}
            </Text>
            <ChevronRight size={14} color={colors.primary} strokeWidth={2} />
          </Pressable>
        )}
      </View>
      {children}
    </View>
  );
}

const RING = 64;
const RING_STROKE = 7;

/** Available credit up top, with how much of the limit is used as a ring. */
export function SummaryPanel({
  limit,
  used,
  cardCount,
  documentCount,
}: {
  limit: number;
  used: number;
  cardCount: number;
  documentCount: number;
}) {
  const { colors } = useTheme();
  const ratio = limit > 0 ? Math.min(used / limit, 1) : 0;
  const tone = ratio > 0.7 ? colors.danger : ratio > 0.3 ? colors.warning : colors.success;
  const r = (RING - RING_STROKE) / 2;
  const circumference = 2 * Math.PI * r;
  const counts = `${cardCount} card${cardCount === 1 ? '' : 's'} · ${documentCount} doc${documentCount === 1 ? '' : 's'}`;

  return (
    <GlassSurface elevation="lifted" style={styles.summary}>
      <View style={styles.summaryText}>
        <Text variant="overline" color="inkMuted" uppercase>
          {limit > 0 ? 'Available credit' : 'Your vault'}
        </Text>
        <Text variant="figure" tabular numberOfLines={1} adjustsFontSizeToFit>
          {limit > 0 ? formatMoney(Math.max(limit - used, 0)) : counts}
        </Text>
        {limit > 0 && (
          <Text variant="caption" color="inkMuted" numberOfLines={1}>
            of {formatMoney(limit)} · {counts}
          </Text>
        )}
      </View>
      {limit > 0 && (
        <View
          style={styles.ring}
          accessible
          accessibilityLabel={`${Math.round(ratio * 100)} percent of credit used`}
        >
          <Svg width={RING} height={RING}>
            <Circle
              cx={RING / 2}
              cy={RING / 2}
              r={r}
              stroke={colors.surfaceSunken}
              strokeWidth={RING_STROKE}
              fill="none"
            />
            <Circle
              cx={RING / 2}
              cy={RING / 2}
              r={r}
              stroke={tone}
              strokeWidth={RING_STROKE}
              strokeLinecap="round"
              strokeDasharray={`${circumference * ratio} ${circumference}`}
              rotation={-90}
              origin={`${RING / 2}, ${RING / 2}`}
              fill="none"
            />
          </Svg>
          <View style={styles.ringLabel}>
            <Text variant="label" tabular>
              {Math.round(ratio * 100)}%
            </Text>
            <Text variant="caption" color="inkMuted" style={styles.ringCaption}>
              used
            </Text>
          </View>
        </View>
      )}
    </GlassSurface>
  );
}

/** Round frosted button with a caption underneath. */
export function RoundAction({
  icon: Icon,
  label,
  onPress,
}: {
  icon: LucideIcon;
  label: string;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      scaleTo={0.92}
      style={styles.action}
    >
      <View
        style={[
          styles.actionCircle,
          { backgroundColor: colors.surface, borderColor: colors.glassBorder },
        ]}
      >
        <Icon size={22} color={colors.ink} strokeWidth={1.7} />
      </View>
      <Text variant="caption" color="ink" numberOfLines={1}>
        {label}
      </Text>
    </PressableScale>
  );
}

const MINI_CARD = 150;

/** Swipeable row of mini cards; tapping one opens it in the Cards tab. */
export function CardsRow({
  cards,
  onOpen,
}: {
  cards: CardSummary[];
  onOpen: (card: CardSummary) => void;
}) {
  // Virtualised: the cards past the screen edge are drawn as you scroll to them.
  return (
    <FlatList
      horizontal
      data={cards}
      keyExtractor={(card) => card.id}
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.cardsRow}
      style={styles.bleed}
      initialNumToRender={3}
      maxToRenderPerBatch={3}
      windowSize={3}
      renderItem={({ item: card }) => (
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel={`${card.nickname || card.issuer}, ending ${card.last4}`}
          onPress={() => onOpen(card)}
          scaleTo={0.95}
        >
          <CardFace data={toFaceData(card)} theme={themeOf(card)} width={MINI_CARD} />
        </PressableScale>
      )}
    />
  );
}

const ATTENTION_ICONS: Record<'bill' | 'card', LucideIcon> = {
  bill: CalendarClock,
  card: CreditCard,
};

/** Bills and expiries, most urgent first. */
export function AttentionList({
  items,
  onOpen,
}: {
  items: AttentionItem[];
  onOpen: (item: AttentionItem) => void;
}) {
  const { colors } = useTheme();
  return (
    <GlassSurface style={styles.panel}>
      {items.map((item, index) => {
        const past = item.days < 0;
        const urgent = past || item.days <= 3;
        const Icon = item.kind === 'document' ? null : ATTENTION_ICONS[item.kind];
        return (
          <View key={item.key}>
            {index > 0 && <Divider inset={46} />}
            <PressableScale
              accessibilityRole="button"
              accessibilityLabel={`${item.title}, ${item.status}`}
              onPress={() => onOpen(item)}
              scaleTo={0.98}
            >
              <View style={styles.attentionRow}>
                {Icon ? (
                  <View style={[styles.attentionIcon, { backgroundColor: colors.primarySoft }]}>
                    <Icon size={16} color={colors.primary} strokeWidth={1.7} />
                  </View>
                ) : (
                  <DocumentTypeIcon type={item.documentType ?? 'custom'} size={32} />
                )}
                <Text numberOfLines={1} style={styles.attentionTitle}>
                  {item.title}
                </Text>
                <View style={styles.attentionStatus}>
                  {past && <AlertTriangle size={13} color={colors.danger} strokeWidth={2} />}
                  <Text
                    variant="caption"
                    color={past ? 'danger' : urgent ? 'warning' : 'inkMuted'}
                    numberOfLines={1}
                  >
                    {item.status}
                  </Text>
                </View>
              </View>
            </PressableScale>
          </View>
        );
      })}
    </GlassSurface>
  );
}

/** Spend categories you have perks for; each opens the best card for it. */
export function BenefitChips({
  categories,
  onOpen,
}: {
  categories: BenefitCategory[];
  onOpen: (category: BenefitCategory) => void;
}) {
  const { colors } = useTheme();
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.tiles}
      style={styles.bleed}
    >
      {categories.map((category) => (
        <PressableScale
          key={category}
          accessibilityRole="button"
          accessibilityLabel={`Best card for ${BENEFIT_CATEGORY_LABELS[category]}`}
          onPress={() => onOpen(category)}
          scaleTo={0.95}
          style={[
            styles.benefitChip,
            { backgroundColor: colors.surface, borderColor: colors.glassBorder },
          ]}
        >
          <BenefitIcon category={category} size={28} />
          <Text variant="label" numberOfLines={1}>
            {BENEFIT_CATEGORY_LABELS[category]}
          </Text>
        </PressableScale>
      ))}
    </ScrollView>
  );
}

export interface DocumentTypeSummary {
  type: DocumentType;
  count: number;
  /** How many have expired. */
  expired: number;
  /** How many expire soon (not yet expired). */
  expiring: number;
}

const TILE_WIDTH = 104;

/**
 * One frosted tile per document type you keep: icon, name, count, and a small
 * red / amber badge when any of them has expired or expires soon.
 */
export function DocumentTypeTiles({
  types,
  onOpen,
}: {
  types: DocumentTypeSummary[];
  onOpen: (type: DocumentType) => void;
}) {
  const { colors } = useTheme();
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.tiles}
      style={styles.bleed}
    >
      {types.map(({ type, count, expired, expiring }) => {
        const flagged = expired > 0 ? expired : expiring;
        const flagTone = expired > 0 ? colors.danger : colors.warning;
        const status =
          expired > 0 ? `${expired} expired` : expiring > 0 ? `${expiring} expiring` : null;
        return (
          <PressableScale
            key={type}
            accessibilityRole="button"
            accessibilityLabel={`${DOCUMENT_TYPES[type].label}, ${count} saved${status ? `, ${status}` : ''}`}
            onPress={() => onOpen(type)}
            scaleTo={0.95}
          >
            <GlassSurface style={styles.tile}>
              <DocumentTypeIcon type={type} size={40} />
              <View style={styles.tileText}>
                <Text variant="label" numberOfLines={1}>
                  {DOCUMENT_TYPES[type].shortLabel}
                </Text>
                <Text
                  variant="caption"
                  numberOfLines={1}
                  style={{ color: status ? flagTone : colors.inkMuted }}
                >
                  {status ?? (count === 1 ? '1 saved' : `${count} saved`)}
                </Text>
              </View>
              {flagged > 0 && <View style={[styles.flag, { backgroundColor: flagTone }]} />}
            </GlassSurface>
          </PressableScale>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  section: { gap: 10 },
  sectionHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  seeAll: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  summary: { padding: 20, flexDirection: 'row', alignItems: 'center', gap: 16 },
  summaryText: { flex: 1, gap: 4 },
  ring: { width: RING, height: RING, alignItems: 'center', justifyContent: 'center' },
  ringLabel: { position: 'absolute', alignItems: 'center' },
  ringCaption: { fontSize: 10, lineHeight: 12 },
  action: { flex: 1, alignItems: 'center', gap: 8 },
  actionCircle: {
    width: 58,
    height: 58,
    borderRadius: 29,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth * 2,
  },
  // Rows that scroll sideways run edge to edge, padded back to the gutter.
  bleed: { marginHorizontal: -SCREEN_GUTTER },
  cardsRow: { gap: 12, paddingHorizontal: SCREEN_GUTTER },
  tiles: { gap: 10, paddingHorizontal: SCREEN_GUTTER },
  tile: { width: TILE_WIDTH, padding: 12, gap: 10 },
  benefitChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingLeft: 6,
    paddingRight: 14,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth * 2,
  },
  tileText: { gap: 2 },
  flag: { position: 'absolute', top: 12, right: 12, width: 8, height: 8, borderRadius: 4 },
  panel: { paddingHorizontal: 16, paddingVertical: 4 },
  attentionRow: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 11 },
  attentionIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  attentionTitle: { flex: 1 },
  attentionStatus: { flexDirection: 'row', alignItems: 'center', gap: 4 },
});
