/** Throws when `condition` is falsy. Narrows the type for the rest of the scope. */
export function invariant(condition: unknown, message: string): asserts condition {
  if (!condition) {
    throw new Error(`Invariant failed: ${message}`);
  }
}
