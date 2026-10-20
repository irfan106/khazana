import { buildPassword, type PasswordOptions } from '../../utils/passwords';
import { randomBytes } from './random';

/** A fresh random password from the native CSPRNG. */
export function generatePassword(options: PasswordOptions): string {
  return buildPassword(options, randomBytes);
}
