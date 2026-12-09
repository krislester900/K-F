import { Send, Trash2, Wand2 } from "lucide-react";
import { useState } from "react";
import { ARTWORK_CATALOG, FRAME_COLORS, getArtworkSrc } from "../constants/artwork";
import { useApp } from "../context/AppContext";
import { createSticker, deleteSticker, sendSalonMessage } from "../services/firestoreService";
import { FIELD_LIMITS, type Sticker, type StickerShape } from "../types/models";

export function StickersScreen() {
  const {
    user,
    profile,
    stickers,
    salons,
    activeSalonId,
    setScreen,
    theme,
    showToast,
    triggerPopSound
  } = useApp();

  const [tag, setTag] = useState("POP 2026");
  const [frameClass, setFrameClass] = useState("bg-pop-pink");
  const [imgKey, setImgKey] = useState("victor");
  const [shape, setShape] = useState<StickerShape>("rounded");
  const [rotation, setRotation] = useState(-3);
  const [isPublic, setIsPublic] = useState(true);
  const [saving, setSaving] = useState(false);
  const [filterMode, setFilterMode] = useState<"all" | "mine">("all");

  const visibleStickers =
    filterMode === "mine" ? stickers.filter((s) => s.ownerId === user?.uid) : stickers;

  const handleSaveSticker = async () => {
    if (!user || !profile || saving) return;
    setSaving(true);
    try {
      await createSticker(user.uid, profile.displayName, {
        tag: tag.trim() || "POP",
        frameClass,
        imgKey,
        shape,
        rotation,
        isPublic
      });
      triggerPopSound("sticker");
      showToast("Nouveau sticker enregistré dans ton pack !");
    } finally {
      setSaving(false);
    }
  };

  const handleSendToActiveSalon = async (s: Sticker) => {
    if (!user || !profile) return;
    const targetId = activeSalonId || salons[0]?.id;
    if (!targetId) {
      showToast("Crée d'abord un salon pour envoyer ce sticker !");
      setScreen("contacts");
      return;
    }
    await sendSalonMessage(user.uid, targetId, profile.displayName, profile.avatarKey, {
      type: "sticker",
      text: s.tag,
      stickerTag: s.tag,
      stickerFrameClass: s.frameClass,
      stickerImgKey: s.imgKey,
      readByOwner: true
    });
    triggerPopSound("sticker");
    showToast(`Sticker "${s.tag}" envoyé !`);
    setScreen("salon");
  };

  const handleDeleteSticker = async (stickerId: string) => {
    await deleteSticker(stickerId);
    triggerPopSound("tap");
    showToast("Sticker retiré du pack.");
  };

  return (
    <main className="flex-1 p-5 md:p-8 max-w-6xl w-full mx-auto flex flex-col gap-6">
      <header className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b-2 border-light-on-background dark:border-dark-outline-variant">
        <div>
          <h1 className="font-headline text-2xl md:text-3xl font-bold">Studio de Stickers</h1>
          <p className="font-label text-xs uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Atelier créatif · {theme === "dark" ? "Nocturne" : "Diurne"}
          </p>
        </div>

        <button
          type="button"
          disabled={saving}
          onClick={() => void handleSaveSticker()}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary border-2 border-light-on-background dark:border-dark-outline pop-shadow-sm hover:-translate-y-0.5 disabled:opacity-60 transition-all cursor-pointer"
        >
          <Wand2 className="w-4 h-4" />
          <span className="font-label text-xs uppercase font-semibold">
            {saving ? "Création..." : "Enregistrer le sticker"}
          </span>
        </button>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Interactive Sticker Builder */}
        <section
          aria-label="Créateur de sticker"
          className="lg:col-span-5 rounded-lg border-2 border-light-on-background dark:border-dark-outline bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-6 flex flex-col gap-5 pop-shadow"
        >
          <div className="flex items-center justify-between">
            <span className="font-headline text-lg font-bold">Aperçu en direct</span>
            <span className="px-2.5 py-0.5 rounded-sm bg-pop-yellow text-light-on-background border border-light-on-background font-label text-[11px] uppercase font-semibold">
              Pack Web
            </span>
          </div>

          <div className="py-4 flex items-center justify-center bg-light-surface-container-low dark:bg-dark-surface-container rounded-md border-2 border-dashed border-light-outline-variant dark:border-dark-outline-variant">
            <div
              style={{ transform: `rotate(${rotation}deg)` }}
              className={`w-60 p-3.5 ${frameClass} border-4 border-light-on-background pop-shadow flex flex-col items-center gap-2.5 transition-transform ${
                shape === "circle" ? "rounded-3xl" : shape === "badge" ? "rounded-none" : "rounded-lg"
              }`}
            >
              <div
                className={`w-full h-44 overflow-hidden border-2 border-light-on-background bg-light-surface-container-lowest ${
                  shape === "circle" ? "rounded-full" : shape === "badge" ? "rounded-none" : "rounded-md"
                }`}
              >
                <img
                  src={getArtworkSrc(imgKey)}
                  alt="Aperçu du sticker"
                  className="w-full h-full object-cover"
                />
              </div>
              <span className="px-3.5 py-0.5 rounded-sm bg-light-surface-container-lowest text-light-on-background border-2 border-light-on-background font-headline text-base font-bold uppercase tracking-wide">
                {tag.trim() || "POP"}
              </span>
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="tagInput" className="font-label text-xs uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Texte du badge ({tag.length}/{FIELD_LIMITS.stickerTagMax})
            </label>
            <input
              id="tagInput"
              type="text"
              maxLength={FIELD_LIMITS.stickerTagMax}
              value={tag}
              onChange={(e) => setTag(e.target.value)}
              placeholder="Texte du badge (ex: POP)"
              className="w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border-2 border-light-on-background dark:border-dark-outline-variant focus:border-light-primary outline-none text-sm"
            />
          </div>

          <div className="flex flex-col gap-2">
            <span className="font-label text-xs uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Couleur du cadre
            </span>
            <div className="flex items-center gap-3">
              {FRAME_COLORS.map((c) => (
                <button
                  key={c.className}
                  type="button"
                  aria-label={c.label}
                  onClick={() => {
                    triggerPopSound("tap");
                    setFrameClass(c.className);
                  }}
                  className={`w-9 h-9 rounded-md ${c.className} border-2 border-light-on-background cursor-pointer transition-transform ${
                    frameClass === c.className ? "scale-110 ring-2 ring-light-primary" : ""
                  }`}
                />
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <span className="font-label text-xs uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Forme
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {(["rounded", "circle", "badge"] as StickerShape[]).map((sh) => (
                  <button
                    key={sh}
                    type="button"
                    onClick={() => setShape(sh)}
                    className={`py-1.5 px-2 rounded-sm border-2 font-label text-[11px] uppercase cursor-pointer ${
                      shape === sh
                        ? "bg-pop-yellow text-light-on-background border-light-on-background font-semibold"
                        : "bg-light-surface-container-low dark:bg-dark-surface-container border-light-outline-variant dark:border-dark-outline-variant"
                    }`}
                  >
                    {sh === "rounded" ? "Cadre" : sh === "circle" ? "Rond" : "Carré"}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <span className="font-label text-xs uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Inclinaison
                </span>
                <span className="font-label text-xs tabular-nums">{rotation}°</span>
              </div>
              <input
                type="range"
                min={-15}
                max={15}
                value={rotation}
                onChange={(e) => setRotation(Number(e.target.value))}
                className="w-full accent-light-primary cursor-pointer"
              />
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <span className="font-label text-xs uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Illustration de base
            </span>
            <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
              {ARTWORK_CATALOG.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => {
                    triggerPopSound("tap");
                    setImgKey(item.key);
                  }}
                  title={item.label}
                  className={`p-1 rounded-md border-2 bg-light-surface-container-lowest cursor-pointer ${
                    imgKey === item.key
                      ? "border-light-primary ring-2 ring-pop-yellow"
                      : "border-light-on-background/60"
                  }`}
                >
                  <img src={item.src} alt={item.label} className="w-full h-12 object-cover rounded-sm" />
                </button>
              ))}
            </div>
          </div>

          <label className="flex items-center justify-between pt-2 border-t border-light-outline-variant/60 dark:border-dark-outline-variant cursor-pointer">
            <span className="font-body text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Partager dans le pack communautaire kris&amp;her
            </span>
            <input
              type="checkbox"
              checked={isPublic}
              onChange={(e) => setIsPublic(e.target.checked)}
              className="w-4 h-4 accent-light-primary"
            />
          </label>
        </section>

        {/* Saved Sticker Pack Gallery */}
        <section aria-label="Galerie de stickers" className="lg:col-span-7 flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-headline text-xl font-bold">Ton pack kris&amp;her</h2>
              <span className="font-label text-xs uppercase text-light-tertiary dark:text-dark-tertiary tabular-nums">
                {visibleStickers.length} sticker{visibleStickers.length > 1 ? "s" : ""} prêt{visibleStickers.length > 1 ? "s" : ""}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setFilterMode("all")}
                className={`px-3 py-1.5 rounded-sm border-2 font-label text-xs uppercase cursor-pointer ${
                  filterMode === "all"
                    ? "bg-pop-yellow text-light-on-background border-light-on-background font-semibold"
                    : "bg-light-surface-container-lowest dark:bg-dark-surface-container-low border-light-outline-variant dark:border-dark-outline-variant"
                }`}
              >
                Tout le pack
              </button>
              <button
                type="button"
                onClick={() => setFilterMode("mine")}
                className={`px-3 py-1.5 rounded-sm border-2 font-label text-xs uppercase cursor-pointer ${
                  filterMode === "mine"
                    ? "bg-pop-yellow text-light-on-background border-light-on-background font-semibold"
                    : "bg-light-surface-container-lowest dark:bg-dark-surface-container-low border-light-outline-variant dark:border-dark-outline-variant"
                }`}
              >
                Mes créations
              </button>
            </div>
          </div>

          {visibleStickers.length === 0 ? (
            <div className="rounded-lg p-10 bg-light-surface-container-lowest dark:bg-dark-surface-container-low border-2 border-dashed border-light-on-background dark:border-dark-outline-variant text-center flex flex-col items-center gap-2">
              <p className="font-body text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Aucun sticker enregistré pour le moment. Crée le premier à gauche !
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
              {visibleStickers.map((st) => (
                <div
                  key={st.id}
                  className={`rounded-lg p-3 ${st.frameClass} border-2 border-light-on-background pop-shadow-sm flex flex-col items-center gap-2.5`}
                >
                  <div
                    style={{ transform: `rotate(${st.rotation}deg)` }}
                    className={`w-full h-36 overflow-hidden border-2 border-light-on-background bg-light-surface-container-lowest ${
                      st.shape === "circle" ? "rounded-full" : st.shape === "badge" ? "rounded-none" : "rounded-md"
                    }`}
                  >
                    <img src={getArtworkSrc(st.imgKey)} alt={st.tag} className="w-full h-full object-cover" />
                  </div>
                  <span className="px-2.5 py-0.5 rounded-sm bg-light-surface-container-lowest text-light-on-background border border-light-on-background font-label text-xs uppercase font-bold truncate max-w-full">
                    {st.tag}
                  </span>
                  <div className="w-full flex items-center gap-1.5 pt-1">
                    <button
                      type="button"
                      onClick={() => void handleSendToActiveSalon(st)}
                      className="flex-1 py-1.5 px-2 rounded-sm bg-light-surface-container-lowest text-light-on-background border border-light-on-background font-label text-[11px] uppercase font-semibold inline-flex items-center justify-center gap-1 hover:bg-pop-yellow cursor-pointer"
                    >
                      <Send className="w-3 h-3" />
                      <span>Salon</span>
                    </button>
                    {st.ownerId === user?.uid && (
                      <button
                        type="button"
                        aria-label="Supprimer ce sticker"
                        onClick={() => void handleDeleteSticker(st.id)}
                        className="p-1.5 rounded-sm bg-light-surface-container-lowest text-light-error border border-light-on-background hover:bg-light-error-container cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
