import { StyleSheet, View } from 'react-native';

import { Text, useTheme } from '@/design-system';
import type { ISODate } from '@/interfaces';
import { daysUntil, expiryStatus, formatLongDate } from '@/utils/dates';

function describe(iso: ISODate): string {
  const days = daysUntil(iso);
  if (days < 0) return 'Expired';
  if (days === 0) return 'Expires today';
  if (days <= 60) return `${days} day${days === 1 ? '' : 's'} left`;
  return `Valid till ${formatLongDate(iso)}`;
}

/** Pill showing expiry state: neutral when valid, amber within 60 days, red once expired. */
export function ExpiryBadge({ expiresOn, compact }: { expiresOn: ISODate; compact?: boolean }) {
  const { colors } = useTheme();
  const status = expiryStatus(expiresOn);
  if (compact && status === 'valid') return null;

  const tone =
    status === 'expired'
      ? { fill: colors.dangerSoft, ink: colors.danger }
      : status === 'soon'
        ? { fill: colors.warningSoft, ink: colors.warning }
        : { fill: colors.surfaceSunken, ink: colors.inkMuted };

  return (
    <View style={[styles.badge, { backgroundColor: tone.fill }]}>
      <View style={[styles.dot, { backgroundColor: tone.ink }]} />
      <Text variant="caption" style={{ color: tone.ink }} numberOfLines={1}>
        {describe(expiresOn)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    paddingHorizontal: 10,
    height: 24,
    borderRadius: 12,
  },
  dot: { width: 6, height: 6, borderRadius: 3 },
});
