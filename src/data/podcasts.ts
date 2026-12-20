import type { PodcastEpisode, PodcastFeedDef } from '../types/media';

export const PODCAST_FEEDS: PodcastFeedDef[] = [
  {
    id: 'keske-biri-bana-soyleseydi',
    title: 'Keşke Biri Bana Söyleseydi!',
    subtitle: 'Kampüs, kariyer ve hayat üzerine samimi sohbetler',
    rssUrl: 'https://anchor.fm/s/1115478bc/podcast/rss',
    color: '#E31E26',
    fallbackArtwork: '/assets/stations/radiotedu.png',
  },
  {
    id: 'hemen-bisey-soyle',
    title: "hemen bi'şey söyle",
    subtitle: 'Hızlı sorular, beklenmedik yanıtlar ve eğlence',
    rssUrl: 'https://anchor.fm/s/fb73f70c/podcast/rss',
    color: '#F36F21',
    fallbackArtwork: '/assets/stations/energize.png',
  },
  {
    id: 'zit-kutuplar',
    title: 'Zıt Kutuplar',
    subtitle: 'Farklı bakış açılarının buluştuğu tartışma serisi',
    rssUrl: 'https://anchor.fm/s/101050774/podcast/rss',
    color: '#9C27B0',
    fallbackArtwork: '/assets/stations/jazz.png',
  },
];

export const FALLBACK_EPISODES: PodcastEpisode[] = [
  {
    id: 'fallback-kbbs-1',
    feedId: 'keske-biri-bana-soyleseydi',
    feedTitle: 'Keşke Biri Bana Söyleseydi!',
    title: 'Üniversitenin İlk Yılında Keşke Bilseydim Dediklerimiz',
    description:
      'Çevrimdışı yedek bölüm: Ders seçiminden kampüs kulüplerine, Ankara’da öğrenci yaşamına kadar pratik deneyimler.',
    audioUrl: 'https://stream.radiotedu.com/radio-low',
    durationSec: 1620,
    pubDate: '2026-11-10T12:00:00Z',
    artwork: '/assets/stations/radiotedu.png',
    isFallback: true,
  },
  {
    id: 'fallback-kbbs-2',
    feedId: 'keske-biri-bana-soyleseydi',
    feedTitle: 'Keşke Biri Bana Söyleseydi!',
    title: 'İlk Staj Görüşmesi ve Portföy Hazırlama Rehberi',
    description:
      'Çevrimdışı yedek bölüm: Mezunlar ve kıdemli öğrencilerle gerçek mülakat deneyimleri.',
    audioUrl: 'https://stream.radiotedu.com/lofi-low',
    durationSec: 1940,
    pubDate: '2026-10-28T10:00:00Z',
    artwork: '/assets/stations/radiotedu.png',
    isFallback: true,
  },
  {
    id: 'fallback-hbs-1',
    feedId: 'hemen-bisey-soyle',
    feedTitle: "hemen bi'şey söyle",
    title: 'Yolda Dinlemelik En İyi 3 Şarkı & Spontane Sorular',
    description:
      'Çevrimdışı yedek bölüm: Stüdyoda 10 saniye kuralıyla verilen en eğlenceli cevaplar.',
    audioUrl: 'https://stream.radiotedu.com/energize-low',
    durationSec: 1280,
    pubDate: '2026-11-05T15:00:00Z',
    artwork: '/assets/stations/energize.png',
    isFallback: true,
  },
  {
    id: 'fallback-zk-1',
    feedId: 'zit-kutuplar',
    feedTitle: 'Zıt Kutuplar',
    title: 'Sabah İnsanı mı, Gece Kuşu mu?',
    description:
      'Çevrimdışı yedek bölüm: Üretkenlik, müzik tercihleri ve uzun yol alışkanlıkları üzerine iki zıt görüş.',
    audioUrl: 'https://stream.radiotedu.com/cazz-low',
    durationSec: 2110,
    pubDate: '2026-11-01T18:00:00Z',
    artwork: '/assets/stations/jazz.png',
    isFallback: true,
  },
];

export function formatDuration(totalSeconds: number): string {
  if (!Number.isFinite(totalSeconds) || totalSeconds <= 0) return '--:--';
  const s = Math.floor(totalSeconds);
  const hours = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (hours > 0) {
    return `${hours}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatShortDate(raw: string): string {
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('tr-TR', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
}
