import {
  Camera,
  Image as ImageIcon,
  Palette,
  Send,
  Share2,
  SlidersHorizontal,
  Trash2,
  Type,
  Wand2
} from "lucide-react";
import { useState } from "react";
import { PersonaOptionsModal, type PersonaOptionItem } from "../components/PersonaOptionsModal";
import { ARTWORK_CATALOG, FRAME_COLORS, resolveAvatarSrc } from "../constants/artwork";
import { useApp } from "../context/AppContext";
import { createSalon, createSticker, deleteSticker, sendSalonMessage } from "../services/firestoreService";
import { FIELD_LIMITS, type Sticker, type StickerShape } from "../types/models";
import { compressImageFileToDataUrl } from "../utils/device";

type StickerOptionId = "texte" | "style" | "image" | "partage";

const STICKER_PERSONA_OPTIONS: PersonaOptionItem[] = [
  {
    id: "texte",
    label: "TEXTE & ANGLE",
    hint: "Modifier le mot affiché et l'inclinaison du sticker",
    accentClass: "bg-pop-yellow",
    icon: Type
  },
  {
    id: "style",
    label: "CADRE & FORME",
    hint: "Choisir la couleur et la découpe (Cadre, Rond, Carré)",
    accentClass: "bg-pop-pink",
    icon: Palette
  },
  {
    id: "image",
    label: "IMAGE & PHOTO",
    hint: "Choisir une icône prédéfinie ou importer ta propre photo",
    accentClass: "bg-pop-yellow",
    icon: ImageIcon
  },
  {
    id: "partage",
    label: "VISIBILITÉ",
    hint: "Partager ce sticker dans le pack public",
    accentClass: "bg-pop-pink",
    icon: Share2
  }
];

export function StickersScreen() {
  const {
    user,
    profile,
    stickers,
    salons,
    activeSalonId,
    setActiveSalonId,
    setScreen,
    theme,
    showToast,
    triggerPopSound
  } = useApp();

  const [tag, setTag] = useState("POP 2026");
  const [frameClass, setFrameClass] = useState("bg-pop-pink");
  const [imgKey, setImgKey] = useState("victor");
  const [photoDataUrl, setPhotoDataUrl] = useState("");
  const [shape, setShape] = useState<StickerShape>("rounded");
  const [rotation, setRotation] = useState(-3);
  const [isPublic, setIsPublic] = useState(true);
  const [saving, setSaving] = useState(false);
  const [filterMode, setFilterMode] = useState<"all" | "mine">("all");

  const [personaOpen, setPersonaOpen] = useState(false);
  const [activeOption, setActiveOption] = useState<StickerOptionId | null>(null);

  const visibleStickers =
    filterMode === "mine" ? stickers.filter((s) => s.ownerId === user?.uid) : stickers;

  const handlePhotoUpload = async (file: File | undefined) => {
    if (!file) return;
    try {
      const dataUrl = await compressImageFileToDataUrl(file);
      setPhotoDataUrl(dataUrl);
      triggerPopSound("sticker");
      showToast("Photo prête pour ton sticker !");
    } catch {
      showToast("Format image non supporté.");
    }
  };

  const handleSaveSticker = async () => {
    if (!user || !profile || saving) return;
    setSaving(true);
    try {
      await createSticker(user.uid, profile.displayName, {
        tag: tag.trim() || "POP",
        frameClass,
        imgKey,
        photoDataUrl,
        shape,
        rotation,
        isPublic
      });
      triggerPopSound("sticker");
      setPersonaOpen(false);
      setActiveOption(null);
      showToast("Sticker enregistré !");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Impossible d'enregistrer le sticker.");
    } finally {
      setSaving(false);
    }
  };

  const handleSendToActiveSalon = async (s: Sticker) => {
    if (!user || !profile) return;
    try {
      let targetId = activeSalonId || salons[0]?.id;
      if (!targetId) {
        targetId = await createSalon(user.uid, {
          name: "Mon espace perso",
          statusText: "Notes, audio & stickers",
          category: "direct",
          avatarKey: profile.avatarKey || "kris-mascot",
          memberNames: []
        });
        setActiveSalonId(targetId);
      }
      await sendSalonMessage(user.uid, targetId, profile.displayName, profile.avatarKey, {
        type: "sticker",
        text: s.tag,
        stickerTag: s.tag,
        stickerFrameClass: s.frameClass,
        stickerImgKey: s.imgKey,
        stickerPhotoDataUrl: s.photoDataUrl || "",
        readByOwner: true
      });
      triggerPopSound("sticker");
      showToast(`Sticker "${s.tag}" envoyé !`);
      setScreen("salon");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Envoi du sticker impossible.");
    }
  };

  const handleDeleteSticker = async (stickerId: string) => {
    try {
      await deleteSticker(stickerId);
      triggerPopSound("tap");
      showToast("Sticker supprimé.");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Suppression du sticker impossible.");
    }
  };

  const openOptions = (section?: StickerOptionId) => {
    triggerPopSound("tap");
    setActiveOption(section ?? null);
    setPersonaOpen(true);
  };

  return (
    <main className="flex-1 p-3.5 sm:p-5 md:p-8 max-w-6xl w-full mx-auto flex flex-col gap-5 sm:gap-6">
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3.5 pb-4 border-b-2 border-light-on-background dark:border-dark-outline-variant">
        <div>
          <h1 className="font-headline text-2xl md:text-3xl font-bold">Studio de Stickers</h1>
          <p className="font-label text-xs uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Atelier · {theme === "dark" ? "Nocturne" : "Diurne"}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => openOptions()}
            className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 -skew-x-6 rounded-sm bg-pop-yellow text-light-on-background border-2 border-light-on-background pop-shadow-sm hover:-translate-y-0.5 transition-all cursor-pointer"
          >
            <SlidersHorizontal className="w-4 h-4 skew-x-6" />
            <span className="skew-x-6 font-label text-xs uppercase font-bold">Options</span>
          </button>

          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSaveSticker()}
            className="flex-1 sm:flex-initial min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-md bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary border-2 border-light-on-background pop-shadow-sm hover:-translate-y-0.5 disabled:opacity-60 transition-all cursor-pointer"
          >
            <Wand2 className="w-4 h-4" />
            <span className="font-label text-xs uppercase font-semibold">
              {saving ? "Création..." : "Enregistrer"}
            </span>
          </button>
        </div>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-start">
        {/* Clean Live Preview + Persona Trigger Cards */}
        <section
          aria-label="Créateur de sticker"
          className="lg:col-span-5 rounded-xl border-2 border-light-on-background dark:border-dark-outline bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-4 sm:p-5 flex flex-col gap-4 pop-shadow"
        >
          <div className="py-5 flex items-center justify-center bg-light-surface-container-low dark:bg-dark-surface-container rounded-lg border-2 border-dashed border-light-outline-variant">
            <div
              style={{ transform: `rotate(${rotation}deg)` }}
              className={`w-56 p-3 ${frameClass} border-4 border-light-on-background pop-shadow flex flex-col items-center gap-2 transition-transform ${
                shape === "circle" ? "rounded-3xl" : shape === "badge" ? "rounded-none" : "rounded-lg"
              }`}
            >
              <div
                className={`w-full h-40 overflow-hidden border-2 border-light-on-background bg-white ${
                  shape === "circle" ? "rounded-full" : shape === "badge" ? "rounded-none" : "rounded-md"
                }`}
              >
                <img
                  src={resolveAvatarSrc(imgKey, photoDataUrl)}
                  alt="Aperçu"
                  className="w-full h-full object-cover"
                />
              </div>
              <span className="px-3 py-0.5 rounded-sm bg-white text-light-on-background border-2 border-light-on-background font-headline text-sm font-bold uppercase">
                {tag.trim() || "POP"}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {STICKER_PERSONA_OPTIONS.map((opt) => {
              const Icon = opt.icon;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => openOptions(opt.id as StickerOptionId)}
                  className="min-h-[44px] p-2.5 rounded-lg border-2 border-light-on-background dark:border-dark-outline bg-light-surface-container-low dark:bg-dark-surface-container hover:bg-pop-yellow hover:text-light-on-background flex items-center gap-2 text-left transition-colors cursor-pointer"
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="font-label text-[11px] uppercase font-bold truncate">
                    {opt.label}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Sticker Gallery */}
        <section aria-label="Galerie de stickers" className="lg:col-span-7 flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-headline text-xl font-bold tabular-nums">
              Pack ({visibleStickers.length})
            </h2>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setFilterMode("all")}
                className={`px-3 py-1.5 rounded-sm border-2 font-label text-xs uppercase cursor-pointer ${
                  filterMode === "all"
                    ? "bg-pop-yellow text-light-on-background border-light-on-background font-semibold"
                    : "border-light-outline-variant"
                }`}
              >
                Tous
              </button>
              <button
                type="button"
                onClick={() => setFilterMode("mine")}
                className={`px-3 py-1.5 rounded-sm border-2 font-label text-xs uppercase cursor-pointer ${
                  filterMode === "mine"
                    ? "bg-pop-yellow text-light-on-background border-light-on-background font-semibold"
                    : "border-light-outline-variant"
                }`}
              >
                Mes stickers
              </button>
            </div>
          </div>

          {visibleStickers.length === 0 ? (
            <div className="rounded-xl p-10 bg-light-surface-container-lowest dark:bg-dark-surface-container-low border-2 border-dashed border-light-on-background text-center">
              <p className="font-body text-sm text-light-on-surface-variant">
                Aucun sticker pour le moment. Crée le tien à gauche.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
              {visibleStickers.map((st) => (
                <div
                  key={st.id}
                  className={`rounded-lg p-3 ${st.frameClass} border-2 border-light-on-background pop-shadow-sm flex flex-col items-center gap-2`}
                >
                  <div
                    style={{ transform: `rotate(${st.rotation}deg)` }}
                    className={`w-full h-32 overflow-hidden border-2 border-light-on-background bg-white ${
                      st.shape === "circle" ? "rounded-full" : st.shape === "badge" ? "rounded-none" : "rounded-md"
                    }`}
                  >
                    <img
                      src={resolveAvatarSrc(st.imgKey, st.photoDataUrl)}
                      alt={st.tag}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <span className="px-2.5 py-0.5 rounded-sm bg-white text-light-on-background border border-light-on-background font-label text-xs uppercase font-bold truncate max-w-full">
                    {st.tag}
                  </span>
                  <div className="w-full flex items-center gap-1.5 pt-1">
                    <button
                      type="button"
                      onClick={() => void handleSendToActiveSalon(st)}
                      className="flex-1 min-h-[38px] py-1.5 px-2 rounded-sm bg-white text-light-on-background border border-light-on-background font-label text-[11px] uppercase font-semibold inline-flex items-center justify-center gap-1 hover:bg-pop-yellow cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Salon</span>
                    </button>
                    {st.ownerId === user?.uid && (
                      <button
                        type="button"
                        aria-label="Supprimer"
                        onClick={() => void handleDeleteSticker(st.id)}
                        className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-sm bg-white text-light-error border border-light-on-background hover:bg-light-error-container cursor-pointer"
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

      {/* Persona 3 Reload Sticker Customization Options Menu */}
      <PersonaOptionsModal
        open={personaOpen}
        onClose={() => {
          setPersonaOpen(false);
          setActiveOption(null);
        }}
        badgeLabel="Studio Stickers"
        title="Options de création du sticker"
        options={STICKER_PERSONA_OPTIONS}
        activeOptionId={activeOption}
        onSelectOption={(id) => {
          triggerPopSound("sticker");
          setActiveOption(id as StickerOptionId);
        }}
        onBackToMenu={() => setActiveOption(null)}
        footerAction={
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSaveSticker()}
            className="min-h-[40px] px-4 py-1.5 rounded-md bg-light-primary text-light-on-primary border-2 border-light-on-background font-label text-xs uppercase font-bold disabled:opacity-60 cursor-pointer"
          >
            {saving ? "..." : "Enregistrer"}
          </button>
        }
        renderPanel={(panelId) => {
          if (panelId === "texte") {
            return (
              <div className="flex flex-col gap-4">
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="stickerTagInput" className="font-label text-xs uppercase text-light-on-surface-variant">
                    Texte du sticker
                  </label>
                  <input
                    id="stickerTagInput"
                    type="text"
                    maxLength={FIELD_LIMITS.stickerTagMax}
                    value={tag}
                    onChange={(e) => setTag(e.target.value)}
                    placeholder="Texte du sticker..."
                    className="w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border-2 border-light-on-background text-sm outline-none"
                  />
                </div>

                <div className="flex items-center gap-3">
                  <span className="font-label text-xs uppercase text-light-on-surface-variant shrink-0">
                    Angle {rotation}°
                  </span>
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
            );
          }

          if (panelId === "style") {
            return (
              <div className="flex flex-col gap-4">
                <div className="flex flex-col gap-2">
                  <span className="font-label text-xs uppercase text-light-on-surface-variant">
                    Couleur du cadre
                  </span>
                  <div className="flex items-center gap-2.5">
                    {FRAME_COLORS.map((c) => (
                      <button
                        key={c.className}
                        type="button"
                        aria-label={c.label}
                        onClick={() => setFrameClass(c.className)}
                        className={`w-10 h-10 rounded-md ${c.className} border-2 border-light-on-background cursor-pointer transition-transform ${
                          frameClass === c.className ? "scale-110 ring-2 ring-light-primary" : ""
                        }`}
                      />
                    ))}
                  </div>
                </div>

                <div className="flex flex-col gap-2">
                  <span className="font-label text-xs uppercase text-light-on-surface-variant">
                    Forme
                  </span>
                  <div className="grid grid-cols-3 gap-2">
                    {(["rounded", "circle", "badge"] as StickerShape[]).map((sh) => (
                      <button
                        key={sh}
                        type="button"
                        onClick={() => setShape(sh)}
                        className={`min-h-[42px] py-1.5 px-2.5 rounded-md border-2 font-label text-xs uppercase cursor-pointer ${
                          shape === sh
                            ? "bg-pop-yellow text-light-on-background border-light-on-background font-bold"
                            : "border-light-outline-variant"
                        }`}
                      >
                        {sh === "rounded" ? "Cadre" : sh === "circle" ? "Rond" : "Carré"}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            );
          }

          if (panelId === "image") {
            return (
              <div className="flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-label text-xs uppercase text-light-on-surface-variant">
                    Icône prédéfinie ou photo perso
                  </span>
                  {photoDataUrl && (
                    <button
                      type="button"
                      onClick={() => setPhotoDataUrl("")}
                      className="font-label text-[11px] uppercase text-light-error cursor-pointer"
                    >
                      Retirer photo
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-4 sm:grid-cols-5 gap-2.5">
                  {ARTWORK_CATALOG.map((item) => (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => {
                        setImgKey(item.key);
                        setPhotoDataUrl("");
                      }}
                      title={item.label}
                      className={`p-0.5 rounded-md border-2 bg-white cursor-pointer ${
                        imgKey === item.key && !photoDataUrl
                          ? "border-light-primary ring-2 ring-pop-yellow"
                          : "border-light-on-background/40"
                      }`}
                    >
                      <img src={item.src} alt={item.label} className="w-full h-14 object-cover rounded-sm" />
                    </button>
                  ))}
                  <label
                    title="Importer ma propre photo"
                    className={`p-0.5 rounded-md border-2 border-dashed flex flex-col items-center justify-center gap-1 min-h-[60px] cursor-pointer ${
                      photoDataUrl
                        ? "border-light-primary ring-2 ring-pop-yellow bg-pop-yellow/20"
                        : "border-light-on-background/60 bg-light-surface-container-low dark:bg-dark-surface-container"
                    }`}
                  >
                    {photoDataUrl ? (
                      <img src={photoDataUrl} alt="Photo sticker" className="w-full h-14 object-cover rounded-sm" />
                    ) : (
                      <>
                        <Camera className="w-5 h-5" />
                        <span className="font-label text-[9px] uppercase font-bold">Photo</span>
                      </>
                    )}
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        void handlePhotoUpload(e.target.files?.[0]);
                        e.target.value = "";
                      }}
                    />
                  </label>
                </div>
              </div>
            );
          }

          return (
            <label className="p-4 rounded-lg border-2 border-light-on-background bg-light-surface-container-low dark:bg-dark-surface-container flex items-center justify-between gap-3 cursor-pointer">
              <div>
                <div className="font-title text-sm font-bold">Pack public</div>
                <div className="font-body text-xs text-light-on-surface-variant">
                  Rendre ce sticker utilisable par toute la communauté
                </div>
              </div>
              <input
                type="checkbox"
                checked={isPublic}
                onChange={(e) => setIsPublic(e.target.checked)}
                className="w-5 h-5 accent-light-primary"
              />
            </label>
          );
        }}
      />
    </main>
  );
}
