import { router } from 'expo-router';
import { Activity, Palette } from 'lucide-react-native';
import { StyleSheet } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { APP_VARIANT, IS_DEV_VARIANT } from '@/constants/config';
import { Button, Screen, Text } from '@/design-system';

/** Placeholder — replaced by onboarding / lock / tabs in Phase 3. */
export default function Index() {
  return (
    <Screen contentStyle={styles.content}>
      <Animated.View entering={FadeInDown.springify().damping(18)}>
        <Text variant="display" align="center">
          Khazana
        </Text>
      </Animated.View>
      <Animated.View entering={FadeInDown.delay(80).springify().damping(18)}>
        <Text color="inkMuted" align="center">
          Your cards and documents, safe in one place.
        </Text>
      </Animated.View>
      {IS_DEV_VARIANT && (
        <Animated.View
          entering={FadeInDown.delay(160).springify().damping(18)}
          style={styles.actions}
        >
          <Button
            label="Design system"
            icon={Palette}
            fullWidth
            onPress={() => router.push('/dev/playground')}
          />
          <Button
            label="Native diagnostics"
            icon={Activity}
            variant="glass"
            fullWidth
            onPress={() => router.push('/dev/diagnostics')}
          />
          <Text variant="caption" color="inkSubtle" align="center">
            {APP_VARIANT} build
          </Text>
        </Animated.View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { justifyContent: 'center', gap: 12 },
  actions: { marginTop: 36, gap: 12 },
});
