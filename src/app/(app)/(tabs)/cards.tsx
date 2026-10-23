import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { ChevronRight, CreditCard, Plus, Search, Snowflake } from 'lucide-react-native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CardDetailSheet, CardStack, type RevealedCard } from '@/components/cards';
import { OwnerBadge, PersonSwitcher } from '@/components/people';
import {
  EmptyState,
  TAB_BAR_CLEARANCE,
  TAB_BAR_HEIGHT,
  tabBarBottomPadding,
} from '@/components/common';
import {
  fadeIn,
  IconButton,
  PressableScale,
  riseIn,
  Screen,
  SCREEN_GUTTER,
  Skeleton,
  useAfterFirstFrame,
  Text,
  useTheme,
  useToast,
} from '@/design-system';
import { useCardMutations, useCards, useCardSecret } from '@/hooks/useCards';
import { useActiveProfile } from '@/hooks/useProfiles';
import { useSecureCopy } from '@/hooks/useSecureCopy';
import { useStableCallback } from '@/hooks/useStableCallback';
import type { CardSummary } from '@/interfaces';
import { formatExpiry } from '@/utils/expiry';
import { formatMoney } from '@/utils/money';

const REVEAL_SECONDS = 30;

export default function CardsScreen() {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { haptics } = useTheme();
  const toast = useToast();
  const { data: cards, isLoading } = useCards();
  const { update } = useCardMutations();
  const getSecret = useCardSecret();
  const secureCopy = useSecureCopy();

  const [focusedId, setFocusedId] = useState<string | null>(null);
  const [jumpRequest, setJumpRequest] = useState<{ id: string; key: number } | null>(null);
  const jumpTo = (id: string) => {
    setFocusedId(id);
    setJumpRequest((previous) => ({ id, key: (previous?.key ?? 0) + 1 }));
  };
  const [revealed, setRevealed] = useState<RevealedCard | null>(null);
  const [stackHeight, setStackHeight] = useState(0);
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailSession, setDetailSession] = useState(0);
  const knownIds = useRef<Set<string> | null>(null);
  const { focus } = useLocalSearchParams<{ focus?: string }>();

  const people = useActiveProfile();
  // The frame and a skeleton show at once; the stack mounts right after.
  const ready = useAfterFirstFrame();
  const list = people.filter(cards ?? []);
  const cardWidth = Math.min(width - SCREEN_GUTTER * 2, 400);
  const focused = list.find((card) => card.id === focusedId) ?? list[0] ?? null;
  const activeReveal = revealed && revealed.id === focused?.id ? revealed : null;

  // Bring a newly added card to the front.
  useEffect(() => {
    if (!cards) return;
    const previous = knownIds.current;
    knownIds.current = new Set(cards.map((card) => card.id));
    const added = previous ? cards.find((card) => !previous.has(card.id)) : undefined;
    if (added) jumpTo(added.id);
  }, [cards]);

  // A tapped reminder opens its card (adjusting state during render, once per request).
  const [handledFocus, setHandledFocus] = useState<string | null>(null);
  if (focus && focus !== handledFocus && cards?.some((card) => card.id === focus)) {
    setHandledFocus(focus);
    // Someone else's card: show everyone so it can be brought to the front.
    if (!list.some((card) => card.id === focus)) people.setActiveId(null);
    jumpTo(focus);
  } else if (!focus && handledFocus) {
    setHandledFocus(null);
  }
  useEffect(() => {
    if (focus && focus === handledFocus) router.setParams({ focus: undefined });
  }, [focus, handledFocus]);

  // Revealed details hide themselves.
  useEffect(() => {
    if (!revealed) return;
    const timer = setTimeout(() => setRevealed(null), REVEAL_SECONDS * 1000);
    return () => clearTimeout(timer);
  }, [revealed]);

  const toggleReveal = async (card: CardSummary) => {
    if (activeReveal?.id === card.id) {
      setRevealed(null);
      return;
    }
    const secret = await getSecret(card.id, 'Show card details');
    if (!secret) return;
    haptics.impact('light');
    setRevealed({ id: card.id, ...secret });
  };

  const copyNumber = async (card: CardSummary) => {
    const pan =
      activeReveal?.id === card.id
        ? activeReveal.pan
        : (await getSecret(card.id, 'Copy card number'))?.pan;
    if (pan) await secureCopy(pan, 'Card number');
  };

  const toggleFreeze = (card: CardSummary) => {
    update.mutate({ id: card.id, patch: { isFrozen: !card.isFrozen } });
    toast.show({
      message: card.isFrozen ? 'Unfrozen' : 'Marked as frozen',
      tone: 'info',
      icon: Snowflake,
    });
  };

  // Screens opened from the sheet (benefits, targets, lost card) can't sit above its
  // modal, so the sheet steps aside and comes back when they close.
  const reopenDetail = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (!reopenDetail.current) return;
      reopenDetail.current = false;
      setDetailOpen(true);
    }, []),
  );
  const fromDetail = (go: () => void) => {
    reopenDetail.current = true;
    setDetailOpen(false);
    go();
  };

  const openDetails = () => {
    setRevealed(null);
    setDetailSession((session) => session + 1);
    setDetailOpen(true);
  };

  // Stable handlers: the memoised stack only redraws when its cards or focus change.
  const handleFocusChange = useStableCallback((id: string) => {
    setRevealed(null);
    setFocusedId(id);
  });
  const handleToggleReveal = useStableCallback((card: CardSummary) => void toggleReveal(card));
  const handleCopy = useStableCallback((card: CardSummary) => void copyNumber(card));
  const handleToggleFreeze = useStableCallback(toggleFreeze);
  const handleOpenDetails = useStableCallback(openDetails);

  return (
    <Screen contentStyle={styles.content} edges={['top']}>
      <View style={styles.header}>
        <View style={styles.headerText}>
          {focused ? (
            <PressableScale
              accessibilityRole="button"
              accessibilityLabel={`${focused.nickname || focused.issuer} details`}
              onPress={openDetails}
              scaleTo={0.98}
            >
              <Animated.View key={focused.id} entering={fadeIn(0, { duration: 220 })}>
                <CardHeadline card={focused} />
              </Animated.View>
            </PressableScale>
          ) : (
            <Animated.View entering={riseIn(0)}>
              <Text variant="title">Cards</Text>
            </Animated.View>
          )}
        </View>
        <IconButton
          icon={Search}
          accessibilityLabel="Search cards"
          onPress={() => router.push({ pathname: '/search', params: { scope: 'cards' } })}
        />
        <IconButton
          icon={Plus}
          accessibilityLabel="Add card"
          onPress={() => router.push('/cards/new')}
        />
      </View>

      {people.hasFamily && (
        <PersonSwitcher
          profiles={people.profiles}
          active={people.active}
          onChange={people.setActiveId}
          onManage={() => router.push('/family')}
        />
      )}

      {isLoading || !ready ? (
        <View style={styles.loading}>
          <Skeleton height={cardWidth / 1.586} radius="card" />
          <Skeleton height={56} radius="card" />
          <Skeleton height={56} radius="card" />
        </View>
      ) : list.length === 0 ? (
        <Animated.View entering={riseIn(1)} style={styles.empty}>
          <EmptyState
            icon={CreditCard}
            title={people.active ? `No cards for ${people.active.name}` : 'Your wallet is empty'}
            body={
              people.active
                ? 'Add one for them, or switch to Everyone.'
                : 'Add a credit or debit card to see it here.'
            }
            actionLabel="Add card"
            onAction={() => router.push('/cards/new')}
          />
        </Animated.View>
      ) : (
        <Animated.View
          entering={riseIn(1)}
          style={styles.stackArea}
          onLayout={(event) => setStackHeight(event.nativeEvent.layout.height)}
        >
          {stackHeight > 0 && (
            <CardStack
              cards={list}
              width={cardWidth}
              height={stackHeight}
              bottomInset={TAB_BAR_HEIGHT + tabBarBottomPadding(insets.bottom)}
              focusedId={focused?.id ?? null}
              jumpRequest={jumpRequest}
              onFocusChange={handleFocusChange}
              revealed={activeReveal}
              onToggleReveal={handleToggleReveal}
              onCopy={handleCopy}
              onToggleFreeze={handleToggleFreeze}
              onOpenDetails={handleOpenDetails}
            />
          )}
        </Animated.View>
      )}

      <CardDetailSheet
        key={detailSession}
        card={focused}
        visible={detailOpen}
        onClose={() => setDetailOpen(false)}
        onEdit={(card) => {
          setDetailOpen(false);
          router.push({ pathname: '/cards/[id]/edit', params: { id: card.id } });
        }}
        onBenefit={(cardId, benefitId) =>
          fromDetail(() =>
            router.push({
              pathname: '/cards/[id]/benefit',
              params: benefitId ? { id: cardId, benefitId } : { id: cardId },
            }),
          )
        }
        onMilestone={(cardId, milestoneId) =>
          fromDetail(() =>
            router.push({
              pathname: '/cards/[id]/milestone',
              params: milestoneId ? { id: cardId, milestoneId } : { id: cardId },
            }),
          )
        }
        onLost={(cardId) =>
          fromDetail(() => router.push({ pathname: '/cards/[id]/lost', params: { id: cardId } }))
        }
        onOpenAccount={(accountId) => {
          setDetailOpen(false);
          router.push({ pathname: '/accounts/[id]', params: { id: accountId } });
        }}
      />
    </Screen>
  );
}

const KIND_LABELS: Record<CardSummary['kind'], string> = {
  credit: 'Credit',
  debit: 'Debit',
  prepaid: 'Prepaid',
  forex: 'Forex',
};

function ordinal(day: number): string {
  const suffix =
    day % 100 >= 11 && day % 100 <= 13 ? 'th' : (['th', 'st', 'nd', 'rd'][day % 10] ?? 'th');
  return `${day}${suffix}`;
}

/** Focused card's headline: available credit (or last 4) — the screen's contextual title. */
function CardHeadline({ card }: { card: CardSummary }) {
  const { colors } = useTheme();
  const hasLimit = card.creditLimit != null && card.creditLimit > 0;
  const available = hasLimit ? Math.max(card.creditLimit! - (card.outstanding ?? 0), 0) : null;
  const expiry = formatExpiry({ month: card.expMonth, year: card.expYear });
  const details = [
    hasLimit ? `available of ${formatMoney(card.creditLimit!)}` : `expires ${expiry}`,
    card.dueDay ? `due on the ${ordinal(card.dueDay)}` : null,
  ].filter(Boolean);

  return (
    <View style={styles.headline}>
      <View style={styles.headlineTop}>
        <OwnerBadge profileId={card.profileId} size={18} />
        <Text variant="label" color="inkMuted" numberOfLines={1} style={styles.flexText}>
          {card.nickname || card.issuer} · {KIND_LABELS[card.kind]}
        </Text>
      </View>
      <View style={styles.figureRow}>
        <Text variant="title" tabular numberOfLines={1} style={styles.figure}>
          {available != null ? formatMoney(available) : `•••• ${card.last4}`}
        </Text>
        <ChevronRight size={20} color={colors.inkSubtle} strokeWidth={1.8} />
      </View>
      <Text variant="caption" color="inkMuted" numberOfLines={1}>
        {details.join(' · ')}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  headlineTop: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  flexText: { flexShrink: 1 },
  content: { paddingTop: 8, gap: 8 },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, minHeight: 76 },
  headerText: { flex: 1 },
  headline: { gap: 1 },
  figureRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  figure: { flexShrink: 1 },
  loading: { marginTop: 60, gap: 10 },
  empty: { flex: 1, justifyContent: 'center', paddingBottom: TAB_BAR_CLEARANCE },
  stackArea: { flex: 1, marginHorizontal: -4 },
});
