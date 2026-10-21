import { cardThemes } from '@/design-system/tokens/cardThemes';

import { CARD_CATALOG } from '../cardCatalog';
import {
  ALL_CARDS,
  bankDesignFor,
  CARD_DESIGN_COUNT,
  cardDesignById,
  designForCatalogCard,
  detectCardDesign,
  findCatalogCard,
  suggestedLookId,
} from '../cardDesigns';

describe('card catalog', () => {
  it('has unique ids and bank names for every card', () => {
    const ids = ALL_CARDS.map((card) => card.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(CARD_CATALOG.length).toBeGreaterThan(250);
    for (const card of ALL_CARDS) {
      expect(card.name.trim()).not.toBe('');
      expect(card.bank.trim()).not.toBe('');
    }
  });

  it('gives designed looks to real cards and keeps ids clear of the plain looks', () => {
    expect(CARD_DESIGN_COUNT.products).toBeGreaterThanOrEqual(55);
    expect(CARD_DESIGN_COUNT.products + CARD_DESIGN_COUNT.debit).toBeGreaterThanOrEqual(70);
    const known = new Set(ALL_CARDS.map((card) => card.id));
    for (const card of ALL_CARDS) {
      const look = designForCatalogCard(card.id);
      if (look) expect(known.has(card.id)).toBe(true);
    }
    for (const id of Object.keys(cardThemes)) expect(cardDesignById(id)).toBeUndefined();
  });
});

describe('findCatalogCard', () => {
  it('prefers the longest name and matches whole words only', () => {
    expect(findCatalogCard('HDFC Bank', 'My Regalia Gold card')?.id).toBe('hdfc-regalia-gold');
    expect(findCatalogCard('HDFC Bank', 'Regalia')?.id).toBe('hdfc-regalia');
    expect(findCatalogCard('Axis Bank', 'Neoprene')).toBeNull();
  });

  it('understands common short names', () => {
    expect(findCatalogCard('HDFC Bank', 'DCB')?.id).toBe('hdfc-diners-black');
    expect(findCatalogCard('ICICI Bank', 'mmt')?.id).toBe('icici-mmt');
  });
});

describe('detectCardDesign', () => {
  it('uses the product look when the card is recognised', () => {
    expect(detectCardDesign({ issuer: 'Axis Bank', nickname: 'Flipkart' })?.id).toBe(
      'axis-flipkart',
    );
    // Variants share their product's look.
    expect(detectCardDesign({ issuer: 'HDFC Bank', nickname: 'Regalia' })?.id).toBe(
      'hdfc-regalia-gold',
    );
    expect(detectCardDesign({ issuer: 'SBI Card', text: '' })).toBeNull();
  });

  it('reads the printed card name from scanned text', () => {
    expect(
      detectCardDesign({ issuer: 'ICICI Bank', text: 'ICICI Bank Sapphiro VISA 4111 1111' })?.id,
    ).toBe('icici-sapphiro');
  });

  it('gives debit cards their bank debit look', () => {
    expect(detectCardDesign({ issuer: 'Axis Bank', nickname: 'Flipkart', kind: 'debit' })?.id).toBe(
      'debit-axis',
    );
  });

  it('falls back to bank colours, then nothing', () => {
    expect(detectCardDesign({ issuer: 'Canara Bank', nickname: 'Rupay Select' })?.id).toBe(
      'bank-canara',
    );
    expect(bankDesignFor('hdfc bank')?.id).toBe('bank-hdfc');
    expect(suggestedLookId({ issuer: 'Some Co-op Bank' })).toBeNull();
  });
});
