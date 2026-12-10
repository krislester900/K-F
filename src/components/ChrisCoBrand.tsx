import { useEffect, useState } from "react";

export const KRIS_NDRI_LOGO_SRC = "/assets/aistudio/1796820513726_1d7bf499.jpg";
const ORG_LOGO_STORAGE_KEY = "kris-ndri-org-logo";
const ORG_LOGO_EVENT = "kris-her-org-logo-changed";

export function getStoredOrgLogo(): string {
  if (typeof window === "undefined") return "";
  try {
    return window.localStorage.getItem(ORG_LOGO_STORAGE_KEY) || "";
  } catch {
    return "";
  }
}

export function saveStoredOrgLogo(dataUrl: string): void {
  if (typeof window === "undefined") return;
  try {
    if (dataUrl) {
      window.localStorage.setItem(ORG_LOGO_STORAGE_KEY, dataUrl);
    } else {
      window.localStorage.removeItem(ORG_LOGO_STORAGE_KEY);
    }
    window.dispatchEvent(new CustomEvent(ORG_LOGO_EVENT));
  } catch {
    // ignore storage limits
  }
}

export function useOrgLogo(): string {
  const [logo, setLogo] = useState<string>(() => getStoredOrgLogo());

  useEffect(() => {
    const sync = () => setLogo(getStoredOrgLogo());
    window.addEventListener(ORG_LOGO_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(ORG_LOGO_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  return logo;
}

export function ChrisCoLogoMark({ size = "sm" }: { size?: "sm" | "md" | "lg" }) {
  const customLogo = useOrgLogo();
  const src = customLogo && customLogo.startsWith("data:image/") ? customLogo : KRIS_NDRI_LOGO_SRC;
  const sizeClass =
    size === "lg" ? "w-14 h-14 rounded-lg p-1" : size === "md" ? "w-9 h-9 rounded-md p-0.5" : "w-6 h-6 rounded-sm p-0.5";

  return (
    <img
      src={src}
      alt="Logo kris n'dri corp"
      referrerPolicy="no-referrer"
      className={`${sizeClass} object-contain border border-light-on-background dark:border-dark-outline bg-white shrink-0`}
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
