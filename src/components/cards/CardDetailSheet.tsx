import {
  ChevronRight,
  Copy,
  Eye,
  EyeOff,
  Landmark,
  Pencil,
  Share2,
  ShieldAlert,
  Snowflake,
  Trash2,
} from 'lucide-react-native';
import { type ReactNode, useEffect, useState } from 'react';
import { Pressable, Share, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';

import {
  Button,
  Chip,
  Divider,
  fadeIn,
  ProgressBar,
  Sheet,
  Switch,
  Text,
  useTheme,
  useToast,
} from '@/design-system';
import { useAccount } from '@/hooks/useAccounts';
import { useBenefits, useMilestones } from '@/hooks/useBenefits';
import { useCardMutations, useCardPin, useCardSecret } from '@/hooks/useCards';
import { useSecureCopy } from '@/hooks/useSecureCopy';
import type { CardSecret, CardSummary } from '@/interfaces';
import { formatCardNumber, maskCardNumber, NETWORK_LABELS } from '@/utils/cardNetwork';
import { formatExpiry } from '@/utils/expiry';
import { formatMoney } from '@/utils/money';

import { BenefitsList, MilestonesList } from './CardExtras';
import { CardFace } from './CardFace';
import { themeOf, toFaceData } from './CardStack';

interface CardDetailSheetProps {
  card: CardSummary | null;
  visible: boolean;
  onClose: () => void;
  onEdit: (card: CardSummary) => void;
  onOpenAccount: (accountId: string) => void;
  /** Add (no id) or edit a perk. */
  onBenefit: (cardId: string, benefitId?: string) => void;
  /** Add (no id) or edit a spend target. */
  onMilestone: (cardId: string, milestoneId?: string) => void;
  onLost: (cardId: string) => void;
}

const REVEAL_SECONDS = 20;

const KIND_LABELS = {
  credit: 'Credit card',
  debit: 'Debit card',
  prepaid: 'Prepaid card',
  forex: 'Forex card',
} as const;

type ShareField = 'number' | 'name' | 'expiry' | 'cvv';

/**
 * Card details (reference screen 3): balance, limit, info with reveal/copy, share, manage.
 * Parent remounts this per opening (via `key`) so revealed values never carry over.
 */
export function CardDetailSheet({
  card,
  visible,
  onClose,
  onEdit,
  onOpenAccount,
  onBenefit,
  onMilestone,
  onLost,
}: CardDetailSheetProps) {
  const { colors, haptics } = useTheme();
  const toast = useToast();
  const getSecret = useCardSecret();
  const getPin = useCardPin();
  const account = useAccount(card?.accountId ?? undefined);
  const { data: allBenefits = [] } = useBenefits();
  const { data: allMilestones = [] } = useMilestones();
  const secureCopy = useSecureCopy();
  const { update, remove } = useCardMutations();

  const [secret, setSecret] = useState<CardSecret | null>(null);
  const [pin, setPin] = useState<string | null>(null);
  const [sharing, setSharing] = useState(false);
  const [shareFields, setShareFields] = useState<ShareField[]>(['number', 'name', 'expiry']);
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Auto-hide a reveal.
  useEffect(() => {
    if (!secret) return;
    const timer = setTimeout(() => setSecret(null), REVEAL_SECONDS * 1000);
    return () => clearTimeout(timer);
  }, [secret]);

  useEffect(() => {
    if (!pin) return;
    const timer = setTimeout(() => setPin(null), REVEAL_SECONDS * 1000);
    return () => clearTimeout(timer);
  }, [pin]);

  if (!card) return null;

  const expiry = formatExpiry({ month: card.expMonth, year: card.expYear });
  const hasLimit = card.creditLimit != null && card.creditLimit > 0;
  const used = card.outstanding ?? 0;
  const available = hasLimit ? Math.max(card.creditLimit! - used, 0) : null;

  const withSecret = async (reason: string): Promise<CardSecret | null> => {
    if (secret) return secret;
    const value = await getSecret(card.id, reason);
    if (!value) toast.show({ message: 'Not verified.', tone: 'error' });
    return value;
  };

  const toggleReveal = async () => {
    if (secret) {
      setSecret(null);
      return;
    }
    const value = await withSecret('Reveal card number');
    if (value) {
      haptics.impact('light');
      setSecret(value);
    }
  };

  const pinLabel = card.kind === 'debit' ? 'ATM PIN' : 'Card PIN';

  // The PIN asks for biometrics every time, even right after showing the number.
  const togglePin = async () => {
    if (pin) {
      setPin(null);
      return;
    }
    const value = await getPin(card.id, `Show ${pinLabel}`);
    if (value == null) return toast.show({ message: 'Not verified.', tone: 'error' });
    haptics.impact('light');
    setPin(value);
  };

  const copyPin = async () => {
    const value = pin ?? (await getPin(card.id, `Copy ${pinLabel}`));
    if (value == null) return toast.show({ message: 'Not verified.', tone: 'error' });
    if (value) await secureCopy(value, pinLabel);
  };

  const copy = async (field: 'number' | 'cvv') => {
    const value = await withSecret(field === 'number' ? 'Copy card number' : 'Copy CVV');
    if (!value) return;
    if (field === 'cvv' && !value.cvv) return;
    await secureCopy(
      field === 'number' ? value.pan : value.cvv!,
      field === 'number' ? 'Card number' : 'CVV',
    );
  };

  const share = async () => {
    const value = await withSecret('Share card details');
    if (!value) return;
    const lines = [`${card.nickname || card.issuer} · ${NETWORK_LABELS[card.network]}`];
    if (shareFields.includes('name') && card.holderName) lines.push(`Name: ${card.holderName}`);
    if (shareFields.includes('number'))
      lines.push(`Card number: ${formatCardNumber(value.pan, card.network)}`);
    if (shareFields.includes('expiry')) lines.push(`Expiry: ${expiry}`);
    if (shareFields.includes('cvv') && value.cvv) lines.push(`CVV: ${value.cvv}`);
    await Share.share({ message: lines.join('\n') });
    setSharing(false);
  };

  const toggleShareField = (field: ShareField) =>
    setShareFields((current) =>
      current.includes(field) ? current.filter((f) => f !== field) : [...current, field],
    );

  const toggleFreeze = (frozen: boolean) => {
    update.mutate({ id: card.id, patch: { isFrozen: frozen } });
    toast.show({
      message: frozen ? 'Marked as frozen' : 'Unfrozen',
      tone: 'info',
      icon: Snowflake,
    });
  };

  const handleDelete = () => {
    if (!confirmDelete) {
      haptics.notify('warning');
      setConfirmDelete(true);
      return;
    }
    remove.mutate(card.id, {
      onSuccess: () => {
        toast.show({ message: 'Card deleted', tone: 'success' });
        onClose();
      },
    });
  };

  return (
    <Sheet visible={visible} onClose={onClose} scrollable deferContentHeight={420}>
      <View style={styles.body}>
        {/* Balance */}
        <Panel>
          <View style={styles.balanceRow}>
            <View style={styles.flex}>
              <Text variant="label" color="inkMuted">
                {hasLimit
                  ? 'Available balance'
                  : card.kind === 'credit'
                    ? 'Outstanding'
                    : KIND_LABELS[card.kind]}
              </Text>
              <Text variant="figure" tabular numberOfLines={1} adjustsFontSizeToFit>
                {hasLimit
                  ? formatMoney(available!)
                  : card.kind === 'credit'
                    ? formatMoney(used)
                    : (account?.nickname ?? card.issuer)}
              </Text>
            </View>
            <CardFace data={toFaceData(card)} theme={themeOf(card)} width={104} />
          </View>
        </Panel>

        {/* Limit */}
        {hasLimit && (
          <Panel>
            <View style={styles.spaceBetween}>
              <Text variant="label" color="inkMuted">
                Credit used
              </Text>
              <Text variant="label" tabular>
                {formatMoney(used)} / {formatMoney(card.creditLimit!)}
              </Text>
            </View>
            <ProgressBar
              value={used / card.creditLimit!}
              tone={used / card.creditLimit! > 0.7 ? 'danger' : 'primary'}
              accessibilityLabel="Credit used"
            />
          </Panel>
        )}

        {/* Card information */}
        <Text variant="label" style={styles.sectionTitle}>
          Card information
        </Text>
        <Panel>
          <InfoRow label="Card number">
            <Text tabular style={styles.value} numberOfLines={1}>
              {secret
                ? formatCardNumber(secret.pan, card.network)
                : maskCardNumber(card.last4, card.network)}
            </Text>
            <IconAction
              label={secret ? 'Hide card number' : 'Show card number'}
              icon={secret ? EyeOff : Eye}
              onPress={toggleReveal}
            />
            <IconAction label="Copy card number" icon={Copy} onPress={() => copy('number')} />
          </InfoRow>
          <Divider />
          <View style={styles.row}>
            <View style={styles.flex}>
              <InfoRow label="CVV">
                <Text tabular style={styles.value}>
                  {card.hasCvv ? (secret?.cvv ?? '•••') : '—'}
                </Text>
                {card.hasCvv && (
                  <IconAction label="Copy CVV" icon={Copy} onPress={() => copy('cvv')} />
                )}
              </InfoRow>
            </View>
            <View style={[styles.verticalRule, { backgroundColor: colors.hairline }]} />
            <View style={styles.flex}>
              <InfoRow label="Expiry">
                <Text tabular style={styles.value}>
                  {expiry}
                </Text>
              </InfoRow>
            </View>
          </View>
          {card.holderName ? (
            <>
              <Divider />
              <InfoRow label="Name on card">
                <Text style={styles.value} numberOfLines={1}>
                  {card.holderName}
                </Text>
              </InfoRow>
            </>
          ) : null}
          {card.hasPin && (
            <>
              <Divider />
              <InfoRow label={pinLabel}>
                <Text tabular style={styles.value}>
                  {pin ?? '••••'}
                </Text>
                <IconAction
                  label={pin ? `Hide ${pinLabel}` : `Show ${pinLabel}`}
                  icon={pin ? EyeOff : Eye}
                  onPress={togglePin}
                />
                <IconAction label={`Copy ${pinLabel}`} icon={Copy} onPress={copyPin} />
              </InfoRow>
            </>
          )}
          {(card.statementDay || card.dueDay) && (
            <>
              <Divider />
              <View style={styles.row}>
                <View style={styles.flex}>
                  <InfoRow label="Statement day">
                    <Text style={styles.value}>{card.statementDay ?? '—'}</Text>
                  </InfoRow>
                </View>
                <View style={[styles.verticalRule, { backgroundColor: colors.hairline }]} />
                <View style={styles.flex}>
                  <InfoRow label="Due day">
                    <Text style={styles.value}>{card.dueDay ?? '—'}</Text>
                  </InfoRow>
                </View>
              </View>
            </>
          )}
        </Panel>

        {account && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Linked account, ${account.nickname}`}
            onPress={() => onOpenAccount(account.id)}
          >
            <Panel>
              <View style={styles.spaceBetween}>
                <View style={styles.inline}>
                  <Landmark size={18} color={colors.primary} strokeWidth={1.7} />
                  <View>
                    <Text>{account.nickname}</Text>
                    <Text variant="caption" color="inkMuted" tabular>
                      Linked account · •••• {account.last4}
                    </Text>
                  </View>
                </View>
                <ChevronRight size={18} color={colors.inkSubtle} strokeWidth={1.7} />
              </View>
            </Panel>
          </Pressable>
        )}

        <Text variant="label" style={styles.sectionTitle}>
          Benefits
        </Text>
        <Panel>
          <BenefitsList
            benefits={allBenefits.filter((benefit) => benefit.cardId === card.id)}
            onAdd={() => onBenefit(card.id)}
            onOpen={(benefit) => onBenefit(card.id, benefit.id)}
          />
        </Panel>

        {card.kind === 'credit' && (
          <>
            <Text variant="label" style={styles.sectionTitle}>
              Spend targets
            </Text>
            <Panel>
              <MilestonesList
                milestones={allMilestones.filter((milestone) => milestone.cardId === card.id)}
                renewalMonth={card.renewalMonth}
                onAdd={() => onMilestone(card.id)}
                onOpen={(milestone) => onMilestone(card.id, milestone.id)}
              />
            </Panel>
          </>
        )}

        <Panel>
          <View style={styles.spaceBetween}>
            <View style={styles.inline}>
              <Snowflake size={18} color={colors.primary} strokeWidth={1.7} />
              <Text>Freeze card</Text>
            </View>
            <Switch
              value={card.isFrozen}
              onValueChange={toggleFreeze}
              accessibilityLabel="Freeze card"
            />
          </View>
          <Text variant="caption" color="inkMuted">
            A visual label only — freeze the card in your bank&apos;s app too.
          </Text>
        </Panel>

        <Button
          label="Lost or stolen?"
          icon={ShieldAlert}
          variant="glass"
          fullWidth
          onPress={() => onLost(card.id)}
        />

        {/* Share */}
        {sharing ? (
          <Animated.View entering={fadeIn()}>
            <Panel>
              <Text variant="label">Share which details?</Text>
              <View style={styles.chips}>
                <Chip
                  label="Number"
                  selected={shareFields.includes('number')}
                  onPress={() => toggleShareField('number')}
                />
                <Chip
                  label="Name"
                  selected={shareFields.includes('name')}
                  onPress={() => toggleShareField('name')}
                />
                <Chip
                  label="Expiry"
                  selected={shareFields.includes('expiry')}
                  onPress={() => toggleShareField('expiry')}
                />
                {card.hasCvv && (
                  <Chip
                    label="CVV"
                    selected={shareFields.includes('cvv')}
                    onPress={() => toggleShareField('cvv')}
                  />
                )}
              </View>
              {shareFields.includes('cvv') && (
                <Text variant="caption" color="danger">
                  Anyone with the CVV can make online payments. Share it only with people you trust.
                </Text>
              )}
              <Button
                label="Share"
                icon={Share2}
                fullWidth
                onPress={share}
                disabled={shareFields.length === 0}
              />
            </Panel>
          </Animated.View>
        ) : (
          <Button
            label="Share card details"
            icon={Share2}
            variant="glass"
            fullWidth
            onPress={() => setSharing(true)}
          />
        )}

        <View style={styles.row}>
          <Button
            label="Edit"
            icon={Pencil}
            variant="glass"
            style={styles.flex}
            onPress={() => onEdit(card)}
          />
          <Button
            label={confirmDelete ? 'Tap to confirm' : 'Delete'}
            icon={Trash2}
            variant={confirmDelete ? 'danger' : 'glass'}
            style={styles.flex}
            onPress={handleDelete}
          />
        </View>
      </View>
    </Sheet>
  );
}

function Panel({ children }: { children: ReactNode }) {
  const { colors, radius } = useTheme();
  return (
    <View
      style={[styles.panel, { backgroundColor: colors.surfaceSunken, borderRadius: radius.lg }]}
    >
      {children}
    </View>
  );
}

function InfoRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={styles.infoRow}>
      <Text variant="caption" color="inkMuted">
        {label}
      </Text>
      <View style={styles.infoValue}>{children}</View>
    </View>
  );
}

function IconAction({
  label,
  icon: Icon,
  onPress,
}: {
  label: string;
  icon: typeof Copy;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} hitSlop={10} onPress={onPress}>
      <Icon size={19} color={colors.inkMuted} strokeWidth={1.7} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  body: { gap: 12 },
  panel: { padding: 16, gap: 10 },
  balanceRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  flex: { flex: 1 },
  spaceBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sectionTitle: { marginTop: 4, paddingHorizontal: 4 },
  infoRow: { gap: 4, paddingVertical: 2 },
  infoValue: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  value: { flex: 1 },
  row: { flexDirection: 'row', gap: 12, alignItems: 'stretch' },
  verticalRule: { width: StyleSheet.hairlineWidth },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
