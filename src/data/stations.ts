import type { RadioStation } from '../types/media';

const FLAC_WARNING =
  'FLAC yüksek mobil veri tüketir. Araç paketi / Wi-Fi uygunsa kullanın.';

export const RADIO_STATIONS: RadioStation[] = [
  {
    id: 'radiotedu-main',
    name: 'RadioTEDU',
    shortName: 'Ana Kanal',
    description: 'Kampüsün canlı sesi ve güncel seçkiler',
    color: '#E31E26',
    secondaryColor: '#FF6B4A',
    artwork: '/assets/stations/radiotedu.png',
    streams: {
      normal: 'https://stream.radiotedu.com/radio',
      low: 'https://stream.radiotedu.com/radio-low',
    },
    codecLabels: {
      low: 'HE-AAC v2',
      normal: 'AAC-LC',
    },
    supportsLyrics: true,
  },
  {
    id: 'radiotedu-classic',
    name: 'RadioTEDU Classical',
    shortName: 'Classical',
    description: 'Klasik müzik ve senfonik seçkiler',
    color: '#E5A000',
    secondaryColor: '#FF6F61',
    artwork: '/assets/stations/classic.png',
    streams: {
      normal: 'https://stream.radiotedu.com/classic',
      low: 'https://stream.radiotedu.com/classic-low',
      flac: 'https://stream.radiotedu.com/classic-flac',
    },
    codecLabels: {
      low: 'HE-AAC v2',
      normal: 'AAC-LC',
      flac: 'FLAC Hi-Fi',
    },
    dataWarning: FLAC_WARNING,
    supportsLyrics: false,
  },
  {
    id: 'radiotedu-jazz',
    name: 'RadioTEDU Jazz',
    shortName: 'Jazz',
    description: 'Gece sürüşü için sıcak caz tınıları',
    color: '#9C27B0',
    secondaryColor: '#E31E26',
    artwork: '/assets/stations/jazz.png',
    streams: {
      normal: 'https://stream.radiotedu.com/cazz',
      low: 'https://stream.radiotedu.com/cazz-low',
      flac: 'https://stream.radiotedu.com/cazz-flac',
    },
    codecLabels: {
      low: 'HE-AAC v2',
      normal: 'AAC-LC',
      flac: 'FLAC Hi-Fi',
    },
    dataWarning: FLAC_WARNING,
    supportsLyrics: true,
  },
  {
    id: 'radiotedu-lofi',
    name: 'RadioTEDU Lo-Fi',
    shortName: 'Lo-Fi',
    description: 'Sakin odak ve yumuşak beatler',
    color: '#00BCD4',
    secondaryColor: '#5B6CFA',
    artwork: '/assets/stations/lofi.png',
    streams: {
      normal: 'https://stream.radiotedu.com/lofi',
      low: 'https://stream.radiotedu.com/lofi-low',
    },
    codecLabels: {
      low: 'HE-AAC v2',
      normal: 'AAC-LC',
    },
    supportsLyrics: false,
    stationOnlyMetadata: true,
  },
  {
    id: 'radiotedu-energize',
    name: 'RadioTEDU Energize',
    shortName: 'Energize',
    description: 'Yüksek tempo, dinamik sürüş modu',
    color: '#F36F21',
    secondaryColor: '#E31E26',
    artwork: '/assets/stations/energize.png',
    streams: {
      normal: 'https://stream.radiotedu.com/energize',
      low: 'https://stream.radiotedu.com/energize-low',
    },
    codecLabels: {
      low: 'HE-AAC v2',
      normal: 'AAC-LC',
    },
    supportsLyrics: true,
  },
  {
    id: 'radiotedu-rock',
    name: 'RadioTEDU Rock',
    shortName: 'Rock',
    description: 'Klasik ve alternatif rock arşivi',
    color: '#FF5722',
    secondaryColor: '#B80D16',
    artwork: '/assets/stations/rock.png',
    streams: {
      normal: 'https://stream.radiotedu.com/rock',
      low: 'https://stream.radiotedu.com/rock-low',
    },
    codecLabels: {
      low: 'HE-AAC v2',
      normal: 'AAC-LC',
    },
    supportsLyrics: true,
  },
  {
    id: 'radiotedu-maincharacter',
    name: 'RadioTEDU Main Character',
    shortName: 'Main Character',
    description: 'Pop marşları ve nostaljik favoriler',
    color: '#F24F62',
    secondaryColor: '#8B5CF6',
    artwork: '/assets/stations/maincharacter.png',
    streams: {
      normal: 'https://stream.radiotedu.com/maincharacter',
    },
    codecLabels: {
      normal: 'AAC-LC',
    },
    supportsLyrics: true,
  },
];

export function resolveStationStreamUrl(
  station: RadioStation,
  quality: 'low' | 'normal' | 'flac',
): { url: string; effectiveQuality: 'low' | 'normal' | 'flac' } {
  if (quality === 'flac' && station.streams.flac) {
    return { url: station.streams.flac, effectiveQuality: 'flac' };
  }
  if (quality === 'low' && station.streams.low) {
    return { url: station.streams.low, effectiveQuality: 'low' };
  }
  return { url: station.streams.normal, effectiveQuality: 'normal' };
}
