import { router, useLocalSearchParams } from 'expo-router';
import { Trash2, X } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BenefitIcon } from '@/components/cards';
import {
  Button,
  Chip,
  IconButton,
  Screen,
  SCREEN_GUTTER,
  Text,
  TextField,
  useTheme,
  useToast,
} from '@/design-system';
import { useBenefitMutations, useBenefits } from '@/hooks/useBenefits';
import { useCard } from '@/hooks/useCards';
import type { BenefitCategory } from '@/interfaces';
import { BENEFIT_CATEGORIES, BENEFIT_CATEGORY_LABELS } from '@/utils/benefits';

const EXAMPLES: Partial<Record<BenefitCategory, string>> = {
  online: 'e.g. 5% cashback on Flipkart',
  dining: 'e.g. 10x points on Swiggy and Zomato',
  travel: 'e.g. 5x miles on flights',
  fuel: 'e.g. 1% fuel surcharge waiver',
  lounge: 'e.g. 4 domestic lounge visits a quarter',
  upi: 'e.g. 1% back on RuPay UPI spends',
};

/** Add or edit one perk of a card. */
export default function BenefitScreen() {
  const { id, benefitId } = useLocalSearchParams<{ id: string; benefitId?: string }>();
  const insets = useSafeAreaInsets();
  const { haptics } = useTheme();
  const toast = useToast();
  const card = useCard(id);
  const { data: benefits = [] } = useBenefits();
  const existing = benefitId ? benefits.find((benefit) => benefit.id === benefitId) : undefined;
  const { create, update, remove } = useBenefitMutations();

  const [category, setCategory] = useState<BenefitCategory>(existing?.category ?? 'online');
  const [merchant, setMerchant] = useState(existing?.merchant ?? '');
  const [rate, setRate] = useState(existing?.rewardRate != null ? String(existing.rewardRate) : '');
  const [description, setDescription] = useState(existing?.description ?? '');
  const [errors, setErrors] = useState<{ rate?: string; description?: string }>({});
  const [confirmDelete, setConfirmDelete] = useState(false);

  const save = async () => {
    const parsedRate = rate.trim() ? Number(rate.replace(',', '.')) : null;
    const next = {
      rate:
        parsedRate != null && (!Number.isFinite(parsedRate) || parsedRate < 0 || parsedRate > 100)
          ? 'Use a percentage between 0 and 100.'
          : undefined,
      description: description.trim() ? undefined : 'Say what you get, e.g. “5% cashback”.',
    };
    setErrors(next);
    if (next.rate || next.description) {
      haptics.notify('error');
      return;
    }
    const values = {
      category,
      merchant: merchant.trim() || null,
      rewardRate: parsedRate,
      description: description.trim(),
    };
    try {
      if (existing) await update.mutateAsync({ id: existing.id, patch: values });
      else await create.mutateAsync({ cardId: id, ...values });
      haptics.notify('success');
      router.back();
    } catch {
      toast.show({ message: "Couldn't save this benefit. Try again.", tone: 'error' });
    }
  };

  const handleDelete = () => {
    if (!existing) return;
    if (!confirmDelete) {
      haptics.notify('warning');
      setConfirmDelete(true);
      return;
    }
    remove.mutate(existing.id, { onSuccess: () => router.back() });
  };

  return (
    <Screen padded={false} contentStyle={styles.screen}>
      <View style={styles.header}>
        <IconButton icon={X} accessibilityLabel="Cancel" onPress={() => router.back()} />
        <View style={styles.headerText}>
          <Text variant="headline">{existing ? 'Edit benefit' : 'Add benefit'}</Text>
          {card && (
            <Text variant="caption" color="inkMuted" numberOfLines={1}>
              {card.nickname || card.issuer} · •••• {card.last4}
            </Text>
          )}
        </View>
        <View style={styles.spacer} />
      </View>

      <KeyboardAwareScrollView
        bottomOffset={24}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}
      >
        <View style={styles.section}>
          <Text variant="overline" color="inkMuted" uppercase>
            Where it applies
          </Text>
          <View style={styles.chips}>
            {BENEFIT_CATEGORIES.map((value) => (
              <Chip
                key={value}
                label={BENEFIT_CATEGORY_LABELS[value]}
                selected={category === value}
                onPress={() => setCategory(value)}
              />
            ))}
          </View>
          <TextField
            label="Only at (optional)"
            helper="A specific shop or app, e.g. Amazon, Swiggy, IndiGo."
            value={merchant}
            onChangeText={setMerchant}
            autoCapitalize="words"
          />
        </View>

        <View style={styles.section}>
          <Text variant="overline" color="inkMuted" uppercase>
            What you get
          </Text>
          <View style={styles.identity}>
            <View style={styles.icon}>
              <BenefitIcon category={category} size={40} />
            </View>
            <View style={styles.flex}>
              <TextField
                label="Benefit"
                helper={EXAMPLES[category] ?? 'e.g. 2x reward points'}
                value={description}
                onChangeText={setDescription}
                error={errors.description}
              />
            </View>
          </View>
          <TextField
            label="Value back, % (optional)"
            helper="Cashback or point value as a percentage — used to rank your cards."
            value={rate}
            onChangeText={setRate}
            format={(text) => text.replace(/[^\d.,]/g, '').slice(0, 6)}
            keyboardType="decimal-pad"
            error={errors.rate}
          />
        </View>

        <Button
          label={existing ? 'Save changes' : 'Save benefit'}
          fullWidth
          loading={create.isPending || update.isPending}
          onPress={save}
        />
        {existing && (
          <Button
            label={confirmDelete ? 'Tap again to delete' : 'Delete benefit'}
            icon={Trash2}
            variant={confirmDelete ? 'danger' : 'glass'}
            fullWidth
            onPress={handleDelete}
          />
        )}
      </KeyboardAwareScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: { gap: 4 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: SCREEN_GUTTER,
    paddingVertical: 8,
  },
  headerText: { flex: 1, alignItems: 'center' },
  spacer: { width: 48 },
  content: { paddingHorizontal: SCREEN_GUTTER, gap: 24, paddingTop: 8 },
  section: { gap: 12 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  identity: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  icon: { marginTop: 11 },
  flex: { flex: 1 },
});
