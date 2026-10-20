import { CameraView, useCameraPermissions } from 'expo-camera';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Camera, Flashlight, FlashlightOff, Keyboard, X } from 'lucide-react-native';
import { useRef, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Text, useTheme, useToast } from '@/design-system';
import { hasUsefulScan, useCardScan } from '@/hooks/useCardScan';

const CARD_RATIO = 1.586;
const FRAME_INSET = 24;
const MASK = 'rgba(5, 8, 15, 0.62)';

/**
 * Card scan: live camera with a card-shaped frame. The captured photo is read
 * on-device and deleted immediately; the form opens prefilled for review.
 */
export default function ScanCardScreen() {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { haptics } = useTheme();
  const toast = useToast();
  const scan = useCardScan();
  const [permission, requestPermission] = useCameraPermissions();
  const camera = useRef<CameraView>(null);
  const [torch, setTorch] = useState(false);
  const [reading, setReading] = useState(false);
  const [ready, setReady] = useState(false);

  const frameWidth = width - FRAME_INSET * 2;
  const frameHeight = frameWidth / CARD_RATIO;
  const frameTop = Math.max((height - frameHeight) / 2 - 40, insets.top + 80);

  const typeInstead = () => router.replace('/cards/new');

  const capture = async () => {
    if (!camera.current || reading) return;
    setReading(true);
    haptics.impact('light');
    try {
      const photo = await camera.current.takePictureAsync({ quality: 0.9, shutterSound: false });
      const result = await scan.readPhoto(photo.uri);
      if (!hasUsefulScan(result)) {
        haptics.notify('warning');
        toast.show({
          message: "Couldn't read the card number. Try better light, or type it in.",
          tone: 'info',
        });
        return;
      }
      haptics.notify('success');
      scan.handOff(result);
      router.replace('/cards/new');
    } catch {
      toast.show({ message: 'Scanning failed. Try again or type it in.', tone: 'error' });
    } finally {
      setReading(false);
    }
  };

  if (!permission) return <View style={styles.screen} />;

  if (!permission.granted) {
    return (
      <View style={[styles.screen, styles.permission, { paddingTop: insets.top + 24 }]}>
        <StatusBar style="light" />
        <View style={styles.permissionIcon}>
          <Camera size={36} color="#FFFFFF" strokeWidth={1.5} />
        </View>
        <Text variant="title" align="center" style={styles.light}>
          Scan your card
        </Text>
        <Text align="center" style={styles.muted}>
          Vaultlet reads the number and expiry on this phone. The photo is deleted straight away and
          never leaves your device.
        </Text>
        <Button
          label={permission.canAskAgain ? 'Allow camera' : 'Open settings'}
          fullWidth
          onPress={() => (permission.canAskAgain ? requestPermission() : Linking.openSettings())}
        />
        <Button label="Type it in instead" variant="ghost" fullWidth onPress={typeInstead} />
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <StatusBar style="light" />
      <CameraView
        ref={camera}
        style={StyleSheet.absoluteFill}
        facing="back"
        enableTorch={torch}
        animateShutter={false}
        onCameraReady={() => setReady(true)}
      />

      {/* Dimmed mask with a card-shaped window. */}
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <View style={[styles.mask, { height: frameTop }]} />
        <View style={{ flexDirection: 'row', height: frameHeight }}>
          <View style={[styles.mask, { width: FRAME_INSET }]} />
          <View style={styles.window}>
            <Corner position="topLeft" />
            <Corner position="topRight" />
            <Corner position="bottomLeft" />
            <Corner position="bottomRight" />
          </View>
          <View style={[styles.mask, { width: FRAME_INSET }]} />
        </View>
        <View style={[styles.mask, styles.flex]} />
      </View>

      <View style={[styles.topBar, { paddingTop: insets.top + 8 }]}>
        <RoundButton label="Close" onPress={() => router.back()}>
          <X size={22} color="#FFFFFF" strokeWidth={2} />
        </RoundButton>
        <RoundButton
          label={torch ? 'Turn torch off' : 'Turn torch on'}
          onPress={() => setTorch((on) => !on)}
        >
          {torch ? (
            <FlashlightOff size={20} color="#FFFFFF" strokeWidth={1.8} />
          ) : (
            <Flashlight size={20} color="#FFFFFF" strokeWidth={1.8} />
          )}
        </RoundButton>
      </View>

      <View style={[styles.hint, { top: frameTop + frameHeight + 20 }]}>
        <Text variant="headline" align="center" style={styles.light}>
          {reading ? 'Reading card…' : 'Fit the front of your card in the frame'}
        </Text>
        <Text variant="caption" align="center" style={styles.muted}>
          Read on this phone. The photo is deleted right away.
        </Text>
      </View>

      <View style={[styles.bottom, { paddingBottom: insets.bottom + 24 }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Type it in instead"
          hitSlop={10}
          onPress={typeInstead}
          style={styles.sideAction}
        >
          <Keyboard size={22} color="#FFFFFF" strokeWidth={1.7} />
          <Text variant="caption" style={styles.light}>
            Type
          </Text>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Scan card"
          disabled={!ready || reading}
          onPress={capture}
          style={({ pressed }) => [styles.shutter, pressed && styles.shutterPressed]}
        >
          {reading ? (
            <ActivityIndicator color="#0F1B2D" />
          ) : (
            <View style={[styles.shutterInner, !ready && styles.shutterDisabled]} />
          )}
        </Pressable>

        <View style={styles.sideAction} />
      </View>
    </View>
  );
}

type CornerPosition = 'topLeft' | 'topRight' | 'bottomLeft' | 'bottomRight';

function Corner({ position }: { position: CornerPosition }) {
  const top = position.startsWith('top');
  const left = position.endsWith('Left');
  return (
    <View
      style={[
        styles.corner,
        top ? { top: -2 } : { bottom: -2 },
        left ? { left: -2 } : { right: -2 },
        {
          borderTopWidth: top ? 4 : 0,
          borderBottomWidth: top ? 0 : 4,
          borderLeftWidth: left ? 4 : 0,
          borderRightWidth: left ? 0 : 4,
          borderTopLeftRadius: top && left ? 20 : 0,
          borderTopRightRadius: top && !left ? 20 : 0,
          borderBottomLeftRadius: !top && left ? 20 : 0,
          borderBottomRightRadius: !top && !left ? 20 : 0,
        },
      ]}
    />
  );
}

function RoundButton({
  label,
  onPress,
  children,
}: {
  label: string;
  onPress: () => void;
  children: React.ReactNode;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={8}
      onPress={onPress}
      style={styles.round}
    >
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#05080F' },
  flex: { flex: 1 },
  light: { color: '#FFFFFF' },
  muted: { color: 'rgba(255,255,255,0.7)' },
  mask: { backgroundColor: MASK },
  window: { flex: 1, borderRadius: 18 },
  corner: { position: 'absolute', width: 38, height: 38, borderColor: '#FFFFFF' },
  topBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
  },
  round: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(0,0,0,0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  hint: { position: 'absolute', left: 32, right: 32, gap: 6 },
  bottom: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 40,
  },
  sideAction: { width: 56, alignItems: 'center', gap: 4 },
  shutter: {
    width: 78,
    height: 78,
    borderRadius: 39,
    borderWidth: 4,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  shutterPressed: { transform: [{ scale: 0.94 }] },
  shutterInner: { width: 62, height: 62, borderRadius: 31, backgroundColor: '#FFFFFF' },
  shutterDisabled: { opacity: 0.4 },
  permission: { paddingHorizontal: 28, gap: 16, justifyContent: 'center' },
  permissionIcon: {
    alignSelf: 'center',
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
});
