import {
  Armchair,
  Clapperboard,
  Fuel,
  type LucideIcon,
  Plane,
  Plus,
  Receipt,
  ShoppingBag,
  ShoppingCart,
  Smartphone,
  Sparkles,
  Target,
  UtensilsCrossed,
} from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';

import { Divider, ProgressBar, Text, useTheme } from '@/design-system';
import type { BenefitCategory, CardBenefit, CardMilestone } from '@/interfaces';
import {
  BENEFIT_CATEGORY_LABELS,
  formatRate,
  milestoneProgress,
  MONTH_NAMES,
  monthsUntilRenewal,
} from '@/utils/benefits';
import { formatMoney } from '@/utils/money';

export const BENEFIT_ICONS: Record<BenefitCategory, LucideIcon> = {
  online: ShoppingBag,
  dining: UtensilsCrossed,
  travel: Plane,
  fuel: Fuel,
  groceries: ShoppingCart,
  entertainment: Clapperboard,
  utilities: Receipt,
  upi: Smartphone,
  lounge: Armchair,
  other: Sparkles,
};

export function BenefitIcon({ category, size = 32 }: { category: BenefitCategory; size?: number }) {
  const { colors } = useTheme();
  const Icon = BENEFIT_ICONS[category];
  return (
    <View
      style={[
        styles.icon,
        { width: size, height: size, borderRadius: size / 2, backgroundColor: colors.primarySoft },
      ]}
    >
      <Icon size={size * 0.5} color={colors.primary} strokeWidth={1.7} />
    </View>
  );
}

/** "Online shopping · Flipkart". */
export const benefitTitle = (benefit: CardBenefit) =>
  benefit.merchant
    ? `${BENEFIT_CATEGORY_LABELS[benefit.category]} · ${benefit.merchant}`
    : BENEFIT_CATEGORY_LABELS[benefit.category];

/** Rate pill at the right of a perk row. */
export function RatePill({ rate }: { rate: number | null }) {
  const { colors } = useTheme();
  const label = formatRate(rate);
  if (!label) return null;
  return (
    <View style={[styles.pill, { backgroundColor: colors.primarySoft }]}>
      <Text variant="label" color="primary" tabular>
        {label}
      </Text>
    </View>
  );
}

function AddRow({ label, onPress }: { label: string; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={6}
      style={styles.add}
    >
      <Plus size={16} color={colors.primary} strokeWidth={2} />
      <Text variant="label" color="primary">
        {label}
      </Text>
    </Pressable>
  );
}

/** Perks listed in the card sheet; tapping one edits it. */
export function BenefitsList({
  benefits,
  onAdd,
  onOpen,
}: {
  benefits: CardBenefit[];
  onAdd: () => void;
  onOpen: (benefit: CardBenefit) => void;
}) {
  return (
    <View style={styles.list}>
      {benefits.length === 0 ? (
        <Text variant="caption" color="inkMuted">
          Note what this card gives you — cashback, points, lounge visits — and Vaultlet suggests
          which card to use.
        </Text>
      ) : (
        benefits.map((benefit, index) => (
          <View key={benefit.id} style={styles.list}>
            {index > 0 && <Divider inset={44} />}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${benefitTitle(benefit)}, ${benefit.description}`}
              onPress={() => onOpen(benefit)}
              style={styles.row}
            >
              <BenefitIcon category={benefit.category} />
              <View style={styles.text}>
                <Text variant="caption" color="inkMuted" numberOfLines={1}>
                  {benefitTitle(benefit)}
                </Text>
                <Text numberOfLines={2}>{benefit.description}</Text>
              </View>
              <RatePill rate={benefit.rewardRate} />
            </Pressable>
          </View>
        ))
      )}
      <AddRow label="Add a benefit" onPress={onAdd} />
    </View>
  );
}

/** Spend targets with progress, in the card sheet. */
export function MilestonesList({
  milestones,
  renewalMonth,
  onAdd,
  onOpen,
}: {
  milestones: CardMilestone[];
  renewalMonth: number | null;
  onAdd: () => void;
  onOpen: (milestone: CardMilestone) => void;
}) {
  const { colors } = useTheme();
  const months = renewalMonth ? monthsUntilRenewal(renewalMonth) : null;
  return (
    <View style={styles.list}>
      {milestones.length === 0 ? (
        <Text variant="caption" color="inkMuted">
          Track a fee waiver or bonus target. Set the renewal month on the card and Vaultlet reminds
          you a month before the year ends.
        </Text>
      ) : (
        milestones.map((milestone, index) => {
          const { ratio, remaining, done } = milestoneProgress(milestone);
          return (
            <View key={milestone.id} style={styles.list}>
              {index > 0 && <Divider />}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${milestone.title}, ${formatMoney(milestone.spent)} of ${formatMoney(milestone.target)}`}
                onPress={() => onOpen(milestone)}
                style={styles.milestone}
              >
                <View style={styles.spaceBetween}>
                  <View style={styles.inline}>
                    <Target
                      size={16}
                      color={done ? colors.success : colors.inkMuted}
                      strokeWidth={1.8}
                    />
                    <Text numberOfLines={1}>{milestone.title}</Text>
                  </View>
                  <Text variant="caption" color={done ? 'success' : 'inkMuted'} tabular>
                    {done ? 'Reached' : `${formatMoney(remaining)} to go`}
                  </Text>
                </View>
                <ProgressBar
                  value={ratio}
                  tone={done ? 'success' : 'primary'}
                  accessibilityLabel={`${milestone.title} progress`}
                />
                <Text variant="caption" color="inkMuted" tabular>
                  {formatMoney(milestone.spent)} of {formatMoney(milestone.target)}
                  {renewalMonth
                    ? ` · year ends ${months === 0 ? 'this month' : `in ${MONTH_NAMES[renewalMonth - 1]}`}`
                    : ''}
                </Text>
              </Pressable>
            </View>
          );
        })
      )}
      <AddRow label="Add a spend target" onPress={onAdd} />
    </View>
  );
}

const styles = StyleSheet.create({
  icon: { alignItems: 'center', justifyContent: 'center' },
  pill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  list: { gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  text: { flex: 1, gap: 1 },
  add: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 4 },
  milestone: { gap: 8 },
  spaceBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 },
});
