import { randomId } from '../crypto';

export const nowIso = (): string => new Date().toISOString();

export const newId = (): string => randomId();

export class NotFoundError extends Error {
  constructor(entity: string, id: string) {
    super(`${entity} ${id} not found.`);
    this.name = 'NotFoundError';
  }
}

/** Drops keys whose value is `undefined` so partial updates don't null out columns. */
export function definedOnly<T extends object>(patch: T): Partial<T> {
  return Object.fromEntries(
    Object.entries(patch).filter(([, value]) => value !== undefined),
  ) as Partial<T>;
}
