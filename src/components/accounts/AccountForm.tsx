import { zodResolver } from '@hookform/resolvers/zod';
import { ShieldCheck } from 'lucide-react-native';
import { type ReactNode, useState } from 'react';
import { type Control, Controller, useForm, useWatch } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { suggestBanks } from '@/constants/banks';
import { OwnerField } from '@/components/people';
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
import { ACCOUNT_TYPE_LABELS, formatAccountNumber } from '@/utils/bankAccount';
import { onlyDigits } from '@/utils/cardNetwork';
import {
  ACCOUNT_TYPES,
  type AccountFormValues,
  accountFormSchema,
} from '@/validation/accountSchema';

interface AccountFormProps {
  initialValues: AccountFormValues;
  submitLabel: string;
  onSubmit: (values: AccountFormValues) => Promise<void>;
  /** Editing: which PINs are already saved (their fields start empty and keep them). */
  saved?: { mpin: boolean; upiPin: boolean };
}

/** Add / edit a bank account: the account itself, branch + UPI, then logins and PINs. */
export function AccountForm({ initialValues, submitLabel, onSubmit, saved }: AccountFormProps) {
  const insets = useSafeAreaInsets();
  const { colors, haptics } = useTheme();
  const [bankFocused, setBankFocused] = useState(false);

  const {
    control,
    handleSubmit,
    setValue,
    formState: { isSubmitting },
  } = useForm<AccountFormValues>({
    resolver: zodResolver(accountFormSchema),
    defaultValues: initialValues,
    mode: 'onTouched',
  });
  const values = useWatch({ control });
  const bankSuggestions = bankFocused ? suggestBanks(values.bank ?? '') : [];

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
      <Section title="Account" index={0}>
        <Controller
          control={control}
          name="bank"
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
              onChangeText={field.onChange}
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
                  setValue('bank', bank.name, { shouldValidate: true });
                  setBankFocused(false);
                }}
              />
            ))}
          </Animated.View>
        )}
        <Controller
          control={control}
          name="accountType"
          render={({ field }) => (
            <View style={styles.chips}>
              {ACCOUNT_TYPES.map((type) => (
                <Chip
                  key={type}
                  label={ACCOUNT_TYPE_LABELS[type]}
                  selected={field.value === type}
                  onPress={() => field.onChange(type)}
                />
              ))}
            </View>
          )}
        />
        <Field
          control={control}
          name="accountNumber"
          label="Account number"
          format={(text) => formatAccountNumber(onlyDigits(text).slice(0, 20))}
          keyboardType="number-pad"
        />
        <Field
          control={control}
          name="holderName"
          label="Account holder (optional)"
          autoCapitalize="characters"
        />
        <OwnerField control={control} holderName={values.holderName} followName={!saved} />
        <Field
          control={control}
          name="nickname"
          label="Nickname (optional)"
          helper="e.g. “Salary account” or “Joint with Mom”."
          autoCapitalize="words"
        />
      </Section>

      <Section title="Branch & UPI" index={1}>
        <View style={styles.row}>
          <View style={styles.flex}>
            <Field
              control={control}
              name="ifsc"
              label="IFSC (optional)"
              format={(text) =>
                text
                  .toUpperCase()
                  .replace(/[^A-Z0-9]/g, '')
                  .slice(0, 11)
              }
              autoCapitalize="characters"
            />
          </View>
          <View style={styles.flex}>
            <Field
              control={control}
              name="branch"
              label="Branch (optional)"
              autoCapitalize="words"
            />
          </View>
        </View>
        <Field
          control={control}
          name="upiId"
          label="UPI ID (optional)"
          helper="Safe to share — people pay you with it."
          autoCapitalize="none"
          keyboardType="email-address"
        />
      </Section>

      <Section title="Logins & PINs" index={2}>
        <View style={[styles.note, { backgroundColor: colors.primarySoft }]}>
          <ShieldCheck size={18} color={colors.primary} strokeWidth={1.7} />
          <Text variant="caption" color="inkMuted" style={styles.flex}>
            Banks advise against writing these down anywhere. If you keep them here, Vaultlet
            encrypts them and asks for your fingerprint every time they&apos;re shown. Your bank
            will never ask you for a PIN.
          </Text>
        </View>
        <View style={styles.row}>
          <View style={styles.flex}>
            <Field control={control} name="customerId" label="Customer ID" autoCapitalize="none" />
          </View>
          <View style={styles.flex}>
            <Field
              control={control}
              name="netBankingId"
              label="Net-banking ID"
              autoCapitalize="none"
            />
          </View>
        </View>
        <View style={styles.row}>
          <View style={styles.flex}>
            <PinField
              control={control}
              name="mpin"
              label="MPIN"
              saved={!!saved?.mpin}
              removing={!!values.removeMpin}
              onTyped={() => setValue('removeMpin', false)}
            />
          </View>
          <View style={styles.flex}>
            <PinField
              control={control}
              name="upiPin"
              label="UPI PIN"
              saved={!!saved?.upiPin}
              removing={!!values.removeUpiPin}
              onTyped={() => setValue('removeUpiPin', false)}
            />
          </View>
        </View>
        {(saved?.mpin && !values.mpin) || (saved?.upiPin && !values.upiPin) ? (
          <View style={styles.chips}>
            {saved?.mpin && !values.mpin && (
              <Chip
                label="Remove saved MPIN"
                selected={!!values.removeMpin}
                onPress={() => setValue('removeMpin', !values.removeMpin)}
              />
            )}
            {saved?.upiPin && !values.upiPin && (
              <Chip
                label="Remove saved UPI PIN"
                selected={!!values.removeUpiPin}
                onPress={() => setValue('removeUpiPin', !values.removeUpiPin)}
              />
            )}
          </View>
        ) : null}
      </Section>

      <Section title="Notes" index={3}>
        <Field control={control} name="notes" label="Notes (optional)" />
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
  children: ReactNode;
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

type TextName = Exclude<keyof AccountFormValues, 'accountType' | 'removeMpin' | 'removeUpiPin'>;

function Field({
  control,
  name,
  label,
  helper,
  format,
  keyboardType,
  autoCapitalize,
}: {
  control: Control<AccountFormValues>;
  name: TextName;
  label: string;
  helper?: string;
  format?: (text: string) => string;
  keyboardType?: 'number-pad' | 'email-address';
  autoCapitalize?: 'none' | 'words' | 'characters';
}) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <TextField
          label={label}
          helper={helper}
          value={field.value}
          onBlur={field.onBlur}
          onChangeText={field.onChange}
          format={format}
          keyboardType={keyboardType}
          autoCapitalize={autoCapitalize}
          autoCorrect={false}
          error={fieldState.error?.message}
        />
      )}
    />
  );
}

function PinField({
  control,
  name,
  label,
  saved,
  removing,
  onTyped,
}: {
  control: Control<AccountFormValues>;
  name: 'mpin' | 'upiPin';
  label: string;
  saved: boolean;
  removing: boolean;
  onTyped: () => void;
}) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <TextField
          label={`${label} (optional)`}
          helper={saved ? (removing ? 'Will be removed.' : 'Saved. Type to replace.') : undefined}
          value={field.value}
          onBlur={field.onBlur}
          onChangeText={(text) => {
            field.onChange(text);
            if (text) onTyped();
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
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: SCREEN_GUTTER, gap: 24, paddingTop: 8 },
  section: { gap: 12 },
  row: { flexDirection: 'row', gap: 12 },
  flex: { flex: 1 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  note: { flexDirection: 'row', gap: 10, padding: 12, borderRadius: 14, alignItems: 'flex-start' },
});
