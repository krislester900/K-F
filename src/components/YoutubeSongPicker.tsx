import { Check, Loader2, Music, Pause, Play, Search, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useApp } from "../context/AppContext";
import {
  extractYoutubeVideoId,
  getYoutubeThumbnailUrl,
  searchYoutubeTracks,
  type YoutubeSearchResult
} from "../utils/youtube";

interface YoutubeSongPickerProps {
  selectedUrl: string;
  selectedTitle: string;
  onSelectTrack: (track: { watchUrl: string; title: string; authorName: string; videoId: string }) => void;
  onClearTrack?: () => void;
  placeholder?: string;
}

export function YoutubeSongPicker({
  selectedUrl,
  selectedTitle,
  onSelectTrack,
  onClearTrack,
  placeholder = "Tape le nom d'une chanson ou artiste..."
}: YoutubeSongPickerProps) {
  const { playingMusicId, togglePersonMusic, triggerPopSound, showToast } = useApp();

  const [query, setQuery] = useState("");
  const [results, setResults] = useState<YoutubeSearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [authorLabel, setAuthorLabel] = useState("");
  const abortRef = useRef<AbortController | null>(null);

  const selectedVideoId = selectedUrl ? extractYoutubeVideoId(selectedUrl) : null;

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      abortRef.current?.abort();
      setResults([]);
      setHasSearched(false);
      setSearching(false);
      return;
    }

    const timer = window.setTimeout(() => {
      void runSearch(trimmed);
    }, 450);

    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);

  const runSearch = async (termToSearch?: string) => {
    const cleaned = (termToSearch ?? query).trim();
    if (cleaned.length < 2) {
      showToast("Tape au moins 2 caractères pour chercher un son.");
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setSearching(true);
    try {
      const items = await searchYoutubeTracks(cleaned, controller.signal);
      if (!controller.signal.aborted) {
        setResults(items);
        setHasSearched(true);
      }
    } catch (err) {
      if ((err as { name?: string })?.name === "AbortError") return;
      if (!controller.signal.aborted) {
        setResults([]);
        setHasSearched(true);
        showToast(err instanceof Error ? err.message : "Recherche YouTube indisponible.");
      }
    } finally {
      if (!controller.signal.aborted) {
        setSearching(false);
      }
    }
  };

  const handleChoose = (item: YoutubeSearchResult) => {
    triggerPopSound("sticker");
    setAuthorLabel(item.authorName);
    onSelectTrack({
      watchUrl: item.watchUrl,
      title: item.title,
      authorName: item.authorName,
      videoId: item.videoId
    });
    setResults([]);
    setQuery("");
    setHasSearched(false);
  };

  return (
    <div className="flex flex-col gap-2.5 p-3 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border-2 border-light-on-background dark:border-dark-outline">
      {/* Currently selected song card */}
      {selectedVideoId && (
        <div className="flex items-center justify-between gap-2.5 p-2 rounded-md bg-pop-yellow text-light-on-background border-2 border-light-on-background">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src={getYoutubeThumbnailUrl(selectedVideoId)}
              alt={selectedTitle || "Son sélectionné"}
              className="w-11 h-9 rounded-sm object-cover border border-light-on-background shrink-0"
            />
            <div className="min-w-0">
              <div className="font-title text-xs font-bold truncate">
                {selectedTitle || "Musique sélectionnée"}
              </div>
              <div className="font-label text-[10px] uppercase opacity-80 truncate">
                {authorLabel ? `${authorLabel} · Prêt` : "Musique prête"}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              aria-label="Écouter l'aperçu"
              onClick={() =>
                togglePersonMusic(`picker-${selectedVideoId}`, "youtube", {
                  url: selectedUrl,
                  title: selectedTitle || "Musique YouTube",
                  personName: authorLabel || "Aperçu"
                })
              }
              className="min-w-[36px] min-h-[36px] rounded-sm bg-light-primary text-light-on-primary border border-light-on-background flex items-center justify-center cursor-pointer"
            >
              {playingMusicId === `picker-${selectedVideoId}` ? (
                <Pause className="w-3.5 h-3.5" />
              ) : (
                <Play className="w-3.5 h-3.5" />
              )}
            </button>
            {onClearTrack && (
              <button
                type="button"
                aria-label="Changer de musique"
                onClick={() => {
                  setAuthorLabel("");
                  onClearTrack();
                }}
                className="min-w-[36px] min-h-[36px] rounded-sm bg-light-surface-container-lowest text-light-on-background border border-light-on-background flex items-center justify-center cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Search by song name */}
      <div className="flex items-center gap-1.5">
        <div className="flex-1 min-w-0 flex items-center gap-2 px-2.5 min-h-[42px] rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-low border-2 border-light-on-background dark:border-dark-outline">
          <Search className="w-4 h-4 shrink-0 text-light-on-surface-variant dark:text-dark-on-surface-variant" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                void runSearch();
              }
            }}
            placeholder={placeholder}
            className="w-full min-w-0 bg-transparent text-xs sm:text-sm outline-none"
          />
        </div>
        <button
          type="button"
          disabled={searching || query.trim().length < 2}
          onClick={() => void runSearch()}
          className="min-h-[42px] px-3 py-1.5 rounded-md bg-pop-pink text-light-on-background border-2 border-light-on-background font-label text-[11px] uppercase font-bold disabled:opacity-50 inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
        >
          {searching ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : "Chercher"}
        </button>
      </div>

      {/* Results */}
      {results.length > 0 && (
        <div className="flex flex-col gap-1.5 max-h-56 overflow-y-auto pr-0.5">
          {results.map((item) => {
            const previewKey = `search-${item.videoId}`;
            const isPreviewing = playingMusicId === previewKey;
            const isChosen = selectedVideoId === item.videoId;
            return (
              <div
                key={item.videoId}
                className={`flex items-center gap-2 p-1.5 rounded-md border-2 transition-colors ${
                  isChosen
                    ? "bg-pop-yellow text-light-on-background border-light-on-background"
                    : "bg-light-surface-container-lowest dark:bg-dark-surface-container-low border-light-outline-variant dark:border-dark-outline hover:border-light-on-background"
                }`}
              >
                <button
                  type="button"
                  onClick={() => handleChoose(item)}
                  className="flex-1 min-w-0 flex items-center gap-2.5 text-left cursor-pointer"
                >
                  <img
                    src={item.thumbnailUrl}
                    alt={item.title}
                    className="w-12 h-9 rounded-xs object-cover border border-light-on-background shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="font-title text-xs font-bold truncate">{item.title}</div>
                    <div className="font-label text-[10px] text-light-on-surface-variant dark:text-dark-on-surface-variant truncate tabular-nums">
                      {item.authorName}
                      {item.durationText ? ` · ${item.durationText}` : ""}
                    </div>
                  </div>
                </button>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    aria-label={isPreviewing ? "Mettre en pause" : `Écouter ${item.title}`}
                    onClick={() =>
                      togglePersonMusic(previewKey, "youtube", {
                        url: item.watchUrl,
                        title: item.title,
                        personName: item.authorName
                      })
                    }
                    className="min-w-[36px] min-h-[36px] rounded-sm bg-light-surface-container-low dark:bg-dark-surface-container border border-light-on-background flex items-center justify-center cursor-pointer"
                  >
                    {isPreviewing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  </button>
                  <button
                    type="button"
                    aria-label={`Choisir ${item.title}`}
                    onClick={() => handleChoose(item)}
                    className="min-w-[36px] min-h-[36px] px-2 rounded-sm bg-pop-yellow text-light-on-background border border-light-on-background font-label text-[10px] uppercase font-bold inline-flex items-center justify-center cursor-pointer"
                  >
                    {isChosen ? <Check className="w-3.5 h-3.5" /> : "Choisir"}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {!searching && hasSearched && results.length === 0 && (
        <div className="flex items-center gap-2 text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant px-1 py-1">
          <Music className="w-3.5 h-3.5 shrink-0" />
          <span>Aucun titre trouvé. Essaie avec le nom de l&apos;artiste + chanson.</span>
        </div>
      )}
    </div>
  );
}
