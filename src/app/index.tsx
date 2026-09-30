import { Link } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { APP_VARIANT, IS_DEV_VARIANT } from '@/constants/config';

/** Phase 0 placeholder — replaced by onboarding / lock / tabs in Phase 3. */
export default function Index() {
  return (
    <View style={styles.screen}>
      <Animated.Text entering={FadeInDown.springify()} style={styles.title}>
        Khazana
      </Animated.Text>
      <Animated.Text entering={FadeInDown.delay(80).springify()} style={styles.subtitle}>
        Scaffold ready · {APP_VARIANT}
      </Animated.Text>
      {IS_DEV_VARIANT && (
        <Animated.View entering={FadeInDown.delay(160).springify()}>
          <Link href="/dev/diagnostics" asChild>
            <Pressable style={styles.button}>
              <Text style={styles.buttonLabel}>Native diagnostics</Text>
            </Pressable>
          </Link>
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    backgroundColor: '#EEF2F7',
  },
  title: { fontSize: 44, fontWeight: '300', color: '#0F1B2D' },
  subtitle: { fontSize: 15, color: '#6B7A90' },
  button: {
    marginTop: 24,
    paddingHorizontal: 24,
    paddingVertical: 14,
    borderRadius: 999,
    backgroundColor: '#2F4A7A',
  },
  buttonLabel: { color: '#FFFFFF', fontSize: 15, fontWeight: '500' },
});
