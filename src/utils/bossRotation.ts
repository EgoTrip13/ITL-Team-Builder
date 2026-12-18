import type { ExtendedElement } from '../types/game';

/**
 * Official Invokers: Titan Legacy Sedula daily rotation (resets at 00:00 UTC):
 * Sun: Neutral, Mon: Water, Tue: Fire, Wed: Light, Thu: Earth, Fri: Wind, Sat: Dark
 */
export const SEDULA_UTC_ROTATION: readonly ExtendedElement[] = [
  'Neutral', // 0 = Sunday
  'Water',   // 1 = Monday
  'Fire',    // 2 = Tuesday
  'Light',   // 3 = Wednesday
  'Earth',   // 4 = Thursday
  'Wind',    // 5 = Friday
  'Dark',    // 6 = Saturday
] as const;

const WEEKDAY_NAMES = [
  'Sun',
  'Mon',
  'Tue',
  'Wed',
  'Thu',
  'Fri',
  'Sat',
] as const;

export function getTodaysBossElement(
  encounterId: string,
  now: Date = new Date()
): ExtendedElement {
  if (encounterId === 'clan_sedula') {
    return SEDULA_UTC_ROTATION[now.getUTCDay()];
  }
  if (encounterId === 'omnissi_astral') {
    return 'Astral';
  }
  return 'Neutral';
}

export function getUtcDayShortLabel(now: Date = new Date()): string {
  return `${WEEKDAY_NAMES[now.getUTCDay()]} UTC`;
}

export function getSelectableRotationElements(
  encounterId: string
): ExtendedElement[] {
  if (encounterId === 'clan_sedula') {
    return ['Fire', 'Water', 'Earth', 'Wind', 'Light', 'Dark', 'Neutral'];
  }
  if (encounterId === 'omnissi_astral') {
    return ['Astral', 'Fire', 'Water', 'Earth', 'Wind', 'Light', 'Dark'];
  }
  return ['Fire', 'Water', 'Earth', 'Wind', 'Light', 'Dark'];
}
