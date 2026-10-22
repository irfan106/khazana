import { zodResolver } from '@hookform/resolvers/zod';
import { ScanLine } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { Controller, type FieldErrors, useForm, useWatch } from 'react-hook-form';
import { BackHandler, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import {
  KeyboardAwareScrollView,
  type KeyboardAwareScrollViewRef,
} from 'react-native-keyboard-controller';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  bankDesignFor,
  debitDesignFor,
  detectCardDesign,
  suggestedLookId,
} from '@/constants/cardDesigns';
import { helplinesFor } from '@/constants/helplines';
import {
  Button,
  Chip,
  fadeIn,
  PressableScale,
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
import { cardFormSchema, type CardFormValues } from '@/validation/cardSchema';

import { CardBack } from './CardBack';
import { CardFace } from './CardFace';
import { CardFlip } from './CardFlip';
import { DayField, MoneyField, MoreRow, ordinal, StepBar } from './CardFormParts';
import { OwnerField } from '@/components/people';

import { CardPickStep, type PickedCard } from './CardPickStep';
import { themeOf } from './CardStack';
import { LookSwatch, ThemePicker } from './ThemePicker';

interface CardFormProps {
  initialValues: CardFormValues;
  submitLabel: string;
  onSubmit: (values: CardFormValues) => Promise<void>;
  /** Editing a saved card: every step can be opened and saving works from each. */
  editing?: boolean;
  /** Step to open first (a scan lands on the details to check). */
  startStep?: Step;
  /** Editing a card that already has a PIN: the field starts empty and keeps it. */
  hasSavedPin?: boolean;
  /** Opens the add-account screen on top of the form. */
  onAddAccount?: () => void;
  /** Offers scanning instead of typing the details. */
  onScan?: () => void;
}

type Step = 0 | 1 | 2;
const STEPS = ['Card', 'Details', 'More'];

type MoreKey = 'limits' | 'renewal' | 'pin' | 'account' | 'helpline' | 'look' | 'notes';

const DETAIL_FIELDS = ['number', 'network', 'expiry', 'cvv', 'holderName'] as const;
const MORE_FIELDS: Partial<Record<keyof CardFormValues, MoreKey>> = {
  creditLimit: 'limits',
  outstanding: 'limits',
  statementDay: 'limits',
  dueDay: 'limits',
  renewalMonth: 'renewal',
  pin: 'pin',
  removePin: 'pin',
  accountId: 'account',
  helpline: 'helpline',
  themeId: 'look',
  notes: 'notes',
};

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
 * Add / edit card in three steps: which card it is (sets bank, name and look),
 * the details printed on it, then optional extras. The live preview mirrors
 * every keystroke and focusing CVV flips it.
 */
export function CardForm({
  initialValues,
  submitLabel,
  onSubmit,
  editing = false,
  startStep = 0,
  hasSavedPin = false,
  onAddAccount,
  onScan,
}: CardFormProps) {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { haptics } = useTheme();
  const { data: accounts = [] } = useAccounts();
  const scrollRef = useRef<KeyboardAwareScrollViewRef>(null);
  const [step, setStepState] = useState<Step>(startStep);
  const [reached, setReached] = useState<Step>(editing ? 2 : startStep);
  const [openRow, setOpenRow] = useState<MoreKey | null>(null);
  const [cvvFocused, setCvvFocused] = useState(false);
  const [networkOverridden, setNetworkOverridden] = useState(initialValues.network !== 'other');
  const [networkOpen, setNetworkOpen] = useState(false);
  const [themeTouched, setThemeTouched] = useState(editing);

  const {
    control,
    handleSubmit,
    setValue,
    trigger,
    formState: { isSubmitting, errors },
  } = useForm<CardFormValues>({
    resolver: zodResolver(cardFormSchema),
    defaultValues: initialValues,
    mode: 'onTouched',
  });

  const values = useWatch({ control });
  const kind = (values.kind ?? 'credit') as CardKind;
  const issuer = values.issuer ?? '';
  const network = (values.network ?? 'other') as CardNetwork;
  const previewTheme = themeOf({ themeId: values.themeId ?? initialValues.themeId });
  const digits = onlyDigits(values.number ?? '');
  const cardWidth = Math.min(width - SCREEN_GUTTER * 2, 380);

  const setStep = (next: Step) => {
    setStepState(next);
    setReached((current) => (next > current ? next : current));
  };

  // Each step starts at the top.
  useEffect(() => {
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [step]);

  // Android back walks back through the steps of a new card.
  useEffect(() => {
    if (editing || step === 0) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      setStepState((current) => (current > 0 ? ((current - 1) as Step) : current));
      return true;
    });
    return () => sub.remove();
  }, [editing, step]);

  // Until the user picks a look, follow what the card looks like.
  const followCard = (next: { issuer?: string; nickname?: string; kind?: string }) => {
    if (themeTouched) return;
    const look = suggestedLookId({
      issuer: next.issuer ?? issuer,
      nickname: next.nickname ?? values.nickname ?? '',
      kind: next.kind ?? kind,
    });
    if (look) setValue('themeId', look);
  };

  const pickCard = (card: PickedCard) => {
    setValue('issuer', card.issuer, { shouldValidate: true });
    setValue('nickname', card.nickname, { shouldValidate: true });
    if (!themeTouched) {
      const look =
        kind === 'debit'
          ? suggestedLookId({ issuer: card.issuer, kind })
          : (card.lookId ??
            suggestedLookId({ issuer: card.issuer, nickname: card.nickname, kind }));
      if (look) setValue('themeId', look);
    }
    if (!editing) setStep(1);
  };

  const toMore = async () => {
    if (await trigger([...DETAIL_FIELDS])) setStep(2);
    else haptics.notify('error');
  };

  // A problem in a step that isn't showing opens that step (and section).
  const showInvalid = (invalid: FieldErrors<CardFormValues>) => {
    haptics.notify('error');
    const fields = Object.keys(invalid) as (keyof CardFormValues)[];
    if (fields.some((field) => field === 'issuer' || field === 'nickname')) setStep(0);
    else if (fields.some((field) => (DETAIL_FIELDS as readonly string[]).includes(field)))
      setStep(1);
    else {
      const row = fields.map((field) => MORE_FIELDS[field]).find((key) => key != null);
      setStep(2);
      if (row) setOpenRow(row);
    }
  };

  const submit = handleSubmit(async (data) => {
    await onSubmit(data);
  }, showInvalid);

  const toggle = (key: MoreKey) => setOpenRow((current) => (current === key ? null : key));
  const saveButton = (
    <Button label={submitLabel} fullWidth loading={isSubmitting} onPress={submit} />
  );

  return (
    <KeyboardAwareScrollView
      ref={scrollRef}
      bottomOffset={24}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}
    >
      <StepBar
        steps={STEPS}
        current={step}
        canOpen={(index) => editing || index <= reached}
        onOpen={(index) => (index === 2 && !editing ? void toMore() : setStep(index as Step))}
      />

      {/* Step 1 lists cards with their looks, so the big preview waits for step 2. */}
      {step > 0 && (
        <Animated.View entering={fadeIn()} style={styles.preview}>
          <CardFlip
            flipped={cvvFocused}
            front={
              <CardFace
                width={cardWidth}
                theme={previewTheme}
                data={{
                  issuer: values.nickname || issuer || 'Your card',
                  network,
                  kind,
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
      )}

      {step === 0 && (
        <Animated.View key="pick" entering={fadeIn()} style={styles.section}>
          <CardPickStep
            kind={kind}
            onKindChange={(next) => {
              setValue('kind', next);
              followCard({ kind: next });
            }}
            issuer={issuer}
            nickname={values.nickname ?? ''}
            theme={previewTheme}
            onPick={pickCard}
            onNext={() => setStep(1)}
            issuerError={errors.issuer?.message}
          />
          {editing && saveButton}
        </Animated.View>
      )}

      {step === 1 && (
        <Animated.View key="details" entering={fadeIn()} style={styles.section}>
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
          <View style={styles.networkRow}>
            <Text variant="caption" color="inkMuted" style={styles.flex}>
              {digits.length === 0
                ? 'Network is detected from the number.'
                : network === 'other'
                  ? 'Network not recognised yet.'
                  : `${NETWORK_LABELS[network]}${networkOverridden ? '' : ' · detected'}`}
            </Text>
            <PressableScale
              accessibilityRole="button"
              accessibilityLabel="Change card network"
              hitSlop={10}
              onPress={() => setNetworkOpen((open) => !open)}
            >
              <Text variant="label" color="primary">
                {networkOpen ? 'Done' : 'Change'}
              </Text>
            </PressableScale>
          </View>
          {networkOpen && (
            <Animated.View entering={fadeIn()} style={styles.chips}>
              {NETWORK_CHOICES.map((choice) => (
                <Chip
                  key={choice}
                  label={choice === 'other' ? 'Other' : NETWORK_LABELS[choice]}
                  selected={network === choice}
                  onPress={() => {
                    setNetworkOverridden(true);
                    setValue('network', choice, { shouldValidate: digits.length > 0 });
                    setNetworkOpen(false);
                  }}
                />
              ))}
            </Animated.View>
          )}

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
                    label="CVV"
                    helper="Optional"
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

          <OwnerField control={control} holderName={values.holderName} followName={!editing} />

          <View style={styles.actions}>
            {saveButton}
            {!editing && (
              <Button label="Add more details" variant="glass" fullWidth onPress={toMore} />
            )}
            {onScan && !editing && (
              <Button label="Scan card instead" variant="ghost" icon={ScanLine} onPress={onScan} />
            )}
          </View>
        </Animated.View>
      )}

      {step === 2 && (
        <Animated.View key="more" entering={fadeIn()} style={styles.section}>
          <Text variant="caption" color="inkMuted">
            All optional — add what you&apos;ll find useful. You can do this later too.
          </Text>

          {kind === 'credit' && (
            <MoreRow
              title="Limit & bill dates"
              {...limitsSummary(values)}
              open={openRow === 'limits'}
              onToggle={() => toggle('limits')}
            >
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
                  <DayField control={control} name="statementDay" label="Bill day" />
                </View>
                <View style={styles.flex}>
                  <DayField control={control} name="dueDay" label="Due day" />
                </View>
              </View>
              <Text variant="caption" color="inkMuted">
                Days of the month, for bill and due-date reminders.
              </Text>
            </MoreRow>
          )}

          <MoreRow
            title={kind === 'debit' ? 'ATM PIN' : 'Card PIN'}
            {...pinSummary(values, hasSavedPin)}
            open={openRow === 'pin'}
            onToggle={() => toggle('pin')}
          >
            <Controller
              control={control}
              name="pin"
              render={({ field, fieldState }) => (
                <TextField
                  label={kind === 'debit' ? 'ATM PIN' : 'Card PIN'}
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
          </MoreRow>

          {kind === 'debit' && (
            <MoreRow
              title="Bank account"
              {...accountSummary(values.accountId, accounts)}
              open={openRow === 'account'}
              onToggle={() => toggle('account')}
            >
              <Controller
                control={control}
                name="accountId"
                render={({ field }) => (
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
                )}
              />
            </MoreRow>
          )}

          {kind === 'credit' && (
            <MoreRow
              title="Card year renews"
              summary={
                values.renewalMonth
                  ? `${MONTH_NAMES[Number(values.renewalMonth) - 1]} · for fee-waiver targets`
                  : 'Not added'
              }
              filled={!!values.renewalMonth}
              open={openRow === 'renewal'}
              onToggle={() => toggle('renewal')}
            >
              <Controller
                control={control}
                name="renewalMonth"
                render={({ field }) => (
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    keyboardShouldPersistTaps="handled"
                    contentContainerStyle={styles.months}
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
                )}
              />
            </MoreRow>
          )}

          <MoreRow
            title="Block-card number"
            summary={
              values.helpline?.trim() ||
              (helplinesFor(issuer).length > 0 ? `Uses ${issuer}'s number` : 'Not added')
            }
            filled={!!values.helpline?.trim() || helplinesFor(issuer).length > 0}
            open={openRow === 'helpline'}
            onToggle={() => toggle('helpline')}
          >
            <Controller
              control={control}
              name="helpline"
              render={({ field, fieldState }) => (
                <TextField
                  label="Block-card number"
                  helper={
                    helplinesFor(issuer).length > 0
                      ? `Leave empty to use ${issuer}'s listed number.`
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
          </MoreRow>

          <MoreRow
            title="Look"
            summary={previewTheme.name}
            filled
            accessory={<LookSwatch theme={previewTheme} width={40} />}
            open={openRow === 'look'}
            onToggle={() => toggle('look')}
          >
            <Controller
              control={control}
              name="themeId"
              render={({ field }) => (
                <ThemePicker
                  suggestions={lookSuggestions(issuer, values.nickname, kind)}
                  value={field.value}
                  onChange={(id) => {
                    setThemeTouched(true);
                    field.onChange(id);
                  }}
                />
              )}
            />
          </MoreRow>

          <MoreRow
            title="Notes"
            summary={values.notes?.trim() || 'Not added'}
            filled={!!values.notes?.trim()}
            open={openRow === 'notes'}
            onToggle={() => toggle('notes')}
          >
            <Controller
              control={control}
              name="notes"
              render={({ field, fieldState }) => (
                <TextField
                  label="Notes"
                  value={field.value}
                  onBlur={field.onBlur}
                  onChangeText={field.onChange}
                  multiline
                  error={fieldState.error?.message}
                />
              )}
            />
          </MoreRow>

          <View style={styles.actions}>{saveButton}</View>
        </Animated.View>
      )}
    </KeyboardAwareScrollView>
  );
}

type Values = Partial<CardFormValues>;

function limitsSummary(values: Values) {
  const parts = [
    values.creditLimit ? `₹${values.creditLimit} limit` : null,
    values.statementDay ? `bill ${ordinal(Number(values.statementDay))}` : null,
    values.dueDay ? `due ${ordinal(Number(values.dueDay))}` : null,
  ].filter((part) => part != null);
  return {
    summary: parts.length > 0 ? parts.join(' · ') : 'For bill and due-date reminders',
    filled: parts.length > 0,
  };
}

function pinSummary(values: Values, hasSavedPin: boolean) {
  if (values.pin) return { summary: hasSavedPin ? 'New PIN' : 'Added', filled: true };
  if (hasSavedPin) {
    return values.removePin
      ? { summary: 'Will be removed', filled: true }
      : { summary: 'Saved', filled: true };
  }
  return { summary: 'Not added', filled: false };
}

function accountSummary(
  accountId: string | undefined,
  accounts: { id: string; nickname: string; last4: string }[],
) {
  const account = accounts.find((item) => item.id === accountId);
  return account
    ? { summary: `${account.nickname} ··${account.last4}`, filled: true }
    : { summary: 'Not linked', filled: false };
}

/** Looks that match this card: its product, the bank's debit look, the bank's colours. */
function lookSuggestions(issuer: string, nickname: string | undefined, kind: CardKind) {
  return [
    detectCardDesign({ issuer, nickname, kind }),
    kind === 'debit' ? debitDesignFor(issuer) : undefined,
    bankDesignFor(issuer),
  ].filter(
    (look, index, all): look is NonNullable<typeof look> =>
      look != null && all.findIndex((other) => other?.id === look.id) === index,
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: SCREEN_GUTTER, gap: 18, paddingTop: 4 },
  preview: { alignItems: 'center', paddingVertical: 4 },
  section: { gap: 14 },
  row: { flexDirection: 'row', gap: 12 },
  flex: { flex: 1 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  networkRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: -6 },
  months: { gap: 8 },
  actions: { gap: 10, marginTop: 6 },
});
