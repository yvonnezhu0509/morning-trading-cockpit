export const AUTH_PASSWORD_MIN_LENGTH = 8;

export type AuthFieldError =
  | "email-required"
  | "email-invalid"
  | "password-required"
  | "password-too-short"
  | "confirm-password-required"
  | "password-mismatch";

export type SignInFieldErrors = Partial<
  Record<"email" | "password", AuthFieldError>
>;

export type SignUpFieldErrors = Partial<
  Record<"email" | "password" | "confirmPassword", AuthFieldError>
>;

const BASIC_EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validateEmail(email: string): AuthFieldError | undefined {
  const normalizedEmail = email.trim();
  if (!normalizedEmail) return "email-required";
  if (!BASIC_EMAIL_PATTERN.test(normalizedEmail)) return "email-invalid";
  return undefined;
}

function validatePassword(password: string): AuthFieldError | undefined {
  if (!password) return "password-required";
  if (password.length < AUTH_PASSWORD_MIN_LENGTH) return "password-too-short";
  return undefined;
}

export function validateSignInFields(email: string, password: string): SignInFieldErrors {
  const errors: SignInFieldErrors = {};
  const emailError = validateEmail(email);
  const passwordError = validatePassword(password);
  if (emailError) errors.email = emailError;
  if (passwordError) errors.password = passwordError;
  return errors;
}

export function validateSignUpFields(
  email: string,
  password: string,
  confirmPassword: string,
): SignUpFieldErrors {
  const errors: SignUpFieldErrors = validateSignInFields(email, password);
  if (!confirmPassword) errors.confirmPassword = "confirm-password-required";
  else if (password !== confirmPassword) errors.confirmPassword = "password-mismatch";
  return errors;
}
