import { useEffect, useState, type CSSProperties } from "react";
import { ChrisCoLogoMark } from "../components/ChrisCoBrand";
import { ARTWORK_CATALOG } from "../constants/artwork";
import { useApp } from "../context/AppContext";

const STEPS = [
  { at: 20, label: "Initialisation du QG" },
  { at: 55, label: "Connexion Firebase" },
  { at: 85, label: "Chargement des stickers" },
  { at: 100, label: "Prêt" }
];

export function LoaderScreen() {
  const { authReady, user, settings, setScreen, theme } = useApp();
  const [progress, setProgress] = useState(12);

  useEffect(() => {
    if (authReady && user && settings && settings.showLoaderOnStart === false) {
      setScreen("salon");
      return;
    }

    const timer = window.setInterval(() => {
      setProgress((prev) => {
        if (prev >= 100) return 100;
        return Math.min(100, prev + 11);
      });
    }, 150);

    return () => window.clearInterval(timer);
  }, [authReady, user, settings, setScreen]);

  useEffect(() => {
    if (progress >= 100 && authReady) {
      const doneTimer = window.setTimeout(() => {
        setScreen(user ? "salon" : "connexion");
      }, 240);
      return () => window.clearTimeout(doneTimer);
    }
  }, [progress, authReady, user, setScreen]);

  const activeStep = STEPS.find((s) => progress <= s.at) || STEPS[STEPS.length - 1];
  const previewChars = ARTWORK_CATALOG.slice(1, 5);

  return (
    <div className="min-h-[100dvh] w-full flex flex-col justify-between p-4 sm:p-6 md:p-10 bg-light-background dark:bg-dark-background text-light-on-background dark:text-dark-on-background relative overflow-hidden">
      <header className="relative z-10 flex items-center justify-between">
        <span className="font-headline text-lg sm:text-xl font-extrabold px-3.5 py-1 rounded-md bg-pop-yellow text-light-on-background border-2 border-light-on-background pop-shadow-sm">
          kris&amp;her
        </span>
        <button
          type="button"
          onClick={() => setScreen(user ? "salon" : "connexion")}
          className="min-h-[40px] px-3.5 py-1.5 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-low border-2 border-light-on-background dark:border-dark-outline font-label text-xs uppercase font-semibold hover:bg-pop-pink hover:text-light-on-background transition-colors cursor-pointer"
        >
          Passer →
        </button>
      </header>

      <main
        className={`relative z-10 max-w-md w-full mx-auto flex flex-col items-center text-center gap-5 sm:gap-6 my-auto py-4 ${
          progress >= 100 ? "loader-ready" : ""
        }`}
      >
        <div className="relative">
          <span
            aria-hidden="true"
            className="absolute -top-4 -right-5 text-pop-pink text-lg font-bold thought-burst pointer-events-none z-20"
          >
            ✦
          </span>
          <span
            aria-hidden="true"
            className="absolute -top-2 -left-6 text-light-primary dark:text-dark-primary text-sm font-bold thought-burst pointer-events-none z-20"
            style={{ animationDelay: "0.35s" }}
          >
            ✦
          </span>
          <span
            aria-hidden="true"
            className="absolute -bottom-1 -left-4 w-3 h-3 rounded-full bg-pop-yellow border-2 border-light-on-background thought-burst pointer-events-none z-20"
            style={{ animationDelay: "0.1s" }}
          />
          <span
            aria-hidden="true"
            className="absolute -bottom-4 -left-7 w-2 h-2 rounded-full bg-pop-pink border border-light-on-background thought-burst pointer-events-none z-20"
            style={{ animationDelay: "0.3s" }}
          />
          <span
            aria-hidden="true"
            className="absolute -bottom-6 -left-9 w-1.5 h-1.5 rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-on-background thought-burst pointer-events-none z-20"
            style={{ animationDelay: "0.5s" }}
          />
          <div className="pop-3d-in">
            <div className="loader-float w-20 h-20 sm:w-24 sm:h-24 rounded-lg bg-pop-pink border-2 border-light-on-background pop-shadow overflow-hidden">
              <img
                src="/artwork/kris-mascot.jpg"
                alt="Mascotte kris&her"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <h1 className="font-display text-3xl md:text-4xl font-bold tracking-tight" aria-label="kris&her Web">
            {"kris&her Web".split("").map((ch, i) => (
              <span
                key={i}
                aria-hidden="true"
                className={`loader-letter ${ch === "&" ? "text-pop-pink" : ""}`}
                style={{ animationDelay: `${i * 45}ms` }}
              >
                {ch === " " ? "\u00A0" : ch}
              </span>
            ))}
          </h1>
          <p className="font-body text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant soft-fade-up" style={{ animationDelay: "350ms" }}>
            Studio Pop Street · Édition 2026
          </p>
        </div>

        <div className="w-full flex flex-col gap-2">
          <div className="w-full h-4 rounded-sm bg-light-surface-container-high dark:bg-dark-surface-container-high border-2 border-light-on-background dark:border-dark-outline overflow-hidden pop-shadow-sm">
            <div
              className="h-full bg-light-secondary dark:bg-dark-secondary transition-[width] duration-150 loader-progress-stripes"
              style={{ width: `${progress}%` }}
            />
          </div>
          <div className="flex items-center justify-between">
            <span className="font-label text-xs uppercase text-light-secondary dark:text-dark-secondary font-semibold">
              {activeStep.label}
            </span>
            <span className="font-label text-xs tabular-nums font-semibold">{progress}%</span>
          </div>
        </div>

        <div className="flex items-center justify-center gap-2.5 pt-2">
          {previewChars.map((ch, i) => (
            <img
              key={ch.key}
              src={ch.src}
              alt={ch.label}
              className="loader-item-in w-10 h-10 rounded-md object-cover border-2 border-light-on-background dark:border-dark-outline pop-shadow-sm"
              style={
                {
                  animationDelay: `${450 + i * 110}ms`,
                  "--loader-rot": i % 2 === 0 ? "-4deg" : "3deg"
                } as CSSProperties
              }
            />
          ))}
        </div>
      </main>

      <footer className="relative z-10 flex flex-wrap items-center justify-center sm:justify-between gap-2.5">
        <span className="px-3 py-1.5 rounded-sm bg-light-surface-container-lowest dark:bg-dark-surface-container-low border-2 border-light-on-background dark:border-dark-outline inline-flex items-center gap-2 font-label text-[11px] sm:text-xs font-semibold">
          <ChrisCoLogoMark size="sm" />
          <span>Créé par kris n&apos;dri corp · Fabriqué par kris n&apos;dri</span>
        </span>
        <span className="px-3 py-1.5 rounded-sm bg-light-surface-container-lowest dark:bg-dark-surface-container-low border-2 border-light-on-background dark:border-dark-outline font-label text-[11px] sm:text-xs uppercase">
          {theme === "dark" ? "Mode nocturne" : "Mode diurne"}
        </span>
      </footer>
    </div>
  );
}
