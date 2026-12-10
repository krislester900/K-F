import {
  Camera,
  MessageSquare,
  Music,
  Phone,
  Plus,
  Search,
  Star,
  Trash2,
  UserPlus,
  Users,
  Video,
  X
} from "lucide-react";
import { useState } from "react";
import { YoutubeSongPicker } from "../components/YoutubeSongPicker";
import { ARTWORK_CATALOG, resolveAvatarSrc } from "../constants/artwork";
import { useApp } from "../context/AppContext";
import {
  createContact,
  createSalon,
  removeContact,
  toggleContactFavorite
} from "../services/firestoreService";
import { FIELD_LIMITS, type Contact, type PersonBubbleProfile, type UserProfile } from "../types/models";
import { compressImageFileToDataUrl } from "../utils/device";
import { MUSIC_PRESETS, type ThoughtMusicPreset } from "../utils/musicPlayer";
import { toCanonicalYoutubeUrl } from "../utils/youtube";

export function ContactsScreen() {
  const {
    user,
    contacts,
    salons,
    communityUsers,
    setActiveSalonId,
    requestCall,
    setSelectedBubblePerson,
    setScreen,
    theme,
    showToast,
    triggerPopSound
  } = useApp();

  const [searchTerm, setSearchTerm] = useState("");
  const [filterMode, setFilterMode] = useState<"all" | "online" | "favorites">("all");

  // Modal states (keeps main directory airy & uncluttered)
  const [showAddModal, setShowAddModal] = useState(false);
  const [newName, setNewName] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [newAvatarKey, setNewAvatarKey] = useState("kris-mascot");
  const [newPhotoDataUrl, setNewPhotoDataUrl] = useState("");
  const [newNote, setNewNote] = useState("");
  const [newThoughtText, setNewThoughtText] = useState("");
  const [newMusicPreset, setNewMusicPreset] = useState<ThoughtMusicPreset>("none");
  const [newMusicUrl, setNewMusicUrl] = useState("");
  const [newMusicTitle, setNewMusicTitle] = useState("");
  const [addingContact, setAddingContact] = useState(false);

  const [showGroupModal, setShowGroupModal] = useState(false);
  const [groupName, setGroupName] = useState("");
  const [groupAvatarKey, setGroupAvatarKey] = useState("street-crew");
  const [groupPhotoDataUrl, setGroupPhotoDataUrl] = useState("");
  const [selectedMembers, setSelectedMembers] = useState<string[]>([]);
  const [creatingGroup, setCreatingGroup] = useState(false);

  const filteredContacts = contacts.filter((c) => {
    const q = searchTerm.trim().toLowerCase();
    const matchesSearch =
      !q ||
      c.name.toLowerCase().includes(q) ||
      c.phone.toLowerCase().includes(q) ||
      c.note.toLowerCase().includes(q);
    if (!matchesSearch) return false;
    if (filterMode === "online") return c.online;
    if (filterMode === "favorites") return c.favorite;
    return true;
  });

  const otherCommunityUsers = communityUsers.filter((u) => u.uid !== user?.uid);

  const handlePhotoUpload = async (file: File | undefined) => {
    if (!file) return;
    try {
      const dataUrl = await compressImageFileToDataUrl(file);
      setNewPhotoDataUrl(dataUrl);
      triggerPopSound("tap");
    } catch {
      showToast("Impossible de lire cette image.");
    }
  };

  const handleAddContact = async () => {
    if (!user || addingContact) return;
    if (newPhone.trim().length < 3) {
      showToast("Entre un numéro ou identifiant (min. 3 caractères).");
      return;
    }
    setAddingContact(true);
    try {
      const displayName = newName.trim() || newPhone.trim();
      const presetMeta = MUSIC_PRESETS.find((m) => m.id === newMusicPreset);
      let finalUrl = "";
      let finalTitle = newMusicTitle.trim();

      if (newMusicPreset === "youtube") {
        const canonical = toCanonicalYoutubeUrl(newMusicUrl);
        if (!canonical) {
          showToast("Choisis une musique YouTube dans la recherche.");
          setAddingContact(false);
          return;
        }
        finalUrl = canonical;
        finalTitle = finalTitle || "Son YouTube";
      } else if (newMusicPreset !== "none") {
        finalTitle = finalTitle || presetMeta?.defaultTitle || "";
      } else {
        finalTitle = "";
      }

      await createContact(user.uid, {
        name: displayName,
        phone: newPhone.trim(),
        avatarKey: newAvatarKey,
        photoDataUrl: newPhotoDataUrl,
        online: true,
        note: newNote.trim(),
        thoughtText: newThoughtText.trim(),
        thoughtMusicPreset: newMusicPreset,
        thoughtMusicTitle: finalTitle,
        thoughtMusicUrl: finalUrl
      });
      setNewName("");
      setNewPhone("");
      setNewNote("");
      setNewPhotoDataUrl("");
      setNewThoughtText("");
      setNewMusicPreset("none");
      setNewMusicUrl("");
      setNewMusicTitle("");
      setShowAddModal(false);
      triggerPopSound("sticker");
      showToast(`${displayName} ajouté !`);
    } finally {
      setAddingContact(false);
    }
  };

  const handleStartDirectChat = async (name: string, avatarKey: string, statusText: string) => {
    if (!user) return;
    const existing = salons.find(
      (s) => s.category === "direct" && s.name.toLowerCase() === name.toLowerCase()
    );
    if (existing) {
      setActiveSalonId(existing.id);
      triggerPopSound("tap");
      setScreen("salon");
      return;
    }
    const salonId = await createSalon(user.uid, {
      name,
      statusText,
      category: "direct",
      avatarKey,
      memberNames: [name]
    });
    setActiveSalonId(salonId);
    triggerPopSound("send");
    showToast(`Salon ouvert avec ${name}`);
    setScreen("salon");
  };

  const openBubbleForContact = (c: Contact) => {
    const matchedSalon = salons.find(
      (s) => s.name.toLowerCase() === c.name.toLowerCase() || s.memberNames.includes(c.name)
    );
    const bubble: PersonBubbleProfile = {
      id: `contact-${c.id}`,
      name: c.name,
      subtitle: c.note || (c.online ? "En ligne" : "Hors ligne"),
      avatarKey: c.avatarKey,
      photoDataUrl: c.photoDataUrl,
      online: c.online,
      hasChat: Boolean(matchedSalon),
      thoughtText: c.thoughtText || "",
      thoughtMusicTitle: c.thoughtMusicTitle || "",
      thoughtMusicPreset: c.thoughtMusicPreset || "none",
      thoughtMusicUrl: c.thoughtMusicUrl || "",
      contactId: c.id,
      salonId: matchedSalon?.id
    };
    triggerPopSound("tap");
    setSelectedBubblePerson(bubble);
  };

  const openBubbleForCommunityUser = (u: UserProfile) => {
    const matchedSalon = salons.find(
      (s) => s.name.toLowerCase() === u.displayName.toLowerCase() || s.memberNames.includes(u.displayName)
    );
    const bubble: PersonBubbleProfile = {
      id: `user-${u.uid}`,
      name: u.displayName,
      subtitle: u.moodTag || "Membre",
      avatarKey: u.avatarKey,
      photoDataUrl: u.photoDataUrl,
      online: true,
      hasChat: Boolean(matchedSalon),
      thoughtText: u.thoughtText || "",
      thoughtMusicTitle: u.thoughtMusicTitle || "",
      thoughtMusicPreset: u.thoughtMusicPreset || "none",
      thoughtMusicUrl: u.thoughtMusicUrl || "",
      salonId: matchedSalon?.id
    };
    triggerPopSound("tap");
    setSelectedBubblePerson(bubble);
  };

  const toggleGroupMember = (name: string) => {
    setSelectedMembers((prev) =>
      prev.includes(name) ? prev.filter((item) => item !== name) : [...prev, name]
    );
  };

  const handleGroupPhotoUpload = async (file: File | undefined) => {
    if (!file) return;
    try {
      const dataUrl = await compressImageFileToDataUrl(file);
      setGroupPhotoDataUrl(dataUrl);
      triggerPopSound("tap");
    } catch {
      showToast("Impossible de lire cette image.");
    }
  };

  const handleCreateGroup = async () => {
    if (!user || !groupName.trim() || creatingGroup) return;
    setCreatingGroup(true);
    try {
      const members = selectedMembers;
      const salonId = await createSalon(user.uid, {
        name: groupName.trim(),
        statusText: `${Math.max(1, members.length)} membre${members.length > 1 ? "s" : ""}`,
        category: "group",
        avatarKey: groupAvatarKey,
        photoDataUrl: groupPhotoDataUrl,
        memberNames: members
      });
      setActiveSalonId(salonId);
      setShowGroupModal(false);
      setGroupName("");
      setSelectedMembers([]);
      setGroupPhotoDataUrl("");
      triggerPopSound("sticker");
      showToast(`Groupe créé !`);
      setScreen("salon");
    } finally {
      setCreatingGroup(false);
    }
  };

  const candidateMembers = Array.from(
    new Set([
      ...contacts.map((c) => ({ name: c.name, avatarKey: c.avatarKey, photoDataUrl: c.photoDataUrl })),
      ...otherCommunityUsers.map((u) => ({
        name: u.displayName,
        avatarKey: u.avatarKey,
        photoDataUrl: u.photoDataUrl
      }))
    ].map((m) => JSON.stringify(m)))
  ).map((s) => JSON.parse(s) as { name: string; avatarKey: string; photoDataUrl?: string });

  return (
    <main className="flex-1 p-3.5 sm:p-5 md:p-8 max-w-6xl w-full mx-auto flex flex-col gap-5 sm:gap-6">
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3.5 pb-4 border-b-2 border-light-on-background dark:border-dark-outline-variant">
        <div>
          <h1 className="font-headline text-2xl md:text-3xl font-bold">Contacts &amp; Groupes</h1>
          <p className="font-label text-xs uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
            {contacts.length} contact{contacts.length > 1 ? "s" : ""} · {theme === "dark" ? "Nocturne" : "Diurne"}
          </p>
        </div>

        <div className="grid grid-cols-2 sm:flex sm:items-center gap-2">
          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 sm:px-4 py-2 rounded-md bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary border-2 border-light-on-background pop-shadow-sm font-label text-xs uppercase font-semibold hover:-translate-y-0.5 transition-transform cursor-pointer"
          >
            <UserPlus className="w-4 h-4 shrink-0" />
            <span className="truncate">Ajouter un ami</span>
          </button>
          <button
            type="button"
            onClick={() => setShowGroupModal(true)}
            className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 sm:px-4 py-2 rounded-md bg-pop-yellow text-light-on-background border-2 border-light-on-background pop-shadow-sm font-label text-xs uppercase font-semibold hover:-translate-y-0.5 transition-transform cursor-pointer"
          >
            <Users className="w-4 h-4 shrink-0" />
            <span className="truncate">Nouveau groupe</span>
          </button>
        </div>
      </header>

      {/* Search & Filter Toolbar */}
      <div className="flex flex-col sm:flex-row gap-3">
        <label className="flex-1 flex items-center gap-2 px-3.5 min-h-[44px] rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-low border-2 border-light-on-background dark:border-dark-outline">
          <Search className="w-4 h-4 text-light-on-surface-variant shrink-0" />
          <input
            type="search"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Rechercher..."
            className="w-full min-w-0 bg-transparent outline-none text-sm"
          />
        </label>

        <div className="grid grid-cols-3 sm:flex items-center gap-1.5">
          {(["all", "online", "favorites"] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setFilterMode(m)}
              className={`min-h-[44px] px-3 py-2 rounded-md border-2 font-label text-xs uppercase cursor-pointer ${
                filterMode === m
                  ? "bg-pop-yellow text-light-on-background border-light-on-background font-semibold"
                  : "bg-light-surface-container-lowest dark:bg-dark-surface-container-low border-light-outline-variant dark:border-dark-outline-variant"
              }`}
            >
              {m === "all" ? "Tous" : m === "online" ? "En ligne" : "Favoris"}
            </button>
          ))}
        </div>
      </div>

      {/* Contacts Directory */}
      {contacts.length === 0 ? (
        <div className="rounded-xl p-10 bg-light-surface-container-lowest dark:bg-dark-surface-container-low border-2 border-dashed border-light-on-background dark:border-dark-outline-variant text-center flex flex-col items-center gap-4">
          <p className="font-body text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-md">
            Aucun contact enregistré. Ajoute tes vrais amis pour discuter, voir leurs bulles de pensée et écouter leurs sons.
          </p>
          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-pop-yellow text-light-on-background border-2 border-light-on-background pop-shadow-sm font-label text-xs uppercase font-bold cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Ajouter un contact</span>
          </button>
        </div>
      ) : filteredContacts.length === 0 ? (
        <div className="rounded-lg p-6 bg-light-surface-container-lowest dark:bg-dark-surface-container-low border-2 border-light-outline-variant text-center font-body text-sm">
          Aucun résultat.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredContacts.map((c: Contact) => (
            <article
              key={c.id}
              className="rounded-lg p-3.5 sm:p-4 bg-light-surface-container-lowest dark:bg-dark-surface-container-low border-2 border-light-on-background dark:border-dark-outline pop-shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <button
                type="button"
                onClick={() => openBubbleForContact(c)}
                className="flex items-center gap-3 min-w-0 text-left w-full sm:flex-1 cursor-pointer group"
              >
                <div className="relative w-12 h-12 shrink-0 rounded-lg overflow-hidden border-2 border-light-on-background">
                  <img
                    src={resolveAvatarSrc(c.avatarKey, c.photoDataUrl)}
                    alt={c.name}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                  />
                  {c.online && (
                    <span className="absolute bottom-0.5 right-0.5 w-2.5 h-2.5 rounded-full bg-light-secondary border border-light-surface-container-lowest" />
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="font-title font-bold text-sm truncate flex items-center gap-1.5">
                    <span className="truncate">{c.name}</span>
                    {c.thoughtMusicPreset && c.thoughtMusicPreset !== "none" && (
                      <Music className="w-3.5 h-3.5 text-light-primary shrink-0" />
                    )}
                  </div>
                  <div className="font-body text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                    {c.thoughtText ? `« ${c.thoughtText} »` : c.note || c.phone}
                  </div>
                </div>
              </button>

              <div className="flex items-center justify-end sm:justify-start gap-1.5 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-light-outline-variant/40">
                <button
                  type="button"
                  aria-label={c.favorite ? "Retirer des favoris" : "Ajouter aux favoris"}
                  onClick={() => void toggleContactFavorite(c.id, !c.favorite)}
                  className={`min-w-[38px] min-h-[38px] flex items-center justify-center rounded-sm border cursor-pointer ${
                    c.favorite
                      ? "bg-pop-yellow text-light-on-background border-light-on-background"
                      : "border-light-outline-variant text-light-on-surface-variant hover:border-light-on-background"
                  }`}
                >
                  <Star className="w-4 h-4" fill={c.favorite ? "currentColor" : "none"} />
                </button>

                <button
                  type="button"
                  aria-label={`Appel audio avec ${c.name}`}
                  title="Appel audio"
                  onClick={() =>
                    void requestCall("audio", {
                      contactName: c.name,
                      avatarKey: c.avatarKey,
                      subtitle: c.online ? "En ligne" : "Hors ligne"
                    })
                  }
                  className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-sm bg-pop-yellow text-light-on-background border border-light-on-background hover:scale-105 transition-transform cursor-pointer"
                >
                  <Phone className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  aria-label={`Appel vidéo avec ${c.name}`}
                  title="Appel vidéo"
                  onClick={() =>
                    void requestCall("video", {
                      contactName: c.name,
                      avatarKey: c.avatarKey,
                      subtitle: c.online ? "En ligne" : "Hors ligne"
                    })
                  }
                  className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-sm bg-pop-pink text-light-on-background border border-light-on-background hover:scale-105 transition-transform cursor-pointer"
                >
                  <Video className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() =>
                    void handleStartDirectChat(
                      c.name,
                      c.avatarKey,
                      c.online ? "En ligne" : "Hors ligne"
                    )
                  }
                  className="flex-1 sm:flex-none min-h-[38px] px-3 py-1.5 rounded-sm bg-light-secondary-container text-light-on-background border border-light-on-background font-label text-[11px] uppercase font-semibold hover:bg-pop-yellow cursor-pointer"
                >
                  Discuter
                </button>

                <button
                  type="button"
                  aria-label="Supprimer ce contact"
                  onClick={() => void removeContact(c.id)}
                  className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-sm text-light-error hover:bg-light-error-container cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Real Community Users */}
      {otherCommunityUsers.length > 0 && (
        <section
          aria-label="Membres inscrits"
          className="rounded-lg border-2 border-light-on-background dark:border-dark-outline bg-light-surface-container-low dark:bg-dark-surface-container p-5 flex flex-col gap-3"
        >
          <span className="font-label text-xs uppercase font-semibold">
            Membres inscrits ({otherCommunityUsers.length})
          </span>
          <div className="flex flex-wrap gap-2.5">
            {otherCommunityUsers.map((u: UserProfile) => (
              <button
                key={u.uid}
                type="button"
                onClick={() => openBubbleForCommunityUser(u)}
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-low border-2 border-light-on-background text-xs font-title font-semibold hover:bg-pop-yellow hover:text-light-on-background cursor-pointer"
              >
                <img
                  src={resolveAvatarSrc(u.avatarKey, u.photoDataUrl)}
                  alt={u.displayName}
                  className="w-6 h-6 rounded-sm object-cover"
                />
                <span>{u.displayName}</span>
                <MessageSquare className="w-3.5 h-3.5" />
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Modal: Add Friend */}
      {showAddModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Ajouter un contact"
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setShowAddModal(false)}
        >
          <div
            className="max-w-md w-full rounded-t-2xl sm:rounded-xl border-2 border-light-on-background dark:border-dark-outline bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-4 sm:p-6 pop-shadow flex flex-col gap-4 max-h-[90dvh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-xl font-bold">Ajouter un ami</h2>
              <button
                type="button"
                aria-label="Fermer"
                onClick={() => setShowAddModal(false)}
                className="w-11 h-11 sm:w-8 sm:h-8 rounded-md border border-light-on-background flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Photo Upload + Preview */}
            <div className="flex items-center gap-3">
              <img
                src={resolveAvatarSrc(newAvatarKey, newPhotoDataUrl)}
                alt="Aperçu"
                className="w-14 h-14 rounded-lg object-cover border-2 border-light-on-background shrink-0"
              />
              <label className="inline-flex items-center gap-2 px-3 py-2 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border-2 border-light-on-background font-label text-xs uppercase font-semibold cursor-pointer">
                <Camera className="w-4 h-4" />
                <span>Photo de profil</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => void handlePhotoUpload(e.target.files?.[0])}
                />
              </label>
              {newPhotoDataUrl && (
                <button
                  type="button"
                  onClick={() => setNewPhotoDataUrl("")}
                  className="text-xs font-label uppercase text-light-error cursor-pointer"
                >
                  Retirer
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                maxLength={FIELD_LIMITS.contactNameMax}
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Prénom ou pseudo"
                className="px-3.5 py-2.5 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border-2 border-light-on-background text-sm outline-none"
              />
              <input
                type="text"
                maxLength={FIELD_LIMITS.phoneMax}
                value={newPhone}
                onChange={(e) => setNewPhone(e.target.value)}
                placeholder="Numéro ou @handle *"
                className="px-3.5 py-2.5 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border-2 border-light-on-background text-sm outline-none"
              />
            </div>

            <input
              type="text"
              maxLength={FIELD_LIMITS.contactNoteMax}
              value={newNote}
              onChange={(e) => setNewNote(e.target.value)}
              placeholder="Statut ou note courte (optionnel)"
              className="w-full px-3.5 py-2 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border-2 border-light-on-background text-sm outline-none"
            />

            <input
              type="text"
              maxLength={FIELD_LIMITS.thoughtTextMax}
              value={newThoughtText}
              onChange={(e) => setNewThoughtText(e.target.value)}
              placeholder="Bulle de pensée (optionnel)"
              className="w-full px-3.5 py-2 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border-2 border-light-on-background text-sm outline-none"
            />

            <div className="flex flex-wrap gap-1.5">
              {MUSIC_PRESETS.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setNewMusicPreset(m.id)}
                  className={`px-2.5 py-1 rounded-sm border text-[11px] font-label cursor-pointer ${
                    newMusicPreset === m.id
                      ? "bg-pop-yellow text-light-on-background border-light-on-background font-bold"
                      : "border-light-outline-variant"
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            {newMusicPreset === "youtube" && (
              <YoutubeSongPicker
                selectedUrl={newMusicUrl}
                selectedTitle={newMusicTitle}
                onSelectTrack={(track) => {
                  setNewMusicPreset("youtube");
                  setNewMusicUrl(track.watchUrl);
                  setNewMusicTitle(track.title);
                }}
                onClearTrack={() => {
                  setNewMusicUrl("");
                  setNewMusicTitle("");
                }}
              />
            )}

            <div className="flex items-center gap-2 overflow-x-auto pt-1">
              {ARTWORK_CATALOG.slice(0, 7).map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => {
                    setNewAvatarKey(item.key);
                    setNewPhotoDataUrl("");
                  }}
                  className={`w-9 h-9 rounded-sm overflow-hidden border-2 shrink-0 cursor-pointer ${
                    newAvatarKey === item.key && !newPhotoDataUrl
                      ? "border-light-primary ring-2 ring-pop-yellow"
                      : "border-light-on-background/40"
                  }`}
                >
                  <img src={item.src} alt={item.label} className="w-full h-full object-cover" />
                </button>
              ))}
            </div>

            <button
              type="button"
              disabled={newPhone.trim().length < 3 || addingContact}
              onClick={() => void handleAddContact()}
              className="w-full py-2.5 rounded-md bg-light-primary text-light-on-primary border-2 border-light-on-background font-label text-xs uppercase font-bold disabled:opacity-50 cursor-pointer"
            >
              {addingContact ? "Ajout..." : "Enregistrer le contact"}
            </button>
          </div>
        </div>
      )}

      {/* Modal: Create Group */}
      {showGroupModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Créer un groupe"
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setShowGroupModal(false)}
        >
          <div
            className="max-w-md w-full rounded-t-2xl sm:rounded-xl border-2 border-light-on-background dark:border-dark-outline bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-4 sm:p-6 pop-shadow flex flex-col gap-4 max-h-[90dvh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-xl font-bold">Nouveau groupe</h2>
              <button
                type="button"
                aria-label="Fermer"
                onClick={() => setShowGroupModal(false)}
                className="w-11 h-11 sm:w-8 sm:h-8 rounded-md border border-light-on-background flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <input
              type="text"
              maxLength={FIELD_LIMITS.salonNameMax}
              value={groupName}
              onChange={(e) => setGroupName(e.target.value)}
              placeholder="Nom du groupe..."
              className="w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border-2 border-light-on-background text-sm outline-none"
            />

            <div className="flex flex-col gap-2">
              <div className="flex items-center gap-2 overflow-x-auto">
                {ARTWORK_CATALOG.slice(0, 7).map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => {
                      setGroupAvatarKey(item.key);
                      setGroupPhotoDataUrl("");
                    }}
                    className={`w-9 h-9 rounded-md overflow-hidden border-2 shrink-0 cursor-pointer ${
                      groupAvatarKey === item.key && !groupPhotoDataUrl
                        ? "border-light-primary ring-2 ring-pop-yellow"
                        : "border-light-on-background/40"
                    }`}
                  >
                    <img src={item.src} alt={item.label} className="w-full h-full object-cover" />
                  </button>
                ))}
                <label className={`w-9 h-9 rounded-md border-2 border-dashed flex items-center justify-center shrink-0 cursor-pointer ${groupPhotoDataUrl ? "border-light-primary bg-pop-yellow/20" : "border-light-on-background/50 bg-light-surface-container-low"}`} title="Ajouter une photo de profil du groupe">
                  {groupPhotoDataUrl ? <img src={groupPhotoDataUrl} alt="Photo groupe" className="w-full h-full object-cover rounded-[6px]" /> : <Camera className="w-4 h-4" />}
                  <input type="file" accept="image/*" className="hidden" onChange={(e) => void handleGroupPhotoUpload(e.target.files?.[0])} />
                </label>
              </div>
              <p className="font-label text-[10px] uppercase text-light-on-surface-variant">Icône ou photo perso pour le groupe</p>
            </div>

            {candidateMembers.length > 0 && (
              <div className="max-h-48 overflow-y-auto flex flex-col gap-1.5">
                {candidateMembers.map((m) => {
                  const checked = selectedMembers.includes(m.name);
                  return (
                    <label
                      key={m.name}
                      className="p-2 rounded-md border border-light-outline-variant flex items-center justify-between cursor-pointer"
                    >
                      <div className="flex items-center gap-2">
                        <img
                          src={resolveAvatarSrc(m.avatarKey, m.photoDataUrl)}
                          alt={m.name}
                          className="w-7 h-7 rounded-sm object-cover border border-light-on-background"
                        />
                        <span className="font-title text-sm font-medium">{m.name}</span>
                      </div>
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleGroupMember(m.name)}
                        className="w-4 h-4 accent-light-primary"
                      />
                    </label>
                  );
                })}
              </div>
            )}

            <button
              type="button"
              disabled={!groupName.trim() || creatingGroup}
              onClick={() => void handleCreateGroup()}
              className="w-full py-2.5 rounded-md bg-pop-yellow text-light-on-background border-2 border-light-on-background font-label text-xs uppercase font-bold disabled:opacity-50 cursor-pointer"
            >
              {creatingGroup ? "Création..." : "Lancer le groupe"}
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
