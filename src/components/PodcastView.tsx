import { useMemo, useState } from 'react';
import {
  Podcast,
  Play,
  Pause,
  Search,
  Lock,
  Loader2,
  AlertTriangle,
  Download,
  CheckCircle2,
  Trash2,
} from 'lucide-react';
import { PODCAST_FEEDS, formatDuration, formatShortDate } from '../data/podcasts';
import type { AudioEngineState } from '../hooks/useAudioEngine';
import type { OfflinePodcastsState } from '../hooks/useOfflinePodcasts';
import type { PodcastLibraryState } from '../hooks/usePodcastFeeds';
import type { GearMode } from '../types/media';
import { DriveCollapse } from './DriveCollapse';
import { MiniPlayerBar } from './MiniPlayerBar';

interface Props {
  audio: AudioEngineState;
  library: PodcastLibraryState;
  offline: OfflinePodcastsState;
  gear: GearMode;
  isEmbeddedInVehicle: boolean;
  onOpenNowPlaying: () => void;
}

const RATES = [1, 1.25, 1.5, 2];
const DRIVING_EPISODE_LIMIT = 4;
const FALLBACK_ART = '/assets/stations/radiotedu.png';

export function PodcastView({
  audio,
  library,
  offline,
  gear,
  isEmbeddedInVehicle,
  onOpenNowPlaying,
}: Props) {
  const [selectedFeedId, setSelectedFeedId] = useState(PODCAST_FEEDS[0].id);
  const [searchQuery, setSearchQuery] = useState('');

  const isDriving = gear === 'D';
  const activeFeed = PODCAST_FEEDS.find((f) => f.id === selectedFeedId) ?? PODCAST_FEEDS[0];
  const rawEpisodes = library.episodesByFeed[activeFeed.id] ?? [];

  const displayEpisodes = useMemo(() => {
    if (isDriving) {
      return rawEpisodes;
    }
    const q = searchQuery.trim().toLocaleLowerCase('tr-TR');
    if (!q) return rawEpisodes;
    return rawEpisodes.filter(
      (ep) =>
        ep.title.toLocaleLowerCase('tr-TR').includes(q) ||
        ep.description.toLocaleLowerCase('tr-TR').includes(q),
    );
  }, [isDriving, rawEpisodes, searchQuery]);

  const hiddenCount = Math.max(0, rawEpisodes.length - DRIVING_EPISODE_LIMIT);

  return (
    <div className="h-full w-full flex flex-col overflow-hidden">
      <div className="flex-1 min-h-0 flex flex-col p-4 sm:p-5 gap-3.5 overflow-hidden">
        {/* Header + Large 64×56 Speed Selector */}
        <div className="flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3">
            <div
              className="w-12 h-12 rounded-2xl flex items-center justify-center shrink-0"
              style={{ backgroundColor: 'rgba(227, 30, 38, 0.16)' }}
            >
              <Podcast className="w-6 h-6 text-[#E31E26]" />
            </div>
            <div>
              <h1 className="text-2xl font-extrabold leading-tight">Podcast Serileri</h1>
              <p className="text-sm" style={{ color: 'var(--rt-text-muted)' }}>
                {library.loading
                  ? 'RSS beslemeleri yükleniyor...'
                  : library.usingFallback
                    ? 'Çevrimdışı yedek bölümler gösteriliyor'
                    : `${library.liveFeedCount}/3 canlı RSS beslemesi aktif`}
              </p>
            </div>
          </div>

          <div
            className="flex items-center gap-1.5 p-1.5 rounded-2xl border"
            style={{
              backgroundColor: 'var(--rt-card)',
              borderColor: 'var(--rt-border)',
            }}
          >
            {RATES.map((rate) => {
              const active = audio.playbackRate === rate;
              return (
                <button
                  key={rate}
                  type="button"
                  data-focusable="true"
                  onClick={() => audio.setPlaybackRate(rate)}
                  className="min-w-[64px] min-h-[56px] rounded-xl text-base font-extrabold transition-transform active:scale-95"
                  style={{
                    backgroundColor: active ? 'var(--rt-primary)' : 'transparent',
                    color: active ? '#FFFFFF' : 'var(--rt-text-muted)',
                  }}
                >
                  {rate}x
                </button>
              );
            })}
          </div>
        </div>

        {/* Feed Tabs */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 shrink-0">
          {PODCAST_FEEDS.map((feed) => {
            const active = feed.id === selectedFeedId;
            const count = (library.episodesByFeed[feed.id] ?? []).length;
            return (
              <button
                key={feed.id}
                type="button"
                data-focusable="true"
                onClick={() => setSelectedFeedId(feed.id)}
                className="flex items-center gap-3 p-3 rounded-2xl border-2 text-left transition-transform active:scale-[0.99] min-h-[72px]"
                style={{
                  backgroundColor: active ? 'rgba(227, 30, 38, 0.14)' : 'var(--rt-card)',
                  borderColor: active ? 'var(--rt-primary)' : 'var(--rt-border)',
                }}
              >
                <img
                  src={feed.fallbackArtwork}
                  alt={feed.title}
                  onError={(e) => {
                    if (e.currentTarget.src !== window.location.origin + FALLBACK_ART) {
                      e.currentTarget.src = FALLBACK_ART;
                    }
                  }}
                  className="w-12 h-12 rounded-xl object-cover shrink-0 rt-artwork-frame"
                />
                <div className="min-w-0">
                  <div className="text-sm sm:text-base font-extrabold truncate">{feed.title}</div>
                  <div className="text-xs sm:text-sm" style={{ color: 'var(--rt-text-muted)' }}>
                    {count} bölüm
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Search Bar (Park Mode) / Driving Lock Banner (smooth collapse, zero phantom gap) */}
        <div className="shrink-0 -mt-3.5 flex flex-col">
          <DriveCollapse open={isDriving}>
            <div className="pt-3.5">
              <div
                className="flex items-center gap-2.5 px-4 py-3 rounded-2xl border text-sm font-semibold"
                style={{
                  backgroundColor: 'rgba(227, 30, 38, 0.12)',
                  borderColor: 'rgba(227, 30, 38, 0.4)',
                  color: 'var(--rt-text)',
                }}
              >
                <Lock className="w-4 h-4 text-[#E31E26] shrink-0" />
                <span>
                  Arama, uzun açıklamalar, indirme ve eski bölümler{' '}
                  <strong>sürüş güvenliği için Park (P) konumunda kullanılabilir.</strong>
                </span>
              </div>
            </div>
          </DriveCollapse>

          <DriveCollapse open={!isDriving}>
            <div className="pt-3.5">
              <div
                className="flex items-center gap-3 px-4 rounded-2xl border h-14"
                style={{
                  backgroundColor: 'var(--rt-card)',
                  borderColor: 'var(--rt-border-strong)',
                }}
              >
                <Search className="w-5 h-5 shrink-0" style={{ color: 'var(--rt-text-muted)' }} />
                <input
                  type="text"
                  tabIndex={isDriving ? -1 : undefined}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={`${activeFeed.title} içinde bölüm ara...`}
                  className="w-full h-full bg-transparent outline-none text-base font-medium"
                  style={{ color: 'var(--rt-text)' }}
                />
                {library.loading && (
                  <Loader2 className="w-5 h-5 animate-spin text-[#E31E26] shrink-0" />
                )}
              </div>
            </div>
          </DriveCollapse>
        </div>

        <DriveCollapse open={Boolean(offline.offlineError && !isDriving)} className="shrink-0 -mt-3.5">
          <div className="pt-3.5">
            <div
              className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold"
              style={{
                backgroundColor: 'rgba(255, 159, 10, 0.16)',
                color: 'var(--rt-warning)',
              }}
            >
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{offline.offlineError}</span>
            </div>
          </div>
        </DriveCollapse>

        {/* Episode List (collapsed extra episodes occupy 0px with zero phantom gap) */}
        <div className="flex flex-col flex-1 min-h-0 rt-scroll pr-1 pb-4">
          {displayEpisodes.length === 0 ? (
            <div
              className="flex items-center justify-center gap-2 p-8 rounded-3xl border text-sm"
              style={{
                backgroundColor: 'var(--rt-card)',
                borderColor: 'var(--rt-border)',
                color: 'var(--rt-text-muted)',
              }}
            >
              <AlertTriangle className="w-4 h-4" />
              <span>Aramanızla eşleşen bölüm bulunamadı.</span>
            </div>
          ) : (
            displayEpisodes.map((ep, idx) => {
              const isExtra = idx >= DRIVING_EPISODE_LIMIT;
              const isCollapsed = isDriving && isExtra;
              const isCurrent =
                audio.activeMedia.kind === 'podcast' && audio.activeMedia.episode.id === ep.id;
              const saved = audio.progressMap[ep.id];
              const totalDur = ep.durationSec || saved?.duration || 0;
              const progressPct =
                saved && totalDur > 0
                  ? Math.min(100, Math.round((saved.time / totalDur) * 100))
                  : 0;
              const downloaded = offline.isDownloaded(ep.id);
              const downloading = offline.downloadingId === ep.id;

              const rowContent = (
                <div className="pb-2.5">
                  <div
                    className="flex items-center gap-3 p-3.5 rounded-2xl border-2 text-left shrink-0"
                    style={{
                      backgroundColor: isCurrent
                        ? 'rgba(227, 30, 38, 0.14)'
                        : 'var(--rt-card)',
                      borderColor: isCurrent ? 'var(--rt-primary)' : 'var(--rt-border)',
                    }}
                  >
                    <button
                      type="button"
                      data-focusable={isCollapsed ? undefined : 'true'}
                      tabIndex={isCollapsed ? -1 : undefined}
                      onClick={() => audio.playPodcast(ep)}
                      className="flex items-center gap-3.5 min-w-0 flex-1 text-left transition-transform active:scale-[0.99]"
                    >
                      <img
                        src={ep.artwork}
                        alt={ep.title}
                        onError={(e) => {
                          if (e.currentTarget.src !== window.location.origin + FALLBACK_ART) {
                            e.currentTarget.src = FALLBACK_ART;
                          }
                        }}
                        className="w-16 h-16 rounded-2xl object-cover shrink-0 shadow rt-artwork-frame"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <h3 className="text-base font-extrabold truncate">{ep.title}</h3>
                          {downloaded && (
                            <span
                              className="inline-flex items-center gap-1 text-xs font-bold px-2 py-0.5 rounded-full shrink-0"
                              style={{
                                backgroundColor: 'rgba(52, 199, 89, 0.18)',
                                color: 'var(--rt-success)',
                              }}
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Hazır
                            </span>
                          )}
                        </div>
                        <DriveCollapse open={!isDriving && Boolean(ep.description)}>
                          <p
                            className="text-sm leading-snug line-clamp-2 mt-1"
                            style={{ color: 'var(--rt-text-muted)' }}
                          >
                            {ep.description}
                          </p>
                        </DriveCollapse>
                        <div
                          className="flex items-center gap-2.5 mt-1.5 text-xs sm:text-sm font-semibold"
                          style={{ color: 'var(--rt-text-muted)' }}
                        >
                          <span className="tabular-nums">{formatDuration(totalDur)}</span>
                          {ep.pubDate && (
                            <>
                              <span>·</span>
                              <span>{formatShortDate(ep.pubDate)}</span>
                            </>
                          )}
                          {progressPct > 0 && (
                            <>
                              <span>·</span>
                              <span className="text-[#E31E26]">Kaldığın yer %{progressPct}</span>
                            </>
                          )}
                        </div>
                        {progressPct > 0 && (
                          <div
                            className="w-full h-1.5 rounded-full mt-2 overflow-hidden"
                            style={{ backgroundColor: 'var(--rt-border-strong)' }}
                          >
                            <div
                              className="h-full rounded-full"
                              style={{
                                width: `${progressPct}%`,
                                backgroundColor: 'var(--rt-primary)',
                              }}
                            />
                          </div>
                        )}
                      </div>
                    </button>

                    {/* P2.4: Offline Cache download/delete button (smooth slide-out in Drive mode) */}
                    <div
                      aria-hidden={isDriving}
                      className={`shrink-0 transition-all duration-[340ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
                        isDriving
                          ? 'max-w-0 opacity-0 translate-x-3 -ml-3 pointer-events-none overflow-hidden'
                          : 'max-w-[52px] opacity-100 translate-x-0 ml-0'
                      }`}
                    >
                      <button
                        type="button"
                        data-focusable={isDriving || isCollapsed ? undefined : 'true'}
                        tabIndex={isDriving || isCollapsed ? -1 : undefined}
                        disabled={downloading}
                        onClick={() =>
                          void (downloaded
                            ? offline.removeDownload(ep.id)
                            : offline.downloadEpisode(ep))
                        }
                        aria-label={downloaded ? 'Çevrimdışı kaydı sil' : 'Çevrimdışı indir'}
                        title={downloaded ? 'Çevrimdışı önbellekten sil' : 'Park modunda indir'}
                        className="w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 border transition-transform active:scale-95 disabled:opacity-50"
                        style={{
                          backgroundColor: downloaded
                            ? 'rgba(52, 199, 89, 0.14)'
                            : 'var(--rt-surface)',
                          borderColor: downloaded ? 'var(--rt-success)' : 'var(--rt-border-strong)',
                          color: downloaded ? 'var(--rt-success)' : 'var(--rt-text)',
                        }}
                      >
                        {downloading ? (
                          <Loader2 className="w-5 h-5 animate-spin text-[#E31E26]" />
                        ) : downloaded ? (
                          <Trash2 className="w-5 h-5" />
                        ) : (
                          <Download className="w-5 h-5" />
                        )}
                      </button>
                    </div>

                    <button
                      type="button"
                      data-focusable={isCollapsed ? undefined : 'true'}
                      tabIndex={isCollapsed ? -1 : undefined}
                      onClick={() => audio.playPodcast(ep)}
                      aria-label={isCurrent && audio.isPlaying ? 'Duraklat' : 'Oynat'}
                      className="w-14 h-14 rounded-full flex items-center justify-center shrink-0 shadow transition-transform active:scale-95"
                      style={{
                        backgroundColor: isCurrent ? 'var(--rt-primary)' : 'var(--rt-surface)',
                        color: isCurrent ? '#FFFFFF' : 'var(--rt-text)',
                      }}
                    >
                      {isCurrent && audio.isPlaying ? (
                        <Pause className="w-6 h-6 fill-current" />
                      ) : (
                        <Play className="w-6 h-6 fill-current ml-0.5" />
                      )}
                    </button>
                  </div>
                </div>
              );

              return isExtra ? (
                <DriveCollapse key={ep.id} open={!isDriving} className="shrink-0">
                  {rowContent}
                </DriveCollapse>
              ) : (
                <div key={ep.id} className="shrink-0">
                  {rowContent}
                </div>
              );
            })
          )}

          <DriveCollapse
            open={isDriving && rawEpisodes.length > DRIVING_EPISODE_LIMIT}
            className="shrink-0"
          >
            <div
              className="flex items-center justify-center gap-2 py-3 px-4 rounded-2xl border text-sm font-semibold"
              style={{
                backgroundColor: 'var(--rt-chip)',
                borderColor: 'var(--rt-border)',
                color: 'var(--rt-text-muted)',
              }}
            >
              <Lock className="w-4 h-4 text-[#E31E26]" />
              <span>
                Diğer {hiddenCount} bölüm sürüş güvenliği için Park (P) konumunda görüntülenir.
              </span>
            </div>
          </DriveCollapse>
        </div>
      </div>

      <MiniPlayerBar
        audio={audio}
        isEmbeddedInVehicle={isEmbeddedInVehicle}
        onOpenNowPlaying={onOpenNowPlaying}
      />
    </div>
  );
}
