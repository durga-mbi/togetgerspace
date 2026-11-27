const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const USERNAME_REGEX = /^[a-zA-Z0-9_]+$/;

export const validateEmail = (email: string): string | undefined => {
  const trimmed = email.trim();
  if (!trimmed) return 'Email address is required';
  if (!EMAIL_REGEX.test(trimmed)) return 'Enter a valid email address';
  return undefined;
};

export const validatePassword = (
  password: string,
  requireStrength = false,
): string | undefined => {
  if (!password) return 'Password is required';
  if (password.length < 8) return 'Password must be at least 8 characters';
  if (requireStrength) {
    if (!/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/[0-9]/.test(password)) {
      return 'Include uppercase, lowercase, and at least one number';
    }
  }
  return undefined;
};

export const validateName = (name: string): string | undefined => {
  const trimmed = name.trim();
  if (!trimmed) return 'Full name is required';
  if (trimmed.length < 2) return 'Name must be at least 2 characters';
  if (trimmed.length > 60) return 'Name must be 60 characters or fewer';
  return undefined;
};

export const validateUsername = (username: string): string | undefined => {
  const trimmed = username.trim();
  if (!trimmed) return 'Username is required';
  if (trimmed.length < 3) return 'Username must be at least 3 characters';
  if (trimmed.length > 30) return 'Username must be 30 characters or fewer';
  if (!USERNAME_REGEX.test(trimmed)) {
    return 'Use only letters, numbers, and underscores';
  }
  return undefined;
};

export const validateInviteCode = (code: string): string | undefined => {
  const trimmed = code.trim();
  if (!trimmed) return 'Invite code is required';
  if (trimmed.length < 4) return 'Enter a valid invite code';
  return undefined;
};
