import type { EntityId, ISODateString } from './common';

export interface Tag {
  id: EntityId;
  name: string;
  color: string | null;
  createdAt: ISODateString;
}
