import { ChevronRight } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { DOCUMENT_TYPE_ORDER, DOCUMENT_TYPES } from '@/constants/documentTypes';
import { PressableScale, riseIn, Text, useTheme } from '@/design-system';
import type { DocumentType } from '@/interfaces';

import { DocumentTypeIcon } from './DocumentTypeIcon';

/** Step one of adding a document: what kind is it? */
export function DocumentTypePicker({ onPick }: { onPick: (type: DocumentType) => void }) {
  const { colors, radius } = useTheme();

  return (
    <View style={styles.list}>
      {DOCUMENT_TYPE_ORDER.map((type, index) => {
        const spec = DOCUMENT_TYPES[type];
        return (
          <Animated.View key={type} entering={riseIn(index, { stagger: 35 })}>
            <PressableScale
              accessibilityRole="button"
              accessibilityLabel={spec.label}
              haptic="light"
              scaleTo={0.98}
              onPress={() => onPick(type)}
              style={[
                styles.row,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.glassBorder,
                  borderRadius: radius.lg,
                },
              ]}
            >
              <DocumentTypeIcon type={type} size={44} />
              <View style={styles.text}>
                <Text variant="headline">{spec.label}</Text>
                <Text variant="caption" color="inkMuted">
                  {spec.hint}
                </Text>
              </View>
              <ChevronRight size={18} color={colors.inkSubtle} strokeWidth={1.7} />
            </PressableScale>
          </Animated.View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 10 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 14,
    borderWidth: StyleSheet.hairlineWidth,
  },
  text: { flex: 1, gap: 2 },
});
