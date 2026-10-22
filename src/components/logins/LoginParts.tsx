import { LinearGradient } from 'expo-linear-gradient';
import { AlertTriangle, ChevronRight } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { OwnerBadge } from '@/components/people';
import {
  cardThemeList,
  Divider,
  GlassSurface,
  PressableScale,
  Text,
  useTheme,
} from '@/design-system';
import type { LoginHealth, LoginSummary } from '@/interfaces';
import { hostOf, isPasswordOld } from '@/utils/passwords';

/** Same name → same colours, so a site keeps its look everywhere. */
function themeFor(title: string) {
  let hash = 0;
  for (const char of title.toLowerCase()) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return cardThemeList[hash % cardThemeList.length]!;
}

/** Rounded square with the site's first letter (no favicons — nothing goes online). */
export function LoginAvatar({ title, size = 40 }: { title: string; size?: number }) {
  const theme = themeFor(title);
  return (
    <LinearGradient
      colors={theme.colors}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[styles.avatar, { width: size, height: size, borderRadius: size * 0.3 }]}
    >
      <Text
        variant="label"
        style={{ color: theme.foreground, fontSize: size * 0.42, lineHeight: size * 0.52 }}
      >
        {title.trim().slice(0, 1).toUpperCase() || '•'}
      </Text>
    </LinearGradient>
  );
}

/** Username, else the site's address. */
export const loginSubtitle = (login: LoginSummary) =>
  login.username || hostOf(login.url) || 'No username';

/** Short warning for the list, most serious first. */
export function healthWarning(login: LoginSummary, health?: LoginHealth): string | null {
  if (health?.reused) return 'Reused';
  if (health?.weak) return 'Weak';
  if (isPasswordOld(login.passwordChangedAt)) return 'Old';
  return null;
}

export function LoginList({
  logins,
  health = {},
  onOpen,
}: {
  logins: LoginSummary[];
  health?: Record<string, LoginHealth>;
  onOpen: (login: LoginSummary) => void;
}) {
  const { colors } = useTheme();
  return (
    <GlassSurface style={styles.panel}>
      {logins.map((login, index) => {
        const warning = healthWarning(login, health[login.id]);
        return (
          <View key={login.id}>
            {index > 0 && <Divider inset={54} />}
            <PressableScale
              accessibilityRole="button"
              accessibilityLabel={`${login.title}, ${loginSubtitle(login)}${warning ? `, ${warning} password` : ''}`}
              onPress={() => onOpen(login)}
              scaleTo={0.98}
            >
              <View style={styles.row}>
                <LoginAvatar title={login.title} />
                <View style={styles.text}>
                  <Text numberOfLines={1}>{login.title}</Text>
                  <Text variant="caption" color="inkMuted" numberOfLines={1}>
                    {loginSubtitle(login)}
                  </Text>
                </View>
                <OwnerBadge profileId={login.profileId} />
                {warning && (
                  <View style={styles.warning}>
                    <AlertTriangle size={13} color={colors.warning} strokeWidth={2} />
                    <Text variant="caption" color="warning">
                      {warning}
                    </Text>
                  </View>
                )}
                <ChevronRight size={18} color={colors.inkSubtle} strokeWidth={1.7} />
              </View>
            </PressableScale>
          </View>
        );
      })}
    </GlassSurface>
  );
}

const styles = StyleSheet.create({
  avatar: { alignItems: 'center', justifyContent: 'center' },
  panel: { paddingHorizontal: 14, paddingVertical: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 11 },
  text: { flex: 1, gap: 1 },
  warning: { flexDirection: 'row', alignItems: 'center', gap: 4 },
});
