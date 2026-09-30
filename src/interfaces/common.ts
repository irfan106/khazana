/** ISO-8601 timestamp, e.g. "2026-09-30T18:04:05.000Z". */
export type ISODateString = string;

/** Calendar date without time, e.g. "2031-04-30". */
export type ISODate = string;

export type EntityId = string;

/** Money in minor units (paise / cents) to avoid float drift. */
export type MinorUnits = number;

/** ISO 4217 code, e.g. "INR". */
export type CurrencyCode = string;

export interface Timestamps {
  createdAt: ISODateString;
  updatedAt: ISODateString;
}

export type EntityType = 'card' | 'document';
