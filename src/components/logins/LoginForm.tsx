import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff, Wand2 } from 'lucide-react-native';
import { type ReactNode, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { Pressable, StyleSheet, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { OwnerField } from '@/components/people';
import {
  Button,
  Chip,
  ProgressBar,
  riseIn,
  SCREEN_GUTTER,
  Text,
  TextField,
  useTheme,
} from '@/design-system';
import { STRENGTH_LABELS } from '@/utils/passphrase';
import { LOGIN_CATEGORY_LABELS, passwordStrength } from '@/utils/passwords';
import {
  guessCategory,
  LOGIN_CATEGORIES,
  type LoginFormValues,
  loginFormSchema,
} from '@/validation/loginSchema';

import { PasswordGenerator } from './PasswordGenerator';

interface LoginFormProps {
  initialValues: LoginFormValues;
  submitLabel: string;
  onSubmit: (values: LoginFormValues) => Promise<void>;
}

/** Add / edit a login: where, who, the password (typed or generated), then notes. */
export function LoginForm({ initialValues, submitLabel, onSubmit }: LoginFormProps) {
  const insets = useSafeAreaInsets();
  const { colors, haptics } = useTheme();
  const [showPassword, setShowPassword] = useState(false);
  const [generating, setGenerating] = useState(!initialValues.password);
  const [categoryTouched, setCategoryTouched] = useState(initialValues.category !== 'other');

  const {
    control,
    handleSubmit,
    setValue,
    formState: { isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginFormSchema),
    defaultValues: initialValues,
    mode: 'onTouched',
  });
  const password = useWatch({ control, name: 'password' }) ?? '';
  const strength = passwordStrength(password);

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
      <Section title="Site or app" index={0}>
        <OwnerField control={control} />
        <Controller
          control={control}
          name="title"
          render={({ field, fieldState }) => (
            <TextField
              label="Name"
              helper="e.g. Netflix, Gmail, HDFC NetBanking"
              value={field.value}
              onBlur={field.onBlur}
              onChangeText={(text) => {
                field.onChange(text);
                const guess = guessCategory(text);
                if (guess && !categoryTouched) setValue('category', guess);
              }}
              autoCapitalize="words"
              error={fieldState.error?.message}
            />
          )}
        />
        <Controller
          control={control}
          name="url"
          render={({ field, fieldState }) => (
            <TextField
              label="Website (optional)"
              value={field.value}
              onBlur={field.onBlur}
              onChangeText={field.onChange}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
              error={fieldState.error?.message}
            />
          )}
        />
        <Controller
          control={control}
          name="category"
          render={({ field }) => (
            <View style={styles.chips}>
              {LOGIN_CATEGORIES.map((category) => (
                <Chip
                  key={category}
                  label={LOGIN_CATEGORY_LABELS[category]}
                  selected={field.value === category}
                  onPress={() => {
                    setCategoryTouched(true);
                    field.onChange(category);
                  }}
                />
              ))}
            </View>
          )}
        />
      </Section>

      <Section title="Sign-in" index={1}>
        <Controller
          control={control}
          name="username"
          render={({ field, fieldState }) => (
            <TextField
              label="Username or email (optional)"
              value={field.value}
              onBlur={field.onBlur}
              onChangeText={field.onChange}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
              error={fieldState.error?.message}
            />
          )}
        />
        <Controller
          control={control}
          name="password"
          render={({ field, fieldState }) => (
            <TextField
              label="Password"
              value={field.value}
              onBlur={field.onBlur}
              onChangeText={field.onChange}
              secureTextEntry={!showPassword}
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="off"
              importantForAutofill="no"
              error={fieldState.error?.message}
              accessory={
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
                  hitSlop={10}
                  onPress={() => setShowPassword((shown) => !shown)}
                >
                  {showPassword ? (
                    <EyeOff size={20} color={colors.inkMuted} strokeWidth={1.7} />
                  ) : (
                    <Eye size={20} color={colors.inkMuted} strokeWidth={1.7} />
                  )}
                </Pressable>
              }
            />
          )}
        />
        {password.length > 0 && (
          <View style={styles.strength}>
            <View style={styles.flex}>
              <ProgressBar
                value={strength / 4}
                tone={strength >= 3 ? 'success' : strength >= 2 ? 'primary' : 'danger'}
                accessibilityLabel="Password strength"
              />
            </View>
            <Text variant="caption" color="inkMuted" style={styles.strengthLabel}>
              {STRENGTH_LABELS[strength]}
            </Text>
          </View>
        )}
        {generating ? (
          <PasswordGenerator
            onUse={(generated) => {
              setValue('password', generated, { shouldValidate: true, shouldDirty: true });
              setShowPassword(true);
              setGenerating(false);
              haptics.notify('success');
            }}
          />
        ) : (
          <View style={styles.chips}>
            <Chip
              label="Generate a strong password"
              icon={Wand2}
              onPress={() => setGenerating(true)}
            />
          </View>
        )}
      </Section>

      <Section title="Notes" index={2}>
        <Controller
          control={control}
          name="notes"
          render={({ field, fieldState }) => (
            <TextField
              label="Notes (optional)"
              helper="Security questions, recovery codes… hidden like the password."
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

const styles = StyleSheet.create({
  content: { paddingHorizontal: SCREEN_GUTTER, gap: 24, paddingTop: 8 },
  section: { gap: 12 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  strength: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  strengthLabel: { minWidth: 64, textAlign: 'right' },
  flex: { flex: 1 },
});
