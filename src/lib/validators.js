export const isEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim());

export function passwordProblem(value) {
  if (value.length < 8) return 'Use at least 8 characters.';
  return '';
}
