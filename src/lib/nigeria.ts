export const NIGERIAN_STATES = [
  'Abia', 'Adamawa', 'Akwa Ibom', 'Anambra', 'Bauchi', 'Bayelsa', 'Benue', 'Borno', 'Cross River', 'Delta',
  'Ebonyi', 'Edo', 'Ekiti', 'Enugu', 'FCT (Abuja)', 'Gombe', 'Imo', 'Jigawa', 'Kaduna', 'Kano', 'Katsina',
  'Kebbi', 'Kogi', 'Kwara', 'Lagos', 'Nasarawa', 'Niger', 'Ogun', 'Ondo', 'Osun', 'Oyo', 'Plateau', 'Rivers',
  'Sokoto', 'Taraba', 'Yobe', 'Zamfara',
];

/** Normalise Nigerian numbers for search/display. */
export function normalizeNgPhone(input: string): string {
  const trim = input.trim();
  if (/^0\d{10}$/.test(trim)) return trim;
  let d = trim.replace(/\D/g, '');
  if (d.startsWith('234') && d.length === 13) d = '0' + d.slice(3);
  else if (d.length === 10 && !d.startsWith('0')) d = '0' + d;
  return d;
}

/** Accept 11-digit Nigerian local numbers or valid E.164 international numbers. */
export function isValidPhone(input: string): boolean {
  const value = input.trim();
  if (value.startsWith('0')) return /^0\d{10}$/.test(value);
  if (!value.startsWith('+')) return false;
  if (!/^\+[1-9]\d{1,14}$/.test(value)) return false;
  return value.length <= 16;
}

export const isValidNgPhone = (input: string) =>
  /^0\d{10}$/.test(normalizeNgPhone(input)) || isValidPhone(input);

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}
