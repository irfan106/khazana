import type { CardThemeId } from '@/design-system/tokens/cardThemes';

export interface BankInfo {
  name: string;
  /** Default card theme suggestion — users can always change it. */
  theme: CardThemeId;
  /** Short names people search by, e.g. "sbi". */
  aliases?: string[];
}

/** Common Indian card issuers, for autocomplete. Free text is always allowed. */
export const BANKS: BankInfo[] = [
  { name: 'HDFC Bank', theme: 'midnight' },
  { name: 'ICICI Bank', theme: 'rosegold' },
  { name: 'State Bank of India', theme: 'frost', aliases: ['sbi'] },
  { name: 'Axis Bank', theme: 'rosegold' },
  { name: 'Kotak Mahindra Bank', theme: 'obsidian', aliases: ['kotak'] },
  { name: 'IDFC FIRST Bank', theme: 'sand', aliases: ['idfc'] },
  { name: 'IndusInd Bank', theme: 'graphite' },
  { name: 'Yes Bank', theme: 'frost' },
  { name: 'AU Small Finance Bank', theme: 'aurora', aliases: ['au'] },
  { name: 'RBL Bank', theme: 'midnight' },
  { name: 'Standard Chartered', theme: 'emerald', aliases: ['sc', 'stanchart'] },
  { name: 'HSBC', theme: 'graphite' },
  { name: 'American Express', theme: 'emerald', aliases: ['amex'] },
  { name: 'Bank of Baroda', theme: 'sand', aliases: ['bob', 'bobcard'] },
  { name: 'Punjab National Bank', theme: 'rosegold', aliases: ['pnb'] },
  { name: 'Canara Bank', theme: 'frost' },
  { name: 'Union Bank of India', theme: 'midnight' },
  { name: 'Federal Bank', theme: 'frost' },
  { name: 'IDBI Bank', theme: 'emerald' },
  { name: 'OneCard', theme: 'obsidian' },
  { name: 'Slice', theme: 'aurora' },
  { name: 'Scapia', theme: 'aurora' },
  { name: 'Jupiter', theme: 'aurora' },
  { name: 'Fi Money', theme: 'emerald' },
  // After the longer names they're part of ("State Bank of India"), for scan matching.
  { name: 'Bank of India', theme: 'midnight', aliases: ['boi'] },
  { name: 'Equitas Small Finance Bank', theme: 'sand', aliases: ['equitas'] },
  { name: 'Karur Vysya Bank', theme: 'emerald', aliases: ['kvb'] },
  { name: 'South Indian Bank', theme: 'rosegold', aliases: ['sib'] },
];

export function suggestBanks(query: string, limit = 5): BankInfo[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return [];
  return BANKS.filter((bank) => bank.name.toLowerCase().includes(needle))
    .filter((bank) => bank.name.toLowerCase() !== needle)
    .slice(0, limit);
}

export function themeForBank(name: string): CardThemeId | null {
  const needle = name.trim().toLowerCase();
  return BANKS.find((bank) => bank.name.toLowerCase() === needle)?.theme ?? null;
}
