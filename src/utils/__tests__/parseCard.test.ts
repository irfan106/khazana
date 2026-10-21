import { parseCard } from '../parseCard';

const now = new Date(2026, 9, 20);

describe('parseCard', () => {
  it('reads a typical HDFC Visa front', () => {
    const lines = [
      'HDFC BANK',
      'Regalia',
      '4111 1111 1111 1111',
      'VALID FROM 09/22',
      'VALID THRU 09/32',
      'A KUMAR SHARMA',
      'VISA',
    ];
    expect(parseCard(lines, now)).toEqual({
      number: '4111111111111111',
      network: 'visa',
      expiry: '09/32',
      holderName: 'A KUMAR SHARMA',
      issuer: 'HDFC Bank',
      product: { designId: 'hdfc-regalia-gold', name: 'Regalia' },
    });
  });

  it('fixes OCR look-alikes in the number and dates', () => {
    const lines = ['5500 OOOO OOOO OOO4', 'MONTH/YEAR', 'VALID THRU 1l/3O', 'PRIYA S NAIR'];
    const parsed = parseCard(lines, now);
    expect(parsed.number).toBe('5500000000000004');
    expect(parsed.network).toBe('mastercard');
    expect(parsed.expiry).toBe('11/30');
    expect(parsed.holderName).toBe('PRIYA S NAIR');
  });

  it('handles a number split across two lines and Amex 4-6-5 grouping', () => {
    expect(parseCard(['4111 1111', '1111 1111'], now).number).toBe('4111111111111111');
    expect(parseCard(['SBI 4111 1111 1111 1111'], now).number).toBe('4111111111111111');
    const amex = parseCard(['AMERICAN EXPRESS', '3782 822463 10005', '12/29', 'R MENON'], now);
    expect(amex).toMatchObject({
      number: '378282246310005',
      network: 'amex',
      expiry: '12/29',
      issuer: 'American Express',
    });
  });

  it('ignores Luhn-invalid digit runs like phone numbers', () => {
    const parsed = parseCard(['Customer care 1800 266 4332', '1234 5678 9012 3456'], now);
    expect(parsed.number).toBeNull();
  });

  it('picks the later of two dates and skips impossible ones', () => {
    expect(parseCard(['FROM 01/24 THRU 01/31'], now).expiry).toBe('01/31');
    expect(parseCard(['13/29 00/30'], now).expiry).toBeNull();
    expect(parseCard(['12/2031'], now).expiry).toBe('12/31');
    // Far-past "member since" years are not expiries.
    expect(parseCard(['MEMBER SINCE 05/09'], now).expiry).toBeNull();
  });

  it('does not mistake card words for the name', () => {
    const parsed = parseCard(
      ['ICICI BANK', 'PLATINUM CREDIT CARD', '4111 1111 1111 1111', 'VALID THRU 04/30'],
      now,
    );
    expect(parsed.holderName).toBeNull();
    expect(parsed.issuer).toBe('ICICI Bank');
    // ICICI has no product called Platinum, so no product look.
    expect(parsed.product).toBeNull();
  });

  it('recognises SBI and returns nothing useful for blank scans', () => {
    expect(parseCard(['SBI card', 'SimplyCLICK'], now).issuer).toBe('State Bank of India');
    expect(parseCard([], now)).toEqual({
      number: null,
      network: null,
      expiry: null,
      holderName: null,
      issuer: null,
      product: null,
    });
  });
});
