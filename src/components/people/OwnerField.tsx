import { useEffect, useState } from 'react';
import { type Control, type FieldValues, type Path, useController } from 'react-hook-form';

import { useActiveProfile, useProfileMutations } from '@/hooks/useProfiles';
import { displayName, profileForName } from '@/utils/people';

import { OwnerPicker } from './PeopleParts';
import { PersonSheet } from './PersonSheet';

interface OwnerFieldProps<T extends FieldValues & { profileId: string }> {
  control: Control<T>;
  /** Name printed on the item; a matching person is picked until the owner is chosen by hand. */
  holderName?: string;
  /** New items follow the printed name; edits keep their owner. */
  followName?: boolean;
}

/**
 * "Whose is this?" for any form with a `profileId` value. Shown once there's
 * more than one person; a person can be added on the spot.
 */
export function OwnerField<T extends FieldValues & { profileId: string }>({
  control,
  holderName,
  followName = false,
}: OwnerFieldProps<T>) {
  const { profiles, hasFamily } = useActiveProfile();
  const { create } = useProfileMutations();
  const { field } = useController({ control, name: 'profileId' as Path<T> });
  const [touched, setTouched] = useState(!followName);
  const [adding, setAdding] = useState(false);
  const { onChange, value } = field;

  // Until picked by hand, the owner follows the name on the item.
  useEffect(() => {
    if (touched || !holderName) return;
    const match = profileForName(holderName, profiles);
    if (match && match.id !== value) onChange(match.id);
  }, [touched, holderName, profiles, value, onChange]);

  if (!hasFamily) return null;

  return (
    <>
      <OwnerPicker
        profiles={profiles}
        value={value as string}
        onChange={(id) => {
          setTouched(true);
          onChange(id);
        }}
        onAddPerson={() => setAdding(true)}
      />
      <PersonSheet
        visible={adding}
        onClose={() => setAdding(false)}
        suggestedName={
          holderName && !profileForName(holderName, profiles) ? displayName(holderName) : undefined
        }
        onSave={async (input) => {
          const person = await create.mutateAsync(input);
          setTouched(true);
          onChange(person.id);
          setAdding(false);
        }}
      />
    </>
  );
}
