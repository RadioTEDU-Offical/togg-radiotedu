import type { DriverProfile, MoodPreset, MoodPresetId } from '../types/media';

export const DRIVER_PROFILES: DriverProfile[] = [
  { id: 'orcun', name: 'Orçun', initial: 'O', avatarColor: '#E31E26' },
  { id: 'misafir', name: 'Misafir', initial: 'M', avatarColor: '#2D6CDF' },
  { id: 'profil-3', name: 'Sürücü 3', initial: 'S3', avatarColor: '#208043' },
  { id: 'profil-4', name: 'Sürücü 4', initial: 'S4', avatarColor: '#9C27B0' },
];

export const MOOD_PRESETS: MoodPreset[] = [
  { id: 'night-drive', label: 'Gece Sürüşü', stationId: 'radiotedu-jazz', hint: 'Jazz' },
  { id: 'long-road', label: 'Uzun Yol', stationId: 'radiotedu-rock', hint: 'Rock' },
  { id: 'focus', label: 'Odak', stationId: 'radiotedu-lofi', hint: 'Lo-Fi' },
  { id: 'energy', label: 'Enerji', stationId: 'radiotedu-energize', hint: 'Energize' },
];

export function getSuggestedMoodByHour(hour = new Date().getHours()): MoodPresetId {
  if (hour >= 20 || hour < 6) return 'night-drive';
  if (hour >= 6 && hour < 12) return 'energy';
  if (hour >= 12 && hour < 17) return 'focus';
  return 'long-road';
}
