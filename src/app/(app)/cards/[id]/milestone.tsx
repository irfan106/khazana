import { router, useLocalSearchParams } from 'expo-router';
import { Plus, RotateCcw, Trash2, X } from 'lucide-react-native';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  Button,
  Chip,
  IconButton,
  ProgressBar,
  Screen,
  SCREEN_GUTTER,
  Text,
  TextField,
  useTheme,
  useToast,
} from '@/design-system';
import { useMilestoneMutations, useMilestones } from '@/hooks/useBenefits';
import { useCard, useCardMutations } from '@/hooks/useCards';
import { milestoneProgress, MONTH_NAMES } from '@/utils/benefits';
import { formatMoney, formatMoneyInput, minorToInput, parseMoneyInput } from '@/utils/money';

const PRESETS = ['Annual fee waiver', 'Milestone bonus', 'Lounge access', 'Upgrade'];

/** Add or edit a spend target, log purchases, and set when the card year renews. */
export default function MilestoneScreen() {
  const { id, milestoneId } = useLocalSearchParams<{ id: string; milestoneId?: string }>();
  const insets = useSafeAreaInsets();
  const { haptics } = useTheme();
  const toast = useToast();
  const card = useCard(id);
  const { update: updateCard } = useCardMutations();
  const { data: milestones = [] } = useMilestones();
  const existing = milestoneId ? milestones.find((m) => m.id === milestoneId) : undefined;
  const { create, update, addSpend, reset, remove } = useMilestoneMutations();

  const [title, setTitle] = useState(existing?.title ?? PRESETS[0]!);
  const [target, setTarget] = useState(minorToInput(existing?.target ?? null));
  const [spent, setSpent] = useState(minorToInput(existing?.spent ?? null));
  const [purchase, setPurchase] = useState('');
  const [errors, setErrors] = useState<{ title?: string; target?: string; spent?: string }>({});
  const [confirmDelete, setConfirmDelete] = useState(false);

  const save = async () => {
    const targetValue = parseMoneyInput(target);
    const spentValue = spent.trim() ? parseMoneyInput(spent) : 0;
    const next = {
      title: title.trim() ? undefined : 'Name the target.',
      target: targetValue && targetValue > 0 ? undefined : 'Enter the amount to spend.',
      spent: spentValue == null ? 'Enter an amount.' : undefined,
    };
    setErrors(next);
    if (next.title || next.target || next.spent) {
      haptics.notify('error');
      return;
    }
    const values = { title: title.trim(), target: targetValue!, spent: spentValue! };
    try {
      if (existing) await update.mutateAsync({ id: existing.id, patch: values });
      else await create.mutateAsync({ cardId: id, ...values });
      haptics.notify('success');
      router.back();
    } catch {
      toast.show({ message: "Couldn't save this target. Try again.", tone: 'error' });
    }
  };

  const logPurchase = () => {
    const amount = parseMoneyInput(purchase);
    if (!existing || !amount) return;
    addSpend.mutate(
      { id: existing.id, amount },
      {
        onSuccess: (updated) => {
          haptics.notify('success');
          setPurchase('');
          setSpent(minorToInput(updated.spent));
          toast.show({ message: `Added ${formatMoney(amount)}`, tone: 'success' });
        },
      },
    );
  };

  const startNewYear = () => {
    if (!existing) return;
    reset.mutate(existing.id, {
      onSuccess: () => {
        setSpent('');
        toast.show({ message: 'Started a new card year', tone: 'info' });
      },
    });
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

  const preview = milestoneProgress({
    target: parseMoneyInput(target) ?? 0,
    spent: parseMoneyInput(spent) ?? 0,
  });

  return (
    <Screen padded={false} contentStyle={styles.screen}>
      <View style={styles.header}>
        <IconButton icon={X} accessibilityLabel="Cancel" onPress={() => router.back()} />
        <View style={styles.headerText}>
          <Text variant="headline">{existing ? 'Spend target' : 'Add spend target'}</Text>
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
            Target
          </Text>
          <View style={styles.chips}>
            {PRESETS.map((preset) => (
              <Chip
                key={preset}
                label={preset}
                selected={title === preset}
                onPress={() => setTitle(preset)}
              />
            ))}
          </View>
          <TextField label="Name" value={title} onChangeText={setTitle} error={errors.title} />
          <View style={styles.row}>
            <View style={styles.flex}>
              <TextField
                label="Spend (₹)"
                value={target}
                onChangeText={setTarget}
                format={formatMoneyInput}
                keyboardType="decimal-pad"
                error={errors.target}
              />
            </View>
            <View style={styles.flex}>
              <TextField
                label="Spent so far (₹)"
                value={spent}
                onChangeText={setSpent}
                format={formatMoneyInput}
                keyboardType="decimal-pad"
                error={errors.spent}
              />
            </View>
          </View>
          {preview.ratio > 0 && (
            <View style={styles.preview}>
              <ProgressBar
                value={preview.ratio}
                tone={preview.done ? 'success' : 'primary'}
                accessibilityLabel="Progress"
              />
              <Text variant="caption" color={preview.done ? 'success' : 'inkMuted'} tabular>
                {preview.done ? 'Target reached' : `${formatMoney(preview.remaining)} to go`}
              </Text>
            </View>
          )}
        </View>

        {existing && (
          <View style={styles.section}>
            <Text variant="overline" color="inkMuted" uppercase>
              Log a purchase
            </Text>
            <View style={styles.row}>
              <View style={styles.flex}>
                <TextField
                  label="Amount (₹)"
                  value={purchase}
                  onChangeText={setPurchase}
                  format={formatMoneyInput}
                  keyboardType="decimal-pad"
                />
              </View>
              <IconButton
                icon={Plus}
                variant="primary"
                accessibilityLabel="Add purchase"
                onPress={logPurchase}
                style={styles.addButton}
              />
            </View>
          </View>
        )}

        {card && (
          <View style={styles.section}>
            <Text variant="overline" color="inkMuted" uppercase>
              Card year renews in
            </Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.months}
              style={styles.bleed}
            >
              {MONTH_NAMES.map((name, index) => (
                <Chip
                  key={name}
                  label={name.slice(0, 3)}
                  selected={card.renewalMonth === index + 1}
                  onPress={() =>
                    updateCard.mutate({
                      id: card.id,
                      patch: { renewalMonth: card.renewalMonth === index + 1 ? null : index + 1 },
                    })
                  }
                />
              ))}
            </ScrollView>
            <Text variant="caption" color={card.renewalMonth ? 'inkMuted' : 'warning'}>
              {card.renewalMonth
                ? `You'll get a reminder a month before ${MONTH_NAMES[card.renewalMonth - 1]} if a target isn't reached.`
                : 'Pick the month your annual fee is charged to get a reminder before the year ends.'}
            </Text>
          </View>
        )}

        <Button
          label={existing ? 'Save changes' : 'Save target'}
          fullWidth
          loading={create.isPending || update.isPending}
          onPress={save}
        />
        {existing && (
          <View style={styles.row}>
            <Button
              label="New card year"
              icon={RotateCcw}
              variant="glass"
              style={styles.flex}
              onPress={startNewYear}
            />
            <Button
              label={confirmDelete ? 'Confirm' : 'Delete'}
              icon={Trash2}
              variant={confirmDelete ? 'danger' : 'glass'}
              style={styles.flex}
              onPress={handleDelete}
            />
          </View>
        )}
        {existing && (
          <Text variant="caption" color="inkSubtle">
            “New card year” sets spent back to ₹0 after your card renews.
          </Text>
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
  row: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  flex: { flex: 1 },
  preview: { gap: 6 },
  addButton: { width: 56, height: 56, borderRadius: 28 },
  bleed: { marginHorizontal: -SCREEN_GUTTER },
  months: { gap: 8, paddingHorizontal: SCREEN_GUTTER },
});
