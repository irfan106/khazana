import { bundlePresetById, pickPresetDocuments } from '../bundlePresets';

const kyc = bundlePresetById('kyc')!;

describe('pickPresetDocuments', () => {
  it('keeps the set to one person when they have most of it', () => {
    const picked = pickPresetDocuments(kyc, [
      { id: 'a1', type: 'aadhaar', holderName: 'Mohammed Irfan' },
      { id: 'p1', type: 'pan', holderName: 'Priya Nair' },
      { id: 'a2', type: 'aadhaar', holderName: 'Priya  Nair' },
      { id: 'x', type: 'passport', holderName: 'Priya Nair' },
    ]);
    expect(picked).toEqual(['a2', 'p1']);
  });

  it('fills gaps with anyone and skips types not in the vault', () => {
    expect(pickPresetDocuments(kyc, [{ id: 'a1', type: 'aadhaar', holderName: null }])).toEqual([
      'a1',
    ]);
    expect(pickPresetDocuments(kyc, [])).toEqual([]);
  });
});
