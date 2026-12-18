// Shared by registration, admin-created accounts, Store implementations and
// the demo seed, so every way of making an account applies the same rules.
const USERNAME_PATTERN = /^[a-z0-9._-]{3,32}$/;
export const PASSWORD_MIN_LENGTH = 15;
export const PASSWORD_MAX_LENGTH = 128;

export function normalizeUsername(value: string): string {
  return value.trim().toLowerCase();
}

// Expects a username that already went through normalizeUsername.
export function isValidUsername(value: string): boolean {
  return USERNAME_PATTERN.test(value);
}

// A password someone is setting now (register, admin create or reset), counted
// in code points. Login accepts any stored password and does not use this.
export function isValidNewPassword(value: string): boolean {
  const length = [...value].length;
  return (
    value.isWellFormed() &&
    length >= PASSWORD_MIN_LENGTH &&
    length <= PASSWORD_MAX_LENGTH
  );
}

export function isValidDisplayName(value: string): boolean {
  const length = [...value].length;
  return (
    value.isWellFormed() &&
    !value.includes('\u0000') &&
    length >= 1 &&
    length <= 100 &&
    value === value.trim()
  );
}

export function isValidContactEmail(value: string): boolean {
  return (
    value.length <= 254 &&
    /^[^\s@\p{Cc}]+@[^.\s@\p{Cc}]+(?:\.[^.\s@\p{Cc}]+)+$/u.test(value)
  );
}

export function validateAccount(input: {
  username: string;
  displayName: string;
  passwordHash: string;
}): void {
  if (!isValidUsername(input.username))
    throw new TypeError('Invalid normalized username');
  if (!isValidDisplayName(input.displayName))
    throw new TypeError('Invalid display name');
  if (!input.passwordHash) throw new TypeError('Missing password hash');
}
