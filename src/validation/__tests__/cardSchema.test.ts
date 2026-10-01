import { cardFormSchema, emptyCardForm, toNewCardInput } from '@/validation/cardSchema';

const valid = {
  ...emptyCardForm('frost'),
  number: '4111 1111 1111 1111',
  network: 'visa' as const,
  expiry: '09/32',
  holderName: 'a kumar',
  cvv: '123',
  issuer: 'HDFC Bank',
  creditLimit: '5,00,000',
  outstanding: '12,345.50',
  dueDay: '5',
};

const errorsFor = (values: typeof valid) => {
  const result = cardFormSchema.safeParse(values);
  return result.success
    ? {}
    : Object.fromEntries(result.error.issues.map((i) => [i.path[0], i.message]));
};

describe('cardFormSchema', () => {
  it('accepts a complete card', () => {
    expect(cardFormSchema.safeParse(valid).success).toBe(true);
  });

  it('rejects a bad checksum, wrong length and missing number', () => {
    expect(errorsFor({ ...valid, number: '4111 1111 1111 1112' }).number).toMatch(
      /doesn't look right/,
    );
    expect(errorsFor({ ...valid, number: '4111 1111' }).number).toMatch(/too short/);
    expect(errorsFor({ ...valid, number: '' }).number).toBe('Enter the card number.');
  });

  it('checks CVV length per network', () => {
    expect(errorsFor({ ...valid, cvv: '12' }).cvv).toBe('CVV is 3 digits.');
    expect(errorsFor({ ...valid, cvv: '' }).cvv).toBeUndefined();
  });

  it('validates expiry, issuer and days', () => {
    const errors = errorsFor({ ...valid, expiry: '13/30', issuer: ' ', dueDay: '32' });
    expect(errors.expiry).toMatch(/MM\/YY/);
    expect(errors.issuer).toMatch(/Which bank/);
    expect(errors.dueDay).toMatch(/between 1 and 31/);
  });
});

describe('toNewCardInput', () => {
  it('normalises values for storage', () => {
    expect(toNewCardInput(valid)).toMatchObject({
      nickname: 'HDFC Bank',
      holderName: 'A KUMAR',
      pan: '4111111111111111',
      cvv: '123',
      expMonth: 9,
      expYear: 2032,
      creditLimit: 5_00_000_00,
      outstanding: 12_345_50,
      statementDay: null,
      dueDay: 5,
      notes: null,
    });
  });

  it('stores no CVV when left empty', () => {
    expect(toNewCardInput({ ...valid, cvv: '' }).cvv).toBeNull();
  });
});
