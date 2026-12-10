export const KRIS_NDRI_LOGO_SRC = "/assets/aistudio/1796820513726_1d7bf499.jpg";

export function ChrisCoLogoMark({ size = "sm" }: { size?: "sm" | "md" | "lg" }) {
  const sizeClass =
    size === "lg" ? "w-14 h-14 rounded-lg p-1" : size === "md" ? "w-9 h-9 rounded-md p-0.5" : "w-6 h-6 rounded-sm p-0.5";

  return (
    <img
      src={KRIS_NDRI_LOGO_SRC}
      alt="Logo kris n'dri corp"
      referrerPolicy="no-referrer"
      className={`${sizeClass} object-contain border border-light-on-background dark:border-dark-outline bg-white shrink-0 select-none`}
    />
  );
}

export function ChrisCoFooter({ compact = false }: { compact?: boolean }) {
  return (
    <footer
      className={`w-full border-t border-light-outline-variant/60 dark:border-dark-outline-variant/60 px-4 ${
        compact ? "py-2" : "py-3"
      } flex flex-wrap items-center justify-center sm:justify-between gap-2 text-light-on-surface-variant dark:text-dark-on-surface-variant`}
    >
      <div className="inline-flex items-center gap-2">
        <ChrisCoLogoMark size="sm" />
        <span className="font-label text-[11px] font-semibold tracking-tight">
          Créé par kris n&apos;dri corp
        </span>
      </div>
      <span className="font-label text-[11px] opacity-85">
        Fabriqué par kris n&apos;dri · kris&amp;her Web
      </span>
    </footer>
  );
}
