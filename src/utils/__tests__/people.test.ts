import type { Profile } from '@/interfaces';

import {
  displayName,
  groupByName,
  initials,
  isUsableName,
  profileForName,
  sameName,
} from '../people';

describe('sameName', () => {
  it('matches the same person written differently', () => {
    expect(sameName('PRIYA S NAIR', 'Priya Nair')).toBe(true);
    expect(sameName('A KUMAR', 'Arun Kumar')).toBe(true);
    expect(sameName('Mr. Mohammed Irfan', 'MOHAMMED IRFAN')).toBe(true);
  });

  it('keeps different people apart', () => {
    expect(sameName('Priya Nair', 'Priya Menon')).toBe(false);
    expect(sameName('A Kumar', 'R Kumar')).toBe(false);
    expect(sameName('A K', 'Arun Kumar')).toBe(false);
    expect(sameName('', 'Priya')).toBe(false);
    // Identical initials are the same printed name, even if vague.
    expect(sameName('J', 'j')).toBe(true);
  });
});

describe('name helpers', () => {
  it('tidies names and makes initials', () => {
    expect(displayName('PRIYA  S NAIR')).toBe('Priya S Nair');
    expect(initials('Priya Nair')).toBe('PN');
    expect(initials('Me')).toBe('M');
    expect(initials('')).toBe('?');
  });

  it('finds the person a printed name belongs to', () => {
    const people = [
      { id: 'me', name: 'Me' },
      { id: 'p', name: 'Priya Nair' },
    ] as Profile[];
    expect(profileForName('PRIYA S NAIR', people)?.id).toBe('p');
    expect(profileForName('Ravi', people)).toBeUndefined();
  });
});

describe('groupByName', () => {
  it('groups items by person, biggest group first, skipping unnamed ones', () => {
    const groups = groupByName([
      { entity: 'card', id: 'c1', title: 'HDFC', holderName: 'PRIYA S NAIR' },
      { entity: 'document', id: 'd1', title: 'PAN', holderName: 'Mohammed Irfan' },
      { entity: 'document', id: 'd2', title: 'Aadhaar', holderName: 'Priya Nair' },
      { entity: 'card', id: 'c2', title: 'SBI', holderName: 'P NAIR' },
      { entity: 'login', id: 'l1', title: 'Netflix', holderName: null },
    ]);
    expect(groups.map((group) => [group.name, group.items.map((item) => item.id)])).toEqual([
      ['Priya S Nair', ['c1', 'd2', 'c2']],
      ['Mohammed Irfan', ['d1']],
    ]);
  });
});

describe('isUsableName', () => {
  it('needs at least one full word', () => {
    expect(isUsableName('Priya Nair')).toBe(true);
    expect(isUsableName('J')).toBe(false);
    expect(isUsableName('A K')).toBe(false);
    expect(isUsableName(null)).toBe(false);
  });
});
