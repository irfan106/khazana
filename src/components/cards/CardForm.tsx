import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { suggestBanks, themeForBank } from '@/constants/banks';
import { helplinesFor } from '@/constants/helplines';
import {
  Button,
  Chip,
  fadeIn,
  riseIn,
  SCREEN_GUTTER,
  Text,
  TextField,
  useTheme,
} from '@/design-system';
import { useAccounts } from '@/hooks/useAccounts';
import type { CardKind, CardNetwork } from '@/interfaces';
import {
  cvvLengthFor,
  detectNetwork,
  formatCardNumber,
  maxLengthFor,
  NETWORK_LABELS,
  onlyDigits,
} from '@/utils/cardNetwork';
import { MONTH_NAMES } from '@/utils/benefits';
import { formatExpiryInput } from '@/utils/expiry';
import { formatMoneyInput } from '@/utils/money';
import { cardFormSchema, type CardFormValues } from '@/validation/cardSchema';

import { CardBack } from './CardBack';
import { CardFace } from './CardFace';
import { CardFlip } from './CardFlip';
import { themeOf } from './CardStack';
import { ThemePicker } from './ThemePicker';

interface CardFormProps {
  initialValues: CardFormValues;
  submitLabel: string;
  onSubmit: (values: CardFormValues) => Promise<void>;
  /** Editing a card that already has a PIN: the field starts empty and keeps it. */
  hasSavedPin?: boolean;
  /** Opens the add-account screen on top of the form. */
  onAddAccount?: () => void;
}

const KINDS: { value: CardKind; label: string }[] = [
  { value: 'credit', label: 'Credit' },
  { value: 'debit', label: 'Debit' },
  { value: 'prepaid', label: 'Prepaid' },
  { value: 'forex', label: 'Forex' },
];

const NETWORK_CHOICES: CardNetwork[] = [
  'visa',
  'mastercard',
  'rupay',
  'amex',
  'diners',
  'discover',
  'other',
];

/**
 * Add / edit card. The live preview mirrors every keystroke, the network is
 * detected from the number (overridable), and focusing CVV flips the card.
 */
export function CardForm({
  initialValues,
  submitLabel,
  onSubmit,
  hasSavedPin = false,
  onAddAccount,
}: CardFormProps) {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { haptics } = useTheme();
  const { data: accounts = [] } = useAccounts();
  const [cvvFocused, setCvvFocused] = useState(false);
  const [networkOverridden, setNetworkOverridden] = useState(initialValues.network !== 'other');
  const [themeTouched, setThemeTouched] = useState(false);
  const [bankFocused, setBankFocused] = useState(false);

  const {
    control,
    handleSubmit,
    setValue,
    formState: { isSubmitting },
  } = useForm<CardFormValues>({
    resolver: zodResolver(cardFormSchema),
    defaultValues: initialValues,
    mode: 'onTouched',
  });

  const values = useWatch({ control });
  const network = (values.network ?? 'other') as CardNetwork;
  const previewTheme = themeOf({ themeId: values.themeId ?? initialValues.themeId });
  const digits = onlyDigits(values.number ?? '');
  const cardWidth = Math.min(width - SCREEN_GUTTER * 2, 380);
  const bankSuggestions = bankFocused ? suggestBanks(values.issuer ?? '') : [];

  const submit = handleSubmit(
    async (data) => {
      await onSubmit(data);
    },
    () => haptics.notify('error'),
  );

  return (
    <KeyboardAwareScrollView
      bottomOffset={24}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}
    >
      <Animated.View entering={fadeIn()} style={styles.preview}>
        <CardFlip
          flipped={cvvFocused}
          front={
            <CardFace
              width={cardWidth}
              theme={previewTheme}
              data={{
                issuer: values.nickname || values.issuer || 'Bank name',
                network,
                kind: values.kind,
                last4: digits.slice(-4).padStart(4, '•'),
                holderName: values.holderName || 'Name on card',
                expiry: values.expiry || 'MM/YY',
              }}
            />
          }
          back={
            <CardBack
              width={cardWidth}
              theme={previewTheme}
              cvv={values.cvv ? values.cvv : '•'.repeat(cvvLengthFor(network))}
            />
          }
        />
      </Animated.View>

      <Section title="Card" index={1}>
        <Controller
          control={control}
          name="number"
          render={({ field, fieldState }) => (
            <TextField
              label="Card number"
              value={field.value}
              onBlur={field.onBlur}
              onChangeText={(text) => {
                field.onChange(text);
                if (!networkOverridden) setValue('network', detectNetwork(text));
              }}
              format={(text) =>
                formatCardNumber(text, networkOverridden ? network : detectNetwork(text))
              }
              keyboardType="number-pad"
              maxLength={maxLengthFor(network) + 4}
              autoComplete="cc-number"
              error={fieldState.error?.message}
            />
          )}
        />
        <View style={styles.chips}>
          {NETWORK_CHOICES.map((choice) => (
            <Chip
              key={choice}
              label={choice === 'other' ? 'Other' : NETWORK_LABELS[choice]}
              selected={network === choice}
              onPress={() => {
                setNetworkOverridden(true);
                setValue('network', choice, { shouldValidate: digits.length > 0 });
              }}
            />
          ))}
        </View>

        <View style={styles.row}>
          <View style={styles.flex}>
            <Controller
              control={control}
              name="expiry"
              render={({ field, fieldState }) => (
                <TextField
                  label="Expiry (MM/YY)"
                  value={field.value}
                  onBlur={field.onBlur}
                  onChangeText={field.onChange}
                  format={formatExpiryInput}
                  keyboardType="number-pad"
                  maxLength={5}
                  autoComplete="cc-exp"
                  error={fieldState.error?.message}
                />
              )}
            />
          </View>
          <View style={styles.flex}>
            <Controller
              control={control}
              name="cvv"
              render={({ field, fieldState }) => (
                <TextField
                  label="CVV (optional)"
                  value={field.value}
                  onFocus={() => setCvvFocused(true)}
                  onBlur={() => {
                    setCvvFocused(false);
                    field.onBlur();
                  }}
                  onChangeText={field.onChange}
                  format={(text) => onlyDigits(text).slice(0, cvvLengthFor(network))}
                  keyboardType="number-pad"
                  secureTextEntry
                  maxLength={cvvLengthFor(network)}
                  autoComplete="cc-csc"
                  error={fieldState.error?.message}
                />
              )}
            />
          </View>
        </View>

        <Controller
          control={control}
          name="holderName"
          render={({ field, fieldState }) => (
            <TextField
              label="Name on card"
              value={field.value}
              onBlur={field.onBlur}
              onChangeText={field.onChange}
              autoCapitalize="characters"
              autoComplete="cc-name"
              error={fieldState.error?.message}
            />
          )}
        />
      </Section>

      <Section title="Issuer" index={2}>
        <Controller
          control={control}
          name="issuer"
          render={({ field, fieldState }) => (
            <TextField
              label="Bank"
              value={field.value}
              onFocus={() => setBankFocused(true)}
              onBlur={() => {
                // Delay so a suggestion tap lands before the list disappears.
                setTimeout(() => setBankFocused(false), 150);
                field.onBlur();
              }}
              onChangeText={(text) => {
                field.onChange(text);
                const suggested = themeForBank(text);
                if (suggested && !themeTouched) setValue('themeId', suggested);
              }}
              autoCapitalize="words"
              error={fieldState.error?.message}
            />
          )}
        />
        {bankSuggestions.length > 0 && (
          <Animated.View entering={fadeIn()} style={styles.chips}>
            {bankSuggestions.map((bank) => (
              <Chip
                key={bank.name}
                label={bank.name}
                onPress={() => {
                  setValue('issuer', bank.name, { shouldValidate: true });
                  if (!themeTouched) setValue('themeId', bank.theme);
                  setBankFocused(false);
                }}
              />
            ))}
          </Animated.View>
        )}
        <Controller
          control={control}
          name="nickname"
          render={({ field, fieldState }) => (
            <TextField
              label="Nickname (optional)"
              helper="Shown on the card, e.g. “Regalia” or “Travel card”."
              value={field.value}
              onBlur={field.onBlur}
              onChangeText={field.onChange}
              autoCapitalize="words"
              error={fieldState.error?.message}
            />
          )}
        />
        <Controller
          control={control}
          name="kind"
          render={({ field }) => (
            <View style={styles.chips}>
              {KINDS.map((kind) => (
                <Chip
                  key={kind.value}
                  label={kind.label}
                  selected={field.value === kind.value}
                  onPress={() => field.onChange(kind.value)}
                />
              ))}
            </View>
          )}
        />
      </Section>

      <Section title={values.kind === 'debit' ? 'PIN & bank account' : 'PIN'} index={3}>
        <Controller
          control={control}
          name="pin"
          render={({ field, fieldState }) => (
            <TextField
              label={values.kind === 'debit' ? 'ATM PIN (optional)' : 'Card PIN (optional)'}
              helper={
                hasSavedPin
                  ? values.removePin
                    ? 'The saved PIN will be removed.'
                    : 'A PIN is saved. Type a new one to replace it.'
                  : 'Shown only after your fingerprint, every time.'
              }
              value={field.value}
              onBlur={field.onBlur}
              onChangeText={(text) => {
                field.onChange(text);
                if (text) setValue('removePin', false);
              }}
              format={(text) => onlyDigits(text).slice(0, 6)}
              keyboardType="number-pad"
              secureTextEntry
              maxLength={6}
              autoComplete="off"
              error={fieldState.error?.message}
            />
          )}
        />
        {hasSavedPin && !values.pin && (
          <View style={styles.chips}>
            <Chip
              label="Remove saved PIN"
              selected={!!values.removePin}
              onPress={() => setValue('removePin', !values.removePin)}
            />
          </View>
        )}
        {values.kind === 'debit' && (
          <Controller
            control={control}
            name="accountId"
            render={({ field }) => (
              <View style={styles.linked}>
                <Text variant="caption" color="inkMuted">
                  Money comes from
                </Text>
                <View style={styles.chips}>
                  <Chip
                    label="Not linked"
                    selected={!field.value}
                    onPress={() => field.onChange('')}
                  />
                  {accounts.map((account) => (
                    <Chip
                      key={account.id}
                      label={`${account.nickname} ··${account.last4}`}
                      selected={field.value === account.id}
                      onPress={() => field.onChange(account.id)}
                    />
                  ))}
                  {onAddAccount && <Chip label="+ Add account" onPress={onAddAccount} />}
                </View>
              </View>
            )}
          />
        )}
      </Section>

      <Section title="If it's lost" index={4}>
        <Controller
          control={control}
          name="helpline"
          render={({ field, fieldState }) => (
            <TextField
              label="Block-card number (optional)"
              helper={
                helplinesFor(values.issuer ?? '').length > 0
                  ? `Leave empty to use ${values.issuer}'s listed number.`
                  : 'The number on the back of your card, for blocking it fast.'
              }
              value={field.value}
              onBlur={field.onBlur}
              onChangeText={field.onChange}
              keyboardType="phone-pad"
              error={fieldState.error?.message}
            />
          )}
        />
      </Section>

      {values.kind === 'credit' && (
        <Section title="Limit & billing" index={4}>
          <View style={styles.row}>
            <View style={styles.flex}>
              <MoneyField control={control} name="creditLimit" label="Credit limit (₹)" />
            </View>
            <View style={styles.flex}>
              <MoneyField control={control} name="outstanding" label="Outstanding (₹)" />
            </View>
          </View>
          <View style={styles.row}>
            <View style={styles.flex}>
              <DayField control={control} name="statementDay" label="Statement day" />
            </View>
            <View style={styles.flex}>
              <DayField control={control} name="dueDay" label="Due day" />
            </View>
          </View>
          <Controller
            control={control}
            name="renewalMonth"
            render={({ field }) => (
              <View style={styles.linked}>
                <Text variant="caption" color="inkMuted">
                  Card year renews in (for fee-waiver targets)
                </Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  keyboardShouldPersistTaps="handled"
                  contentContainerStyle={styles.months}
                  style={styles.bleed}
                >
                  {MONTH_NAMES.map((name, index) => {
                    const value = String(index + 1);
                    return (
                      <Chip
                        key={name}
                        label={name.slice(0, 3)}
                        selected={field.value === value}
                        onPress={() => field.onChange(field.value === value ? '' : value)}
                      />
                    );
                  })}
                </ScrollView>
              </View>
            )}
          />
        </Section>
      )}

      <Section title="Look" index={5}>
        <Controller
          control={control}
          name="themeId"
          render={({ field }) => (
            <ThemePicker
              value={field.value}
              onChange={(id) => {
                setThemeTouched(true);
                field.onChange(id);
              }}
            />
          )}
        />
      </Section>

      <Section title="Notes" index={6}>
        <Controller
          control={control}
          name="notes"
          render={({ field, fieldState }) => (
            <TextField
              label="Notes (optional)"
              value={field.value}
              onBlur={field.onBlur}
              onChangeText={field.onChange}
              error={fieldState.error?.message}
            />
          )}
        />
      </Section>

      <Button label={submitLabel} fullWidth loading={isSubmitting} onPress={submit} />
    </KeyboardAwareScrollView>
  );
}

function Section({
  title,
  index,
  children,
}: {
  title: string;
  index: number;
  children: React.ReactNode;
}) {
  return (
    <Animated.View entering={riseIn(index, { stagger: 40 })} style={styles.section}>
      <Text variant="overline" color="inkMuted" uppercase>
        {title}
      </Text>
      {children}
    </Animated.View>
  );
}

type FormControl = ReturnType<typeof useForm<CardFormValues>>['control'];

function MoneyField({
  control,
  name,
  label,
}: {
  control: FormControl;
  name: 'creditLimit' | 'outstanding';
  label: string;
}) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <TextField
          label={label}
          value={field.value}
          onBlur={field.onBlur}
          onChangeText={field.onChange}
          format={formatMoneyInput}
          keyboardType="decimal-pad"
          error={fieldState.error?.message}
        />
      )}
    />
  );
}

function DayField({
  control,
  name,
  label,
}: {
  control: FormControl;
  name: 'statementDay' | 'dueDay';
  label: string;
}) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <TextField
          label={label}
          value={field.value}
          onBlur={field.onBlur}
          onChangeText={field.onChange}
          format={(text) => onlyDigits(text).slice(0, 2)}
          keyboardType="number-pad"
          maxLength={2}
          error={fieldState.error?.message}
        />
      )}
    />
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: SCREEN_GUTTER, gap: 24 },
  preview: { alignItems: 'center', paddingVertical: 8 },
  section: { gap: 12 },
  row: { flexDirection: 'row', gap: 12 },
  flex: { flex: 1 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  linked: { gap: 8 },
  bleed: { marginHorizontal: -SCREEN_GUTTER },
  months: { gap: 8, paddingHorizontal: SCREEN_GUTTER },
});
