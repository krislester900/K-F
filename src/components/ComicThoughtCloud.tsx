import { Music, Pause, Play } from "lucide-react";
import type { PersonBubbleProfile } from "../types/models";
import { MUSIC_PRESETS } from "../utils/musicPlayer";

interface ComicThoughtCloudProps {
  person: PersonBubbleProfile;
  isPlaying: boolean;
  onOpenModal: () => void;
  onToggleMusic: () => void;
  variant?: "strip" | "compact";
  highlight?: boolean;
}

export function ComicThoughtCloud({
  person,
  isPlaying,
  onOpenModal,
  onToggleMusic,
  variant = "strip",
  highlight = false
}: ComicThoughtCloudProps) {
  const hasThought = Boolean(person.thoughtText?.trim());
  const hasMusic =
    person.thoughtMusicPreset !== "none" &&
    (person.thoughtMusicPreset !== "youtube" || Boolean(person.thoughtMusicUrl));

  if (!hasThought && !hasMusic && !person.isSelf) {
    return null;
  }

  const presetMeta = MUSIC_PRESETS.find((m) => m.id === person.thoughtMusicPreset);
  const trackLabel =
    person.thoughtMusicTitle?.trim() ||
    presetMeta?.defaultTitle ||
    (person.thoughtMusicPreset === "youtube" ? "YouTube" : "Son Pop");

  const cloudSurface = highlight
    ? "bg-pop-yellow text-light-on-background"
    : "bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-background dark:text-dark-on-surface";

  const borderColor = "border-light-on-background dark:border-dark-outline";

  if (!hasThought && !hasMusic && person.isSelf) {
    return (
      <div className="flex flex-col items-center mb-1">
        <button
          type="button"
          onClick={onOpenModal}
          className={`relative px-2.5 py-1 rounded-[18px] border-2 border-dashed ${borderColor} bg-light-surface-container-lowest/90 dark:bg-dark-surface-container text-[10px] font-label font-semibold whitespace-nowrap hover:bg-pop-yellow hover:text-light-on-background transition-colors cursor-pointer`}
        >
          + Pensée ♪
        </button>
        <span className={`mt-0.5 w-2 h-2 rounded-full border ${borderColor} bg-light-surface-container-lowest dark:bg-dark-surface-container`} />
        <span className={`mt-0.5 w-1.5 h-1.5 rounded-full border ${borderColor} bg-light-surface-container-lowest dark:bg-dark-surface-container`} />
      </div>
    );
  }

  return (
    <div
      className={`flex flex-col items-center ${
        variant === "compact" ? "max-w-[165px]" : "max-w-[144px] sm:max-w-[162px]"
      } mb-1`}
    >
      {/* Comic Cloud Body with scalloped puffs */}
      <div className="relative pt-1.5 thought-bubble-cycle">
        {/* Top comic cloud bumps */}
        <span
          aria-hidden="true"
          className={`absolute top-0 left-3 w-5 h-5 rounded-full border-2 ${borderColor} ${cloudSurface}`}
        />
        <span
          aria-hidden="true"
          className={`absolute -top-0.5 right-3.5 w-6 h-6 rounded-full border-2 ${borderColor} ${cloudSurface}`}
        />
        <span
          aria-hidden="true"
          className={`absolute top-0.5 left-1/2 -translate-x-1/2 w-5 h-5 rounded-full border-2 ${borderColor} ${cloudSurface}`}
        />

        {/* Pop sparkle animation (soft, in design colors) */}
        <span aria-hidden="true" className="absolute -top-2 -right-1 text-pop-pink text-[10px] font-bold thought-burst pointer-events-none" style={{ animationDelay: "0.2s" }}>✦</span>
        <span aria-hidden="true" className="absolute -top-1 -left-1 text-light-primary dark:text-dark-primary text-[9px] font-bold thought-burst pointer-events-none" style={{ animationDelay: "0.35s" }}>✦</span>

        {/* Cloud main bubble */}
        <div
          className={`relative z-10 rounded-[20px] border-2 ${borderColor} ${cloudSurface} pop-shadow-sm px-2.5 py-1.5 flex flex-col items-center gap-1 min-w-[78px]`}
        >
          {/* Mask lower arcs of the cloud puffs */}
          <span
            aria-hidden="true"
            className={`absolute -top-0.5 left-3 right-3 h-2.5 ${cloudSurface} rounded-full pointer-events-none`}
          />

          {hasThought && (
            <button
              type="button"
              onClick={onOpenModal}
              className="relative z-10 w-full text-center font-body text-[11px] leading-tight font-semibold line-clamp-2 break-words cursor-pointer hover:underline"
              title={person.thoughtText}
            >
              {person.thoughtText}
            </button>
          )}

          {hasMusic && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleMusic();
              }}
              aria-label={isPlaying ? `Mettre en pause ${trackLabel}` : `Écouter ${trackLabel}`}
              title={isPlaying ? "Pause" : `Écouter : ${trackLabel}`}
              className={`relative z-10 w-full max-w-full inline-flex items-center justify-center gap-1 px-2 py-0.5 rounded-full border ${borderColor} text-[10px] font-label font-bold transition-colors cursor-pointer ${
                isPlaying
                  ? "bg-light-primary text-light-on-primary"
                  : "bg-pop-pink text-light-on-background hover:bg-pop-yellow"
              }`}
            >
              {isPlaying ? (
                <Pause className="w-2.5 h-2.5 shrink-0" />
              ) : (
                <Play className="w-2.5 h-2.5 shrink-0" fill="currentColor" />
              )}
              <Music className="w-2.5 h-2.5 shrink-0" />
              <span className="truncate max-w-[90px]">{trackLabel}</span>
            </button>
          )}
        </div>
      </div>

      {/* Descending Comic Thought Trail Dots (animated pop cycle) */}
      <span
        aria-hidden="true"
        className={`mt-0.5 w-2.5 h-2.5 rounded-full border-2 ${borderColor} ${cloudSurface} thought-puff-pop`}
        style={{ animationDelay: "0s" }}
      />
      <span
        aria-hidden="true"
        className={`mt-0.5 w-1.5 h-1.5 rounded-full border ${borderColor} ${cloudSurface} thought-puff-pop`}
        style={{ animationDelay: "0.18s" }}
      />
      <span
        aria-hidden="true"
        className={`mt-0.5 w-1 h-1 rounded-full border ${borderColor} ${cloudSurface} thought-puff-pop`}
        style={{ animationDelay: "0.36s" }}
      />
    </div>
  );
}
