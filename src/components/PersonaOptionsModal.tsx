import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  X,
  type LucideIcon
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  type TouchEvent as ReactTouchEvent
} from "react";
import { playPersonaSlideTick } from "../utils/musicPlayer";

export interface PersonaOptionItem {
  id: string;
  label: string;
  hint: string;
  accentClass?: string;
  offsetClass?: string;
  icon: LucideIcon;
  badge?: string;
  directAction?: boolean;
}

interface PersonaOptionsModalProps {
  open: boolean;
  onClose: () => void;
  badgeLabel: string;
  title?: string;
  options: PersonaOptionItem[];
  activeOptionId: string | null;
  onSelectOption: (id: string) => void;
  onBackToMenu?: () => void;
  renderPanel?: (optionId: string) => ReactNode;
  footerAction?: ReactNode;
}

const DEFAULT_OFFSETS = [
  "ml-0",
  "ml-2 sm:ml-4",
  "ml-4 sm:ml-6",
  "ml-2.5 sm:ml-5",
  "ml-5 sm:ml-7",
  "ml-1.5 sm:ml-3"
];

export function PersonaOptionsModal({
  open,
  onClose,
  badgeLabel,
  title,
  options,
  activeOptionId,
  onSelectOption,
  onBackToMenu,
  renderPanel,
  footerAction
}: PersonaOptionsModalProps) {
  const [hoveredId, setHoveredId] = useState<string>(options[0]?.id || "");
  const [panelDir, setPanelDir] = useState<"open" | "next" | "prev">("open");
  const prevActiveIdRef = useRef<string | null>(null);

  const stackRef = useRef<HTMLDivElement | null>(null);
  const tabStripRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    moved: boolean;
    switched: boolean;
  }>({ active: false, startX: 0, startY: 0, moved: false, switched: false });
  const tabDragRef = useRef<{ active: boolean; moved: boolean }>({ active: false, moved: false });
  const swipeRef = useRef<{ x: number; y: number } | null>(null);
  const suppressClickUntilRef = useRef<number>(0);

  const panelOptions = useMemo(() => options.filter((o) => !o.directAction), [options]);

  const navigateOption = useCallback(
    (nextId: string) => {
      if (!nextId || nextId === activeOptionId) return;
      const oldIdx = panelOptions.findIndex((o) => o.id === activeOptionId);
      const newIdx = panelOptions.findIndex((o) => o.id === nextId);
      if (oldIdx !== -1 && newIdx !== -1) {
        setPanelDir(newIdx > oldIdx ? "next" : "prev");
      } else {
        setPanelDir("open");
      }
      playPersonaSlideTick();
      onSelectOption(nextId);
    },
    [activeOptionId, panelOptions, onSelectOption]
  );

  useEffect(() => {
    if (!activeOptionId) {
      prevActiveIdRef.current = null;
      setPanelDir("open");
      return;
    }
    const prev = prevActiveIdRef.current;
    if (prev && prev !== activeOptionId) {
      const oldIdx = panelOptions.findIndex((o) => o.id === prev);
      const newIdx = panelOptions.findIndex((o) => o.id === activeOptionId);
      if (oldIdx !== -1 && newIdx !== -1) {
        setPanelDir(newIdx > oldIdx ? "next" : "prev");
      }
    } else if (!prev) {
      setPanelDir("open");
    }
    prevActiveIdRef.current = activeOptionId;
  }, [activeOptionId, panelOptions]);

  useEffect(() => {
    if (open && options.length > 0) {
      setHoveredId((prev) => (options.some((o) => o.id === prev) ? prev : options[0].id));
    }
  }, [open, options]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      const isEditing = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";

      if (e.key === "Escape") {
        if (activeOptionId && onBackToMenu) {
          onBackToMenu();
        } else {
          onClose();
        }
        return;
      }

      if (!activeOptionId && options.length > 0) {
        const curIdx = Math.max(0, options.findIndex((o) => o.id === hoveredId));
        if (e.key === "ArrowDown") {
          e.preventDefault();
          const next = options[(curIdx + 1) % options.length];
          if (next) {
            setHoveredId(next.id);
            playPersonaSlideTick();
          }
        } else if (e.key === "ArrowUp") {
          e.preventDefault();
          const prev = options[(curIdx - 1 + options.length) % options.length];
          if (prev) {
            setHoveredId(prev.id);
            playPersonaSlideTick();
          }
        } else if (e.key === "Enter" && hoveredId && !isEditing) {
          e.preventDefault();
          onSelectOption(hoveredId);
        }
        return;
      }

      if (activeOptionId && panelOptions.length > 1 && !isEditing) {
        const curIdx = panelOptions.findIndex((o) => o.id === activeOptionId);
        if (curIdx === -1) return;
        if (e.key === "ArrowRight") {
          e.preventDefault();
          navigateOption(panelOptions[(curIdx + 1) % panelOptions.length].id);
        } else if (e.key === "ArrowLeft") {
          e.preventDefault();
          navigateOption(panelOptions[(curIdx - 1 + panelOptions.length) % panelOptions.length].id);
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, activeOptionId, onBackToMenu, onClose, options, panelOptions, hoveredId, onSelectOption, navigateOption]);

  if (!open) return null;

  const focusedOption = options.find((o) => o.id === hoveredId) || options[0];
  const activeMeta = options.find((o) => o.id === activeOptionId) || options[0];
  const activePanelIdx = panelOptions.findIndex((o) => o.id === activeOptionId);

  const findMenuOptionAtPoint = (clientX: number, clientY: number): string | null => {
    const el = document.elementFromPoint(clientX, clientY)?.closest("[data-persona-opt]");
    const directId = el?.getAttribute("data-persona-opt");
    if (directId) return directId;

    const stack = stackRef.current;
    if (!stack) return null;
    const items = stack.querySelectorAll<HTMLElement>("[data-persona-opt]");
    for (const item of items) {
      const rect = item.getBoundingClientRect();
      if (clientY >= rect.top - 6 && clientY <= rect.bottom + 6) {
        return item.getAttribute("data-persona-opt");
      }
    }
    return null;
  };

  const handleMenuPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    const hitId = findMenuOptionAtPoint(e.clientX, e.clientY);
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      moved: false,
      switched: false
    };
    if (hitId && hitId !== hoveredId) {
      setHoveredId(hitId);
      playPersonaSlideTick();
    }
  };

  const handleMenuPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active) return;
    const dist = Math.hypot(e.clientX - dragRef.current.startX, e.clientY - dragRef.current.startY);
    if (dist > 10) {
      dragRef.current.moved = true;
    }
    const hitId = findMenuOptionAtPoint(e.clientX, e.clientY);
    if (hitId && hitId !== hoveredId) {
      dragRef.current.switched = true;
      setHoveredId(hitId);
      playPersonaSlideTick();
    }
  };

  const handleMenuPointerEnd = () => {
    if (dragRef.current.moved || dragRef.current.switched) {
      suppressClickUntilRef.current = Date.now() + 260;
    }
    dragRef.current.active = false;
  };

  const findTabAtPoint = (clientX: number, clientY: number): string | null => {
    const el = document.elementFromPoint(clientX, clientY)?.closest("[data-persona-tab]");
    const directId = el?.getAttribute("data-persona-tab");
    if (directId) return directId;

    const strip = tabStripRef.current;
    if (!strip) return null;
    const items = strip.querySelectorAll<HTMLElement>("[data-persona-tab]");
    for (const item of items) {
      const rect = item.getBoundingClientRect();
      if (clientX >= rect.left - 4 && clientX <= rect.right + 4) {
        return item.getAttribute("data-persona-tab");
      }
    }
    return null;
  };

  const handleTabPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    tabDragRef.current = { active: true, moved: false };
    const hitId = findTabAtPoint(e.clientX, e.clientY);
    if (hitId && hitId !== activeOptionId) {
      navigateOption(hitId);
    }
  };

  const handleTabPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!tabDragRef.current.active) return;
    tabDragRef.current.moved = true;
    const hitId = findTabAtPoint(e.clientX, e.clientY);
    if (hitId && hitId !== activeOptionId) {
      navigateOption(hitId);
    }
  };

  const handleTabPointerEnd = () => {
    tabDragRef.current.active = false;
  };

  const handlePanelTouchStart = (e: ReactTouchEvent<HTMLDivElement>) => {
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") {
      swipeRef.current = null;
      return;
    }
    const t = e.touches[0];
    if (t) swipeRef.current = { x: t.clientX, y: t.clientY };
  };

  const handlePanelTouchEnd = (e: ReactTouchEvent<HTMLDivElement>) => {
    if (!swipeRef.current || panelOptions.length <= 1 || activePanelIdx === -1) return;
    const t = e.changedTouches[0];
    if (!t) return;
    const dx = t.clientX - swipeRef.current.x;
    const dy = t.clientY - swipeRef.current.y;
    swipeRef.current = null;
    if (Math.abs(dx) >= 60 && Math.abs(dy) < 40) {
      if (dx < 0) {
        navigateOption(panelOptions[(activePanelIdx + 1) % panelOptions.length].id);
      } else {
        navigateOption(panelOptions[(activePanelIdx - 1 + panelOptions.length) % panelOptions.length].id);
      }
    }
  };

  const panelAnimClass =
    panelDir === "next"
      ? "persona-panel-next"
      : panelDir === "prev"
        ? "persona-panel-prev"
        : "persona-composer-in";

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title || badgeLabel}
      onClick={onClose}
      className="fixed inset-0 z-50 bg-gradient-to-br from-[#1b0f0c]/92 via-[#2b1521]/90 to-[#120b16]/95 backdrop-blur-sm flex flex-col justify-between p-4 sm:p-8 persona-backdrop-in overflow-y-auto"
    >
      {!activeOptionId ? (
        <div
          className="flex-1 flex flex-col justify-between max-w-2xl w-full mx-auto py-3 sm:py-5"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Top badge + close */}
          <div className="flex items-center justify-between gap-3">
            <div className="inline-flex items-center gap-2 -skew-x-12 px-3.5 py-1 bg-white text-light-on-background border-2 border-light-on-background pop-shadow-sm">
              <span className="skew-x-12 font-label text-[11px] uppercase font-bold">
                {badgeLabel}
              </span>
            </div>

            <button
              type="button"
              aria-label="Fermer le menu"
              onClick={onClose}
              className="min-w-[44px] min-h-[44px] -skew-x-6 rounded-sm bg-light-surface-container-lowest text-light-on-background border-2 border-light-on-background flex items-center justify-center hover:bg-pop-yellow cursor-pointer"
            >
              <X className="w-5 h-5 skew-x-6" />
            </button>
          </div>

          {/* Staggered Persona 3 Reload Slanted Menu Options (Tap or Hold & Slide) */}
          <div
            ref={stackRef}
            onPointerDown={handleMenuPointerDown}
            onPointerMove={handleMenuPointerMove}
            onPointerUp={handleMenuPointerEnd}
            onPointerCancel={handleMenuPointerEnd}
            className="my-auto py-4 flex flex-col items-start gap-2 sm:gap-2.5 pl-0 sm:pl-4 w-full touch-none select-none"
          >
            {options.map((opt, idx) => {
              const Icon = opt.icon;
              const isFocused = hoveredId === opt.id;
              const accent = opt.accentClass || (idx % 2 === 0 ? "bg-pop-yellow" : "bg-pop-pink");
              const offset = opt.offsetClass ?? DEFAULT_OFFSETS[idx % DEFAULT_OFFSETS.length];
              return (
                <button
                  key={opt.id}
                  type="button"
                  data-persona-opt={opt.id}
                  onMouseEnter={() => {
                    if (hoveredId !== opt.id) {
                      setHoveredId(opt.id);
                    }
                  }}
                  onFocus={() => setHoveredId(opt.id)}
                  onClick={() => {
                    if (Date.now() < suppressClickUntilRef.current) return;
                    playPersonaSlideTick();
                    onSelectOption(opt.id);
                  }}
                  style={{ animationDelay: `${idx * 45}ms` }}
                  className={`persona-item-in group relative flex items-center gap-2.5 sm:gap-3 px-3.5 sm:px-5 py-2 transition-all duration-150 cursor-pointer max-w-[calc(100%-0.5rem)] text-left ${offset} ${
                    isFocused
                      ? `${accent} text-light-on-background border-2 border-light-on-background pop-shadow scale-[1.03] translate-x-2 -skew-x-6`
                      : "text-white/90 hover:text-white border-2 border-transparent hover:scale-[1.02]"
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 sm:w-5 sm:h-5 shrink-0 stroke-[2.5] transition-transform ${
                      isFocused ? "skew-x-6 scale-110" : ""
                    }`}
                  />
                  <span
                    className={`font-headline text-base sm:text-xl md:text-2xl font-extrabold tracking-tight leading-tight uppercase break-words ${
                      isFocused ? "skew-x-6" : ""
                    }`}
                  >
                    {opt.label}
                  </span>
                  {opt.badge && (
                    <span
                      className={`ml-1 px-2 py-0.5 rounded-sm border text-[10px] font-label uppercase font-bold shrink-0 ${
                        isFocused
                          ? "skew-x-6 bg-white text-light-on-background border-light-on-background"
                          : "bg-white/15 text-white border-white/30"
                      }`}
                    >
                      {opt.badge}
                    </span>
                  )}
                  <ChevronRight
                    className={`w-4 h-4 shrink-0 transition-opacity ${
                      isFocused ? "skew-x-6 opacity-100" : "opacity-0 group-hover:opacity-75"
                    }`}
                  />
                </button>
              );
            })}
          </div>

          {/* Bottom Persona Command Hint Bar */}
          <div className="flex items-end justify-between gap-3 border-t border-white/25 pt-3 text-white">
            <div key={hoveredId} className="min-w-0 persona-hint-slide">
              <p className="font-headline text-sm sm:text-base font-bold text-pop-yellow break-words">
                {focusedOption?.hint || "Choisis une option"}
              </p>
              <p className="font-label text-[10px] uppercase text-white/70">
                Glisse ou touche une option · {title || "Personnaliser"}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {focusedOption && (
                <button
                  type="button"
                  onClick={() => {
                    playPersonaSlideTick();
                    onSelectOption(focusedOption.id);
                  }}
                  className="min-h-[40px] px-3.5 py-1.5 rounded-sm bg-pop-yellow text-light-on-background border-2 border-light-on-background font-label text-xs uppercase font-bold cursor-pointer"
                >
                  Ouvrir
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="min-h-[40px] px-3 py-1.5 rounded-sm border border-white/50 font-label text-xs uppercase text-white hover:bg-white hover:text-light-on-background transition-colors cursor-pointer"
              >
                Fermer
              </button>
            </div>
          </div>
        </div>
      ) : (
        /* Step 2: Focused Parameter Panel with Persona Slide Switcher */
        <div
          onClick={(e) => e.stopPropagation()}
          onTouchStart={handlePanelTouchStart}
          onTouchEnd={handlePanelTouchEnd}
          className="persona-composer-in m-auto max-w-xl w-full rounded-xl border-2 border-light-on-background bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-background dark:text-dark-on-background p-4 sm:p-6 pop-shadow flex flex-col gap-3.5 max-h-[92dvh] overflow-y-auto"
        >
          <div className="flex items-center justify-between gap-2 pb-3 border-b-2 border-light-on-background dark:border-dark-outline-variant">
            <div className="flex items-center gap-2 min-w-0">
              {onBackToMenu && (
                <button
                  type="button"
                  aria-label="Retour au menu"
                  onClick={onBackToMenu}
                  className="min-w-[40px] min-h-[40px] rounded-md border-2 border-light-on-background dark:border-dark-outline flex items-center justify-center hover:bg-pop-yellow hover:text-light-on-background cursor-pointer shrink-0"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
              )}
              <span
                key={`badge-${activeOptionId}`}
                className={`persona-hint-slide px-3 py-1 -skew-x-6 rounded-sm ${
                  activeMeta?.accentClass || "bg-pop-yellow"
                } text-light-on-background border-2 border-light-on-background font-headline text-xs sm:text-sm font-extrabold uppercase`}
              >
                <span className="inline-block skew-x-6">{activeMeta?.label}</span>
              </span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {footerAction}
              <button
                type="button"
                aria-label="Fermer"
                onClick={onClose}
                className="min-w-[40px] min-h-[40px] rounded-md border-2 border-light-on-background dark:border-dark-outline flex items-center justify-center hover:bg-pop-yellow hover:text-light-on-background cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Interactive Persona Switcher Strip (tap, arrow or slide across tabs) */}
          {panelOptions.length > 1 && (
            <div className="flex items-center gap-1.5 pb-1">
              <button
                type="button"
                aria-label="Option précédente"
                onClick={() => {
                  if (activePanelIdx === -1) return;
                  navigateOption(panelOptions[(activePanelIdx - 1 + panelOptions.length) % panelOptions.length].id);
                }}
                className="w-8 h-8 rounded-md border-2 border-light-on-background dark:border-dark-outline flex items-center justify-center hover:bg-pop-yellow hover:text-light-on-background shrink-0 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <div
                ref={tabStripRef}
                onPointerDown={handleTabPointerDown}
                onPointerMove={handleTabPointerMove}
                onPointerUp={handleTabPointerEnd}
                onPointerCancel={handleTabPointerEnd}
                className="flex-1 flex items-center gap-1.5 overflow-x-auto touch-none select-none py-0.5"
              >
                {panelOptions.map((opt, idx) => {
                  const active = opt.id === activeOptionId;
                  const accent = opt.accentClass || (idx % 2 === 0 ? "bg-pop-yellow" : "bg-pop-pink");
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      data-persona-tab={opt.id}
                      onClick={() => navigateOption(opt.id)}
                      className={`px-2.5 py-1.5 -skew-x-6 rounded-sm border-2 font-label text-[10px] sm:text-[11px] uppercase font-bold whitespace-nowrap transition-all cursor-pointer shrink-0 ${
                        active
                          ? `${accent} text-light-on-background border-light-on-background pop-shadow-sm scale-[1.03]`
                          : "bg-light-surface-container-low dark:bg-dark-surface-container border-light-outline-variant/60 text-light-on-surface-variant dark:text-dark-on-surface-variant hover:border-light-on-background"
                      }`}
                    >
                      <span className="inline-block skew-x-6">{opt.label}</span>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                aria-label="Option suivante"
                onClick={() => {
                  if (activePanelIdx === -1) return;
                  navigateOption(panelOptions[(activePanelIdx + 1) % panelOptions.length].id);
                }}
                className="w-8 h-8 rounded-md border-2 border-light-on-background dark:border-dark-outline flex items-center justify-center hover:bg-pop-yellow hover:text-light-on-background shrink-0 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}

          <div key={activeOptionId} className={`${panelAnimClass} flex flex-col gap-4`}>
            {renderPanel ? renderPanel(activeOptionId) : null}
          </div>
        </div>
      )}
    </div>
  );
}
