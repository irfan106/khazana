import { verhoeffCheckDigit } from '@/utils/verhoeff';
import {
  documentFormSchema,
  documentToForm,
  type DocumentFormValues,
  emptyDocumentForm,
  toNewDocumentInput,
} from '@/validation/documentSchema';

const aadhaar = (() => {
  const digits = '23412341234';
  return `${digits}${verhoeffCheckDigit(digits)}`;
})();

const errorsFor = (values: DocumentFormValues) => {
  const result = documentFormSchema.safeParse(values);
  return result.success
    ? {}
    : Object.fromEntries(result.error.issues.map((i) => [i.path.join('.'), i.message]));
};

describe('documentFormSchema', () => {
  it('accepts an Aadhaar and stores digits only, without expiry', () => {
    const values = {
      ...emptyDocumentForm('aadhaar'),
      number: '2341 2341 234' + aadhaar.slice(-1),
      holderName: 'A Kumar',
      expiresOn: '01/01/2040',
      fields: { dob: '05/06/1990', vid: '' },
    };
    expect(errorsFor(values)).toEqual({});
    expect(toNewDocumentInput(values)).toMatchObject({
      type: 'aadhaar',
      title: 'Aadhaar',
      number: aadhaar,
      expiresOn: null,
      fields: { dob: '05/06/1990' },
    });
  });

  it('flags a bad checksum, a missing number and bad extra dates', () => {
    const base = emptyDocumentForm('aadhaar');
    expect(errorsFor({ ...base, number: '234123412340' }).number).toMatch(/doesn't look right/);
    expect(errorsFor(base).number).toMatch(/Enter the aadhaar number/);
    expect(
      errorsFor({ ...base, number: aadhaar, fields: { dob: '31/02/1990' } })['fields.dob'],
    ).toBe('Use DD/MM/YYYY.');
  });

  it('requires passport expiry after the issue date', () => {
    const base = { ...emptyDocumentForm('passport'), number: 'K1234567' };
    expect(errorsFor(base).expiresOn).toBe('Enter the expiry date.');
    expect(
      errorsFor({ ...base, issuedOn: '01/01/2030', expiresOn: '01/01/2020' }).expiresOn,
    ).toMatch(/after the issue date/);
    const ok = { ...base, issuedOn: '01/01/2020', expiresOn: '31/12/2029', issuer: 'Pune' };
    expect(errorsFor(ok)).toEqual({});
    expect(toNewDocumentInput(ok)).toMatchObject({
      issuedOn: '2020-01-01',
      expiresOn: '2029-12-31',
      issuer: 'Pune',
    });
  });

  it('needs an insurer for insurance and a name for custom documents', () => {
    expect(errorsFor({ ...emptyDocumentForm('insurance'), number: 'P-123' }).issuer).toMatch(
      /insurer/,
    );
    const custom = emptyDocumentForm('custom');
    expect(errorsFor(custom).title).toBe('Give this document a name.');
    expect(errorsFor({ ...custom, title: 'Gym membership' })).toEqual({});
  });

  it('keeps policy numbers as typed but normalises ID numbers', () => {
    const insurance = {
      ...emptyDocumentForm('insurance'),
      number: 'HLT/2026/00-12',
      issuer: 'Star Health',
    };
    expect(toNewDocumentInput(insurance).number).toBe('HLT/2026/00-12');
    const pan = { ...emptyDocumentForm('pan'), number: 'abcpe 1234f' };
    expect(toNewDocumentInput({ ...pan, number: 'ABCPE1234F' }).number).toBe('ABCPE1234F');
  });

  it('round-trips a stored record back into the form', () => {
    const form = documentToForm({
      id: 'x',
      type: 'passport',
      title: 'Passport',
      number: 'K1234567',
      holderName: 'A Kumar',
      issuedOn: '2020-01-01',
      expiresOn: '2029-12-31',
      issuer: 'Pune',
      fields: { nationality: 'Indian' },
      isFavorite: false,
      profileId: 'me',
      sortOrder: 1,
      notes: null,
      createdAt: '',
      updatedAt: '',
    });
    expect(form).toMatchObject({
      title: '',
      issuedOn: '01/01/2020',
      expiresOn: '31/12/2029',
      fields: { nationality: 'Indian', dob: '', fileNumber: '' },
    });
  });
});
