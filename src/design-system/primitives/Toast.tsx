import { CircleAlert, CircleCheck, Info, type LucideIcon } from 'lucide-react-native';
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeOutUp, LinearTransition, SlideInUp } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '../theme';
import { spring } from '../tokens';
import { GlassSurface } from './GlassSurface';
import { Text } from './Text';

export type ToastTone = 'info' | 'success' | 'error';

export interface ToastOptions {
  message: string;
  tone?: ToastTone;
  icon?: LucideIcon;
  /** ms before auto-dismiss. */
  duration?: number;
  /** Shows a live "Ns" countdown (e.g. clipboard auto-clear). */
  countdown?: boolean;
}

interface ToastState extends Required<Omit<ToastOptions, 'icon'>> {
  id: number;
  icon?: LucideIcon;
}

interface ToastApi {
  show: (options: ToastOptions) => void;
  hide: () => void;
}

const ToastContext = createContext<ToastApi | null>(null);

const toneIcons: Record<ToastTone, LucideIcon> = {
  info: Info,
  success: CircleCheck,
  error: CircleAlert,
};

/** Hosts a single top toast; a new toast replaces the current one. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<ToastState | null>(null);
  const nextId = useRef(0);

  const hide = useCallback(() => setToast(null), []);
  const show = useCallback((options: ToastOptions) => {
    nextId.current += 1;
    setToast({
      id: nextId.current,
      message: options.message,
      tone: options.tone ?? 'info',
      icon: options.icon,
      duration: options.duration ?? 2600,
      countdown: options.countdown ?? false,
    });
  }, []);

  const api = useMemo(() => ({ show, hide }), [show, hide]);

  return (
    <ToastContext.Provider value={api}>
      {children}
      {toast && <ToastView key={toast.id} toast={toast} onDone={hide} />}
    </ToastContext.Provider>
  );
}

function ToastView({ toast, onDone }: { toast: ToastState; onDone: () => void }) {
  const { colors, haptics } = useTheme();
  const insets = useSafeAreaInsets();
  const [remaining, setRemaining] = useState(Math.ceil(toast.duration / 1000));

  useEffect(() => {
    if (toast.tone === 'success') haptics.notify('success');
    else if (toast.tone === 'error') haptics.notify('error');

    const timeout = setTimeout(onDone, toast.duration);
    const interval = toast.countdown
      ? setInterval(() => setRemaining((seconds) => Math.max(seconds - 1, 0)), 1000)
      : undefined;
    return () => {
      clearTimeout(timeout);
      if (interval) clearInterval(interval);
    };
  }, [toast, onDone, haptics]);

  const Icon = toast.icon ?? toneIcons[toast.tone];
  const iconColor =
    toast.tone === 'success'
      ? colors.success
      : toast.tone === 'error'
        ? colors.danger
        : colors.primary;

  return (
    <View pointerEvents="box-none" style={[styles.host, { top: insets.top + 8 }]}>
      <Animated.View
        entering={SlideInUp.springify()
          .damping(spring.gentle.damping)
          .stiffness(spring.gentle.stiffness)}
        exiting={FadeOutUp.duration(180)}
        layout={LinearTransition}
        accessibilityLiveRegion="polite"
        accessibilityRole="alert"
      >
        {/* Solid: toasts float over arbitrary content, where translucency hurts legibility. */}
        <GlassSurface radius="pill" elevation="floating" solid style={styles.toast}>
          <Icon size={18} color={iconColor} strokeWidth={2} />
          <Text variant="label" style={styles.message} numberOfLines={2}>
            {toast.message}
          </Text>
          {toast.countdown && (
            <Text variant="caption" color="inkMuted" tabular>
              {remaining}s
            </Text>
          )}
        </GlassSurface>
      </Animated.View>
    </View>
  );
}

export function useToast(): ToastApi {
  const api = useContext(ToastContext);
  if (!api) {
    throw new Error('useToast must be used inside <ToastProvider>.');
  }
  return api;
}

const styles = StyleSheet.create({
  host: { position: 'absolute', left: 16, right: 16, alignItems: 'center', zIndex: 1000 },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
    paddingHorizontal: 18,
    maxWidth: 420,
  },
  message: { flexShrink: 1 },
});
