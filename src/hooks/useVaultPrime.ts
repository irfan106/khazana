import { type QueryKey, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { repositories } from '@/services/repositories';

import { accountKeys } from './useAccounts';
import { benefitKeys, milestoneKeys } from './useBenefits';
import { cardKeys } from './useCards';
import { documentKeys } from './useDocuments';
import { loginKeys } from './useLogins';
import { profileKeys } from './useProfiles';

/**
 * Loads the lists every main screen needs, synchronously, the moment the unlocked
 * app mounts — before its first screen renders. Screens then draw with their data
 * instead of an empty vault that fills in a moment later. (They're local SQLite
 * reads, a few milliseconds each.) Call it first in the unlocked app's layout.
 */
export function useVaultPrime(): void {
  const queryClient = useQueryClient();
  useState(() => {
    const repos = repositories();
    const prime = (key: QueryKey, load: () => unknown) => {
      if (queryClient.getQueryData(key) === undefined) queryClient.setQueryData(key, load());
    };
    prime(cardKeys.all, () => repos.cards.list());
    prime(documentKeys.all, () => repos.documents.list());
    prime(documentKeys.covers, () => repos.documents.files.covers());
    prime(accountKeys.all, () => repos.accounts.list());
    prime(loginKeys.all, () => repos.logins.list());
    prime(loginKeys.health, () => repos.logins.health());
    prime(profileKeys.all, () => repos.profiles.list());
    prime(benefitKeys.all, () => repos.benefits.list());
    prime(milestoneKeys.all, () => repos.milestones.list());
    return true;
  });
}
