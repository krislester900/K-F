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
  variant = "strip"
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

  if (!hasThought && !hasMusic && person.isSelf) {
    return (
      <button
        type="button"
        onClick={onOpenModal}
        aria-label="Ajouter une pensée et une musique"
        className="relative w-[104px] h-[100px] select-none cursor-pointer group"
      >
        <img
          src="/assets/thought-cloud-paper.png"
          alt=""
          aria-hidden="true"
          className="absolute inset-0 w-full h-full object-contain pointer-events-none select-none"
        />
        <span className="absolute inset-x-[12%] top-[19%] bottom-[34%] flex items-center justify-center text-center font-label text-[9.5px] font-extrabold text-[#261814] leading-tight group-hover:underline px-1">
          + Pensée ♪
        </span>
      </button>
    );
  }

  const sizeClass =
    variant === "compact"
      ? "w-[104px] h-[100px]"
      : "w-[114px] h-[110px] sm:w-[120px] sm:h-[116px]";

  return (
    <div className={`relative ${sizeClass} select-none`}>
      <img
        src="/assets/thought-cloud-paper.png"
        alt=""
        aria-hidden="true"
        className="absolute inset-0 w-full h-full object-contain pointer-events-none select-none"
      />

      <div className="absolute inset-x-[12%] top-[18%] bottom-[33%] flex flex-col items-center justify-center gap-0.5 px-1 text-center">
        {hasThought && (
          <button
            type="button"
            onClick={onOpenModal}
            className="w-full text-center font-body text-[9.5px] leading-[1.12] font-bold text-[#261814] line-clamp-2 break-words cursor-pointer hover:underline"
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
            className={`max-w-full inline-flex items-center justify-center gap-0.5 px-1.5 py-0.5 rounded-full border border-[#261814] text-[8.5px] font-label font-bold transition-colors cursor-pointer ${
              isPlaying
                ? "bg-[#2EB8B0] text-white"
                : "bg-pop-pink text-[#261814] hover:bg-pop-yellow"
            }`}
          >
            {isPlaying ? (
              <Pause className="w-2 h-2 shrink-0" />
            ) : (
              <Play className="w-2 h-2 shrink-0" fill="currentColor" />
            )}
            <Music className="w-2 h-2 shrink-0" />
            <span className="truncate max-w-[58px]">{trackLabel}</span>
          </button>
        )}
      </div>
    </div>
  );
}
