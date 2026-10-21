/**
 * Card-blocking helplines from the banks' published contact details (checked Oct 2026).
 * Numbers change; the lost-card screen always says to prefer the one on the back of the
 * card, and every card can save its own number instead.
 */
export interface Helpline {
  label: string;
  /** As printed, with spaces. */
  number: string;
}

const HELPLINES: Record<string, Helpline[]> = {
  'HDFC Bank': [
    { label: 'All cards · 24×7', number: '1800 1600' },
    { label: 'All cards · 24×7', number: '1800 2600' },
  ],
  'ICICI Bank': [{ label: 'All cards · 24×7', number: '1800 1080' }],
  'State Bank of India': [
    { label: 'Debit / ATM cards', number: '1800 1234' },
    { label: 'Debit / ATM cards', number: '1800 2100' },
    { label: 'SBI credit cards', number: '1860 180 1290' },
  ],
  'Axis Bank': [
    { label: 'Credit cards · toll-free', number: '1800 103 5577' },
    { label: 'Credit cards · toll-free', number: '1800 209 5577' },
    { label: 'All cards', number: '1860 419 5555' },
  ],
  'Kotak Mahindra Bank': [
    { label: 'Lost or stolen card', number: '1800 209 0000' },
    { label: 'Credit cards', number: '1860 266 2666' },
  ],
  'IDFC FIRST Bank': [{ label: 'All cards · 24×7', number: '1800 10 888' }],
  'IndusInd Bank': [{ label: 'Lost card · 24×7', number: '1860 267 7777' }],
  'Yes Bank': [
    { label: 'Credit cards · 24×7', number: '1800 103 1212' },
    { label: 'Customer care', number: '1800 1200' },
  ],
  'AU Small Finance Bank': [{ label: 'Credit cards · 24×7', number: '1800 1200 1500' }],
  'RBL Bank': [
    { label: 'Lost card · toll-free', number: '1800 121 9050' },
    { label: 'Lost card · 24×7', number: '+91 22 6232 7777' },
  ],
  'Standard Chartered': [{ label: 'Lost card or fraud · 24×7', number: '1800 258 6465' }],
  HSBC: [
    { label: 'Lost or stolen card · 24×7', number: '1800 267 3456' },
    { label: 'Lost or stolen card · 24×7', number: '1800 121 2208' },
  ],
  'American Express': [
    { label: 'Lost or stolen card · 24×7', number: '1800 419 3646' },
    { label: 'Card members · 24×7', number: '1800 419 2122' },
  ],
  'Bank of Baroda': [
    { label: 'BOBCARD credit cards', number: '1800 225 100' },
    { label: 'BOBCARD credit cards', number: '1800 103 1006' },
  ],
  'Punjab National Bank': [
    { label: 'Debit cards', number: '1800 180 2222' },
    { label: 'Debit cards', number: '1800 103 2222' },
  ],
  'Canara Bank': [{ label: 'Card hotlisting · 24×7', number: '1800 1030' }],
  'Union Bank of India': [
    { label: 'Card blocking', number: '1800 22 2244' },
    { label: 'Card blocking', number: '1800 208 2244' },
  ],
};

/** National Cyber Crime Helpline (Ministry of Home Affairs), for money already lost. */
export const CYBER_FRAUD_HELPLINE = '1930';
export const CYBER_FRAUD_PORTAL = 'https://cybercrime.gov.in';

export function helplinesFor(bank: string): Helpline[] {
  const needle = bank.trim().toLowerCase();
  const key = Object.keys(HELPLINES).find((name) => name.toLowerCase() === needle);
  return key ? HELPLINES[key]! : [];
}

/** "1800 1600" → "tel:18001600". */
export const telUri = (number: string) => `tel:${number.replace(/[^\d+]/g, '')}`;
