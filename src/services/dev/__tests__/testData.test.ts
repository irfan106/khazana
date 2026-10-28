import { addStoreDemoData, addTestData } from '../testData';

jest.mock('../../documents', () => ({
  attachDocumentFiles: jest.fn(async (_id: string, sources: unknown[]) => sources),
  removeDocument: jest.fn(),
}));
jest.mock('../../storage/tempFiles', () => ({
  writeTempFile: jest.fn(() => ({ uri: 'file:///cache/seed' })),
}));
jest.mock('../../repositories', () => ({
  repositories: () => ({
    logins: { create: jest.fn() },
    accounts: { create: jest.fn(() => ({ id: `acc${Math.random()}` })) },
    cards: { create: jest.fn((input: { kind: string }) => ({ id: 'card', ...input })) },
    benefits: { create: jest.fn() },
    milestones: { create: jest.fn() },
    documents: { create: jest.fn((input: { title: string }) => ({ id: 'doc', ...input })) },
    profiles: {
      list: jest.fn(() => []),
      create: jest.fn((input: { name: string }) => ({ id: input.name, ...input })),
    },
  }),
}));

describe('addStoreDemoData', () => {
  it('generates a valid screenshot vault', async () => {
    await expect(addStoreDemoData()).resolves.toEqual({
      accounts: 2,
      logins: 5,
      cards: 5,
      documents: 7,
      files: 11,
    });
  });
});

describe('addTestData', () => {
  it('generates 50 valid cards and 50 valid documents', async () => {
    await expect(addTestData({ cards: 50, documents: 50 })).resolves.toEqual({
      accounts: 6,
      logins: 10,
      cards: 50,
      documents: 50,
      files: expect.any(Number),
    });
  }, 60_000);
});
