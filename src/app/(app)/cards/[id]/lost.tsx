import { router, useLocalSearchParams } from 'expo-router';
import { Globe, Pencil, Phone, ShieldAlert, X } from 'lucide-react-native';
import { type ReactNode, useState } from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { InfoPanel } from '@/components/common';
import {
  CYBER_FRAUD_HELPLINE,
  CYBER_FRAUD_PORTAL,
  type Helpline,
  helplinesFor,
  telUri,
} from '@/constants/helplines';
import {
  Button,
  Divider,
  IconButton,
  Screen,
  SCREEN_GUTTER,
  Switch,
  Text,
  TextField,
  useTheme,
  useToast,
} from '@/design-system';
import { useCard, useCardMutations } from '@/hooks/useCards';

/** Step-by-step help when a card goes missing: block it, mark it, report fraud, replace it. */
export default function LostCardScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const { colors, haptics } = useTheme();
  const toast = useToast();
  const card = useCard(id);
  const { update } = useCardMutations();
  const [editing, setEditing] = useState(false);
  const [helpline, setHelpline] = useState('');

  if (!card) return <Screen>{null}</Screen>;

  const listed = helplinesFor(card.issuer);
  const call = (number: string) => {
    haptics.impact('medium');
    void Linking.openURL(telUri(number));
  };

  const saveHelpline = () => {
    const value = helpline.trim();
    if (value && !/^\+?[\d\s-]{3,20}$/.test(value)) {
      toast.show({ message: 'Use digits only, e.g. 1800 123 4567.', tone: 'error' });
      return;
    }
    update.mutate(
      { id: card.id, patch: { helpline: value || null } },
      { onSuccess: () => setEditing(false) },
    );
  };

  return (
    <Screen padded={false} contentStyle={styles.screen}>
      <View style={styles.header}>
        <IconButton icon={X} accessibilityLabel="Close" onPress={() => router.back()} />
        <View style={styles.headerText}>
          <Text variant="headline">Lost or stolen card</Text>
          <Text variant="caption" color="inkMuted" numberOfLines={1}>
            {card.nickname || card.issuer} · •••• {card.last4}
          </Text>
        </View>
        <View style={styles.spacer} />
      </View>

      <KeyboardAwareScrollView
        bottomOffset={24}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}
      >
        <Step number={1} title="Block the card now">
          <InfoPanel>
            {card.helpline && (
              <>
                <CallRow
                  helpline={{ label: 'Your saved number', number: card.helpline }}
                  onCall={call}
                />
                {listed.length > 0 && <Divider />}
              </>
            )}
            {listed.map((line, index) => (
              <View key={`${line.number}-${index}`} style={styles.rows}>
                {index > 0 && <Divider />}
                <CallRow helpline={line} onCall={call} />
              </View>
            ))}
            {!card.helpline && listed.length === 0 && (
              <Text color="inkMuted">
                Call the number on the back of your card, or block it in {card.issuer}&apos;s app.
                Save the number below so it&apos;s here next time.
              </Text>
            )}
          </InfoPanel>
          {listed.length > 0 && (
            <Text variant="caption" color="inkSubtle" style={styles.note}>
              From {card.issuer}&apos;s published contacts. If in doubt, use the number on the back
              of your card or block it in the bank&apos;s app.
            </Text>
          )}
          {editing ? (
            <View style={styles.row}>
              <View style={styles.flex}>
                <TextField
                  label="Number for this card"
                  value={helpline}
                  onChangeText={setHelpline}
                  keyboardType="phone-pad"
                  autoFocus
                />
              </View>
              <Button label="Save" onPress={saveHelpline} />
            </View>
          ) : (
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                setHelpline(card.helpline ?? '');
                setEditing(true);
              }}
              style={styles.link}
              hitSlop={6}
            >
              <Pencil size={14} color={colors.primary} strokeWidth={2} />
              <Text variant="label" color="primary">
                {card.helpline ? 'Change saved number' : 'Save a number for this card'}
              </Text>
            </Pressable>
          )}
        </Step>

        <Step number={2} title="Mark it frozen here">
          <InfoPanel>
            <View style={styles.spaceBetween}>
              <Text>Frozen in Vaultlet</Text>
              <Switch
                value={card.isFrozen}
                onValueChange={(frozen) =>
                  update.mutate({ id: card.id, patch: { isFrozen: frozen } })
                }
                accessibilityLabel="Mark card frozen"
              />
            </View>
            <Text variant="caption" color="inkMuted">
              A reminder for you only — the bank blocks the card, not Vaultlet.
            </Text>
          </InfoPanel>
        </Step>

        <Step number={3} title="Money already taken?">
          <InfoPanel>
            <Text color="inkMuted">
              Tell your bank within 3 working days — RBI rules then protect you from losses you
              didn&apos;t cause. For fraud, also report it to the national cyber-fraud helpline.
            </Text>
            <Button
              label={`Call ${CYBER_FRAUD_HELPLINE} · cyber fraud`}
              icon={ShieldAlert}
              variant="danger"
              fullWidth
              onPress={() => call(CYBER_FRAUD_HELPLINE)}
            />
            <Button
              label="Report at cybercrime.gov.in"
              icon={Globe}
              variant="glass"
              fullWidth
              onPress={() => void Linking.openURL(CYBER_FRAUD_PORTAL)}
            />
          </InfoPanel>
        </Step>

        <Step number={4} title="Get a replacement">
          <InfoPanel>
            <Text color="inkMuted">
              Ask the bank to reissue the card. When the new one arrives, update the number and
              expiry here.
            </Text>
            <Button
              label="Edit card details"
              icon={Pencil}
              variant="glass"
              fullWidth
              onPress={() =>
                router.replace({ pathname: '/cards/[id]/edit', params: { id: card.id } })
              }
            />
          </InfoPanel>
        </Step>
      </KeyboardAwareScrollView>
    </Screen>
  );
}

function Step({ number, title, children }: { number: number; title: string; children: ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={styles.step}>
      <View style={styles.stepHead}>
        <View style={[styles.stepNumber, { backgroundColor: colors.primarySoft }]}>
          <Text variant="label" color="primary">
            {number}
          </Text>
        </View>
        <Text variant="headline">{title}</Text>
      </View>
      {children}
    </View>
  );
}

function CallRow({ helpline, onCall }: { helpline: Helpline; onCall: (number: string) => void }) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Call ${helpline.number}, ${helpline.label}`}
      onPress={() => onCall(helpline.number)}
      style={styles.callRow}
    >
      <View style={styles.flex}>
        <Text variant="headline" tabular>
          {helpline.number}
        </Text>
        <Text variant="caption" color="inkMuted">
          {helpline.label}
        </Text>
      </View>
      <View style={[styles.callButton, { backgroundColor: colors.success }]}>
        <Phone size={18} color="#FFFFFF" strokeWidth={2} />
      </View>
    </Pressable>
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
  step: { gap: 10 },
  stepHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  stepNumber: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rows: { gap: 10 },
  callRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 4 },
  callButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  note: { paddingHorizontal: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  flex: { flex: 1 },
  link: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 4 },
  spaceBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
});
