import { LogIn, Moon, Sun } from "lucide-react";
import { ChrisCoLogoMark } from "../components/ChrisCoBrand";
import { useApp } from "../context/AppContext";

export function AuthScreen() {
  const { theme, toggleTheme, loginWithGoogle, isLoggingIn, authError } = useApp();

  return (
    <div className="min-h-[100dvh] w-full grid grid-cols-1 lg:grid-cols-2 bg-light-background dark:bg-dark-background text-light-on-background dark:text-dark-on-background">
      {/* Left Half: Vibrant Street-Cartoon Character Collage */}
      <section className="hidden lg:flex flex-col justify-between p-10 border-r-2 border-light-on-background dark:border-dark-outline-variant bg-light-secondary-container dark:bg-dark-surface-container-low">
        <div className="flex items-center justify-between">
          <span className="px-4 py-1.5 rounded-md bg-pop-yellow text-light-on-background border-2 border-light-on-background pop-shadow-sm font-headline text-lg font-bold">
            kris&amp;her
          </span>
          <span className="px-3 py-1 rounded-sm bg-light-surface-container-lowest text-light-on-surface border-2 border-light-on-background font-label text-xs uppercase font-semibold">
            Édition Web · 2026
          </span>
        </div>

        {/* 2x2 Character Art Grid */}
        <div className="grid grid-cols-2 gap-4 my-auto py-6 max-w-lg mx-auto w-full">
          <div className="rounded-lg overflow-hidden border-2 border-light-on-background bg-light-surface-container-lowest pop-shadow-sm">
            <img src="/artwork/victor.jpg" alt="Illustration Pop Visor" className="w-full h-48 object-cover" />
          </div>
          <div className="rounded-lg overflow-hidden border-2 border-light-on-background bg-light-surface-container-lowest pop-shadow-sm">
            <img src="/artwork/mochi.jpg" alt="Illustration Style Duo" className="w-full h-48 object-cover" />
          </div>
          <div className="rounded-lg overflow-hidden border-2 border-light-on-background bg-light-surface-container-lowest pop-shadow-sm">
            <img src="/artwork/maya.jpg" alt="Illustration Style Rose" className="w-full h-48 object-cover" />
          </div>
          <div className="rounded-lg overflow-hidden border-2 border-light-on-background bg-light-surface-container-lowest pop-shadow-sm">
            <img src="/artwork/nino.jpg" alt="Illustration Style Sound" className="w-full h-48 object-cover" />
          </div>
        </div>

        <div className="max-w-md flex flex-col gap-2">
          <h2 className="font-display text-4xl font-bold tracking-tight text-light-on-background dark:text-dark-on-surface text-balance">
            Ton QG en couleur.
          </h2>
          <p className="font-body text-base text-light-on-surface-variant dark:text-dark-on-surface-variant text-pretty">
            Des discussions fraîches, spontanées et pleines de caractère, sans aucun code PIN à l&apos;entrée.
          </p>
        </div>
      </section>

      {/* Right Half: Direct Google Sign-In */}
      <main className="flex flex-col justify-between p-4 sm:p-6 md:p-10 bg-light-background dark:bg-dark-background">
        <header className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="lg:hidden px-3 py-1 rounded-md bg-pop-yellow text-light-on-background border-2 border-light-on-background font-headline text-sm font-extrabold">
              kris&amp;her
            </span>
            <span className="font-label text-xs uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
              Entrée · 01 / 03
            </span>
          </div>
          <button
            type="button"
            aria-label="Basculer le mode diurne ou nocturne"
            onClick={() => void toggleTheme()}
            className="inline-flex items-center justify-center w-11 h-11 rounded-md bg-light-surface-container-lowest text-light-on-surface dark:bg-dark-surface-container-low dark:text-dark-on-surface border-2 border-light-on-background dark:border-dark-outline-variant hover:bg-pop-yellow dark:hover:bg-dark-primary dark:hover:text-dark-on-primary transition-colors cursor-pointer"
          >
            {theme === "dark" ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
          </button>
        </header>

        <div className="max-w-md w-full mx-auto p-5 sm:p-8 rounded-xl border-2 border-light-on-background dark:border-dark-outline bg-light-surface-container-lowest dark:bg-dark-surface-container-low pop-shadow flex flex-col items-center text-center gap-5 my-4 sm:my-8">
          <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-lg border-2 border-light-on-background dark:border-dark-outline overflow-hidden bg-pop-pink">
            <img src="/artwork/kris-mascot.jpg" alt="Mascotte kris&her" className="w-full h-full object-cover" />
          </div>

          <div className="lg:hidden grid grid-cols-4 gap-2 w-full">
            <img src="/artwork/victor.jpg" alt="Victor" className="w-full h-12 rounded-md object-cover border border-light-on-background" />
            <img src="/artwork/mochi.jpg" alt="Mochi" className="w-full h-12 rounded-md object-cover border border-light-on-background" />
            <img src="/artwork/maya.jpg" alt="Maya" className="w-full h-12 rounded-md object-cover border border-light-on-background" />
            <img src="/artwork/nino.jpg" alt="Nino" className="w-full h-12 rounded-md object-cover border border-light-on-background" />
          </div>

          <div className="flex flex-col items-center gap-2">
            <h1 className="font-headline text-2xl sm:text-3xl font-bold">Rejoins le salon</h1>
            <p className="font-body text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant text-pretty">
              Connecte ton compte Google en un clic pour retrouver tes salons, dumps, contacts et stickers synchronisés.
            </p>
          </div>

          {authError && (
            <div className="w-full p-3 rounded-md bg-light-error-container text-light-on-error-container border border-light-error text-xs font-body text-left">
              {authError}
            </div>
          )}

          <button
            type="button"
            disabled={isLoggingIn}
            onClick={() => void loginWithGoogle()}
            className="w-full min-h-[48px] inline-flex items-center justify-center gap-2.5 px-6 py-3.5 rounded-md bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary border-2 border-light-on-background dark:border-dark-outline pop-shadow-sm hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-60 transition-all cursor-pointer"
          >
            <LogIn className="w-4 h-4" />
            <span className="font-label text-sm uppercase font-semibold">
              {isLoggingIn ? "Connexion en cours..." : "Continuer avec Google"}
            </span>
          </button>

          <div className="w-full pt-4 border-t-2 border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-between text-[11px] sm:text-xs font-label uppercase gap-2">
            <span className="px-2.5 py-0.5 rounded-sm bg-pop-yellow text-light-on-background border border-light-on-background font-semibold">
              01. Google
            </span>
            <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">02. Pseudo</span>
            <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">03. Avatar</span>
          </div>
        </div>

        <footer className="flex flex-wrap items-center justify-center sm:justify-between gap-2 text-light-on-surface-variant dark:text-dark-on-surface-variant">
          <div className="inline-flex items-center gap-2">
            <ChrisCoLogoMark size="sm" />
            <span className="font-label text-[11px] sm:text-xs font-semibold">
              Créé par kris n&apos;dri corp · Fabriqué par kris n&apos;dri
            </span>
          </div>
          <span className="font-label text-[11px] sm:text-xs uppercase">
            {theme === "dark" ? "Mode nocturne" : "Mode diurne"}
          </span>
        </footer>
      </main>
    </div>
  );
}
