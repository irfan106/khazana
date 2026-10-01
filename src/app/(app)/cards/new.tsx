import { router } from 'expo-router';
import { X } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { CardForm } from '@/components/cards';
import {
  DEFAULT_CARD_THEME,
  IconButton,
  Screen,
  SCREEN_GUTTER,
  Text,
  useToast,
} from '@/design-system';
import { useCardMutations } from '@/hooks/useCards';
import { emptyCardForm, toNewCardInput } from '@/validation/cardSchema';

export default function NewCardScreen() {
  const toast = useToast();
  const { create } = useCardMutations();

  return (
    <Screen padded={false} contentStyle={styles.content}>
      <View style={styles.header}>
        <IconButton icon={X} accessibilityLabel="Cancel" onPress={() => router.back()} />
        <Text variant="headline">Add card</Text>
        <View style={styles.spacer} />
      </View>
      <CardForm
        initialValues={emptyCardForm(DEFAULT_CARD_THEME)}
        submitLabel="Save card"
        onSubmit={async (values) => {
          try {
            await create.mutateAsync(toNewCardInput(values));
            toast.show({ message: 'Card added', tone: 'success' });
            router.back();
          } catch {
            toast.show({ message: "Couldn't save this card. Try again.", tone: 'error' });
          }
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: 4 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SCREEN_GUTTER,
    paddingVertical: 8,
  },
  spacer: { width: 48 },
});
