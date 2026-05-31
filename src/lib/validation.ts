export type ValidationErrors<T> = Partial<Record<keyof T, string>>;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isValidEmail(email: string): boolean {
  return EMAIL_RE.test(email.trim());
}

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
  confirmPassword: string;
}

export function validateRegister(
  input: RegisterInput
): ValidationErrors<RegisterInput> {
  const errors: ValidationErrors<RegisterInput> = {};
  if (!input.name.trim()) errors.name = "Введите имя";
  if (!input.email.trim()) errors.email = "Введите email";
  else if (!isValidEmail(input.email)) errors.email = "Похоже, email неверный";
  if (!input.password) errors.password = "Введите пароль";
  else if (input.password.length < 6)
    errors.password = "Минимум 6 символов";
  if (input.confirmPassword !== input.password)
    errors.confirmPassword = "Пароли не совпадают";
  return errors;
}

export interface LoginInput {
  email: string;
  password: string;
}

export function validateLogin(input: LoginInput): ValidationErrors<LoginInput> {
  const errors: ValidationErrors<LoginInput> = {};
  if (!input.email.trim()) errors.email = "Введите email";
  else if (!isValidEmail(input.email)) errors.email = "Похоже, email неверный";
  if (!input.password) errors.password = "Введите пароль";
  return errors;
}

export function hasErrors(errors: Record<string, unknown>): boolean {
  return Object.keys(errors).length > 0;
}

/** Parse a money/number input field, tolerating spaces and empty values. */
export function parseNumber(value: string | number): number {
  if (typeof value === "number") return value;
  const cleaned = value.replace(/\s/g, "").replace(",", ".");
  const n = parseFloat(cleaned);
  return Number.isFinite(n) ? n : 0;
}
