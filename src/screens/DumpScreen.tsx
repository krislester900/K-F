import { Camera, Music, Sparkles, StickyNote, Trash2, Zap } from "lucide-react";
import { useState } from "react";
import { ARTWORK_CATALOG, FRAME_COLORS, getArtworkSrc } from "../constants/artwork";
import { useApp } from "../context/AppContext";
import { createDump, deleteDump, toggleDumpLike } from "../services/firestoreService";
import { FIELD_LIMITS, type DumpKind } from "../types/models";

const KIND_LABELS: { id: DumpKind; label: string; icon: typeof StickyNote }[] = [
  { id: "note", label: "Note", icon: StickyNote },
  { id: "photo", label: "Visuel", icon: Camera },
  { id: "mood", label: "Humeur", icon: Sparkles },
  { id: "track", label: "Son", icon: Music }
];

export function DumpScreen() {
  const {
    user,
    profile,
    settings,
    dumps,
    likedDumpIds,
    setLikedDumpIds,
    theme,
    showToast,
    triggerPopSound
  } = useApp();

  const [filter, setFilter] = useState<"all" | DumpKind>("all");
  const [text, setText] = useState("");
  const [kind, setKind] = useState<DumpKind>("note");
  const [mediaKey, setMediaKey] = useState("");
  const [accentClass, setAccentClass] = useState("bg-pop-yellow");
  const [posting, setPosting] = useState(false);

  const filteredDumps = filter === "all" ? dumps : dumps.filter((d) => d.kind === filter);
  const uniqueAuthors = Array.from(
    new Map(dumps.map((d) => [d.ownerId, { name: d.authorName, avatarKey: d.authorAvatarKey }])).values()
  );

  const handlePublish = async () => {
    if (!user || !profile || !text.trim() || posting) return;
    setPosting(true);
    try {
      await createDump(user.uid, profile, {
        kind,
        text: text.trim(),
        mediaKey,
        accentClass
      });
      setText("");
      setMediaKey("");
      triggerPopSound("send");
      if (settings?.dumpNotifs ?? true) {
        showToast("Ton dump vient de tomber sur le mur !");
      }
    } finally {
      setPosting(false);
    }
  };

  const handleToggleLike = async (dumpId: string) => {
    if (!user) return;
    const currentlyLiked = likedDumpIds.has(dumpId);
    setLikedDumpIds((prev) => {
      const next = new Set(prev);
      if (currentlyLiked) next.delete(dumpId);
      else next.add(dumpId);
      return next;
    });
    triggerPopSound("like");
    await toggleDumpLike(user.uid, dumpId, currentlyLiked);
  };

  const handleDelete = async (dumpId: string) => {
    await deleteDump(dumpId);
    triggerPopSound("tap");
    showToast("Dump supprimé.");
  };

  return (
    <main className="flex-1 p-5 md:p-8 max-w-6xl w-full mx-auto flex flex-col gap-6">
      {/* Header */}
      <header className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b-2 border-light-on-background dark:border-dark-outline-variant">
        <div>
          <h1 className="font-headline text-2xl md:text-3xl font-bold">Dump &amp; Statuts</h1>
          <p className="font-label text-xs uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Mur éphémère Pop Street · {theme === "dark" ? "Nocturne" : "Diurne"}
          </p>
        </div>

        <nav aria-label="Filtres dump" className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setFilter("all")}
            className={`px-3 py-1.5 rounded-sm border-2 font-label text-xs uppercase cursor-pointer ${
              filter === "all"
                ? "bg-pop-yellow text-light-on-background border-light-on-background font-semibold"
                : "bg-light-surface-container-lowest dark:bg-dark-surface-container-low border-light-outline-variant dark:border-dark-outline-variant"
            }`}
          >
            Tout
          </button>
          {KIND_LABELS.map((k) => (
            <button
              key={k.id}
              type="button"
              onClick={() => setFilter(k.id)}
              className={`px-3 py-1.5 rounded-sm border-2 font-label text-xs uppercase cursor-pointer ${
                filter === k.id
                  ? "bg-pop-yellow text-light-on-background border-light-on-background font-semibold"
                  : "bg-light-surface-container-lowest dark:bg-dark-surface-container-low border-light-outline-variant dark:border-dark-outline-variant"
              }`}
            >
              {k.label}
            </button>
          ))}
        </nav>
      </header>

      {/* Active Status Strip */}
      <section
        aria-label="Statuts actifs"
        className="rounded-lg border-2 border-light-on-background dark:border-dark-outline bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-4 flex flex-col gap-3"
      >
        <div className="flex items-center justify-between">
          <span className="font-label text-xs uppercase font-semibold">Statuts en direct · 24h</span>
          <span className="font-label text-xs uppercase text-light-secondary dark:text-dark-secondary tabular-nums">
            {uniqueAuthors.length} créateur{uniqueAuthors.length > 1 ? "s" : ""} actif{uniqueAuthors.length > 1 ? "s" : ""}
          </span>
        </div>

        <div className="flex items-center gap-4 overflow-x-auto pb-1">
          <div className="flex flex-col items-center gap-1 shrink-0">
            <div className="w-14 h-14 rounded-lg border-2 border-light-on-background bg-pop-pink overflow-hidden p-0.5">
              <img
                src={getArtworkSrc(profile?.avatarKey)}
                alt="Mon statut"
                className="w-full h-full object-cover rounded-sm"
              />
            </div>
            <span className="font-label text-[11px] truncate max-w-[68px]">Mon dump</span>
          </div>

          {uniqueAuthors.map((a, idx) => (
            <div key={`${a.name}-${idx}`} className="flex flex-col items-center gap-1 shrink-0">
              <div className="w-14 h-14 rounded-lg border-2 border-light-on-background bg-pop-yellow overflow-hidden p-0.5">
                <img
                  src={getArtworkSrc(a.avatarKey)}
                  alt={a.name}
                  className="w-full h-full object-cover rounded-sm"
                />
              </div>
              <span className="font-label text-[11px] truncate max-w-[68px]">{a.name}</span>
            </div>
          ))}
        </div>
      </section>

      {/* Quick Composer */}
      <section
        aria-label="Publier une humeur"
        className="rounded-lg border-2 border-light-on-background dark:border-dark-outline bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-5 pop-shadow flex flex-col gap-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {KIND_LABELS.map((k) => {
              const Icon = k.icon;
              return (
                <button
                  key={k.id}
                  type="button"
                  onClick={() => setKind(k.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm border-2 font-label text-xs uppercase cursor-pointer ${
                    kind === k.id
                      ? "bg-pop-pink text-light-on-background border-light-on-background font-semibold"
                      : "bg-light-surface-container-low dark:bg-dark-surface-container border-light-outline-variant dark:border-dark-outline-variant"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{k.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            {FRAME_COLORS.slice(0, 4).map((c) => (
              <button
                key={c.className}
                type="button"
                aria-label={c.label}
                onClick={() => setAccentClass(c.className)}
                className={`w-6 h-6 rounded-sm ${c.className} border-2 border-light-on-background cursor-pointer ${
                  accentClass === c.className ? "ring-2 ring-light-primary scale-110" : ""
                }`}
              />
            ))}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            maxLength={FIELD_LIMITS.dumpTextMax}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") void handlePublish();
            }}
            placeholder="Balance une humeur, un son ou un drop du jour..."
            className="flex-1 px-4 py-3 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border-2 border-light-on-background dark:border-dark-outline-variant focus:border-light-primary outline-none text-sm"
          />
          <button
            type="button"
            disabled={!text.trim() || posting}
            onClick={() => void handlePublish()}
            className="px-6 py-3 rounded-md bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary border-2 border-light-on-background pop-shadow-sm font-label text-xs uppercase font-semibold disabled:opacity-50 cursor-pointer"
          >
            {posting ? "Envoi..." : "Partager"}
          </button>
        </div>

        {/* Optional Visual Attachment */}
        <div className="flex items-center gap-2 overflow-x-auto pt-1">
          <span className="font-label text-[11px] uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0">
            Visuel :
          </span>
          <button
            type="button"
            onClick={() => setMediaKey("")}
            className={`px-2.5 py-1 rounded-sm border text-xs font-label uppercase shrink-0 cursor-pointer ${
              mediaKey === ""
                ? "bg-pop-yellow text-light-on-background border-light-on-background font-semibold"
                : "border-light-outline-variant dark:border-dark-outline-variant"
            }`}
          >
            Texte seul
          </button>
          {ARTWORK_CATALOG.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setMediaKey(item.key)}
              title={item.label}
              className={`w-10 h-10 rounded-sm overflow-hidden border-2 shrink-0 cursor-pointer ${
                mediaKey === item.key
                  ? "border-light-primary ring-2 ring-pop-yellow"
                  : "border-light-on-background/50"
              }`}
            >
              <img src={item.src} alt={item.label} className="w-full h-full object-cover" />
            </button>
          ))}
        </div>
      </section>

      {/* Dump Grid */}
      {filteredDumps.length === 0 ? (
        <div className="rounded-lg p-12 bg-light-surface-container-lowest dark:bg-dark-surface-container-low border-2 border-dashed border-light-on-background dark:border-dark-outline-variant text-center">
          <p className="font-body text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Aucun dump publié pour le moment. Lance le premier drop ci-dessus !
          </p>
        </div>
      ) : (
        <section aria-label="Flux des dumps" className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredDumps.map((d) => {
            const isLiked = likedDumpIds.has(d.id);
            const dateStr = d.createdAt?.toDate
              ? d.createdAt.toDate().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })
              : "À l'instant";
            return (
              <article
                key={d.id}
                className="rounded-lg border-2 border-light-on-background dark:border-dark-outline bg-light-surface-container-lowest dark:bg-dark-surface-container-low pop-shadow-sm overflow-hidden flex flex-col justify-between"
              >
                <div className={`px-4 py-2.5 ${d.accentClass} text-light-on-background border-b-2 border-light-on-background flex items-center justify-between gap-2`}>
                  <div className="flex items-center gap-2 min-w-0">
                    <img
                      src={getArtworkSrc(d.authorAvatarKey)}
                      alt={d.authorName}
                      className="w-7 h-7 rounded-sm object-cover border border-light-on-background shrink-0"
                    />
                    <span className="font-title font-bold text-xs truncate">{d.authorName}</span>
                  </div>
                  <span className="font-label text-[10px] uppercase font-semibold shrink-0 tabular-nums">
                    {d.kind} · {dateStr}
                  </span>
                </div>

                {d.mediaKey && (
                  <div className="w-full h-44 border-b-2 border-light-on-background overflow-hidden bg-light-surface-container">
                    <img
                      src={getArtworkSrc(d.mediaKey)}
                      alt={d.text}
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}

                <div className="p-4 flex-1 flex flex-col justify-between gap-4">
                  <p className="font-body text-sm leading-relaxed text-light-on-surface dark:text-dark-on-surface break-words">
                    {d.text}
                  </p>

                  <div className="flex items-center justify-between pt-2 border-t border-light-outline-variant/50 dark:border-dark-outline-variant">
                    <button
                      type="button"
                      onClick={() => void handleToggleLike(d.id)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm border-2 font-label text-xs font-semibold tabular-nums cursor-pointer transition-colors ${
                        isLiked
                          ? "bg-pop-yellow text-light-on-background border-light-on-background"
                          : "bg-light-surface-container-low dark:bg-dark-surface-container border-light-outline-variant dark:border-dark-outline-variant hover:border-light-on-background"
                      }`}
                    >
                      <Zap className="w-3.5 h-3.5" fill={isLiked ? "currentColor" : "none"} />
                      <span>{d.likesCount}</span>
                    </button>

                    {d.ownerId === user?.uid && (
                      <button
                        type="button"
                        aria-label="Supprimer ce dump"
                        onClick={() => void handleDelete(d.id)}
                        className="p-1.5 rounded-sm text-light-error hover:bg-light-error-container cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </section>
      )}
    </main>
  );
}
