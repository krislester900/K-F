import {
  Camera,
  MessageSquare,
  Music,
  Phone,
  Plus,
  Search,
  SlidersHorizontal,
  Star,
  Trash2,
  UserPlus,
  Users,
  Video,
  X
} from "lucide-react";
import { useState } from "react";
import { PersonaOptionsModal, type PersonaOptionItem } from "../components/PersonaOptionsModal";
import { ARTWORK_CATALOG, resolveAvatarSrc } from "../constants/artwork";
import { useApp } from "../context/AppContext";
import {
  createContact,
  createSalon,
  removeContact,
  toggleContactFavorite,
  updateContactThought,
  updateSalonMeta
} from "../services/firestoreService";
import { FIELD_LIMITS, type Contact, type PersonBubbleProfile, type UserProfile } from "../types/models";
import { compressImageFileToDataUrl } from "../utils/device";
import { formatPresenceLabel } from "../utils/presence";

export function ContactsScreen() {
  const {
    user,
    contacts,
    presenceByUid,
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

  const contactIsOnline = (c: Contact): boolean =>
    presenceByUid && c.userUid ? (presenceByUid[c.userUid]?.online ?? false) : c.online;

  const contactPresenceLabel = (c: Contact): string => {
    if (presenceByUid && c.userUid) {
      return formatPresenceLabel(presenceByUid[c.userUid]) ?? "Hors ligne";
    }
    return contactIsOnline(c) ? "En ligne" : "Hors ligne";
  };

  const [searchTerm, setSearchTerm] = useState("");
  const [filterMode, setFilterMode] = useState<"all" | "online" | "favorites">("all");

  // Modal states (keeps main directory airy & uncluttered)
  const [showAddModal, setShowAddModal] = useState(false);
  const [addSearch, setAddSearch] = useState("");
  const [addingUserId, setAddingUserId] = useState<string | null>(null);

  const [showGroupModal, setShowGroupModal] = useState(false);
  const [groupName, setGroupName] = useState("");
  const [groupAvatarKey, setGroupAvatarKey] = useState("street-crew");
  const [groupPhotoDataUrl, setGroupPhotoDataUrl] = useState("");
  const [selectedMembers, setSelectedMembers] = useState<string[]>([]);
  const [creatingGroup, setCreatingGroup] = useState(false);

  // Persona Options Box per contact (Photo perso, Note, Favori, Appels, Discuter, Supprimer)
  const [optionsContact, setOptionsContact] = useState<Contact | null>(null);
  const [contactOptionPanel, setContactOptionPanel] = useState<string | null>(null);
  const [editContactNote, setEditContactNote] = useState("");
  const [editContactPhoto, setEditContactPhoto] = useState("");
  const [savingContactEdit, setSavingContactEdit] = useState(false);

  const filteredContacts = contacts.filter((c) => {
    const q = searchTerm.trim().toLowerCase();
    const matchesSearch =
      !q ||
      c.name.toLowerCase().includes(q) ||
      c.phone.toLowerCase().includes(q) ||
      c.note.toLowerCase().includes(q);
    if (!matchesSearch) return false;
    if (filterMode === "online") return contactIsOnline(c);
    if (filterMode === "favorites") return c.favorite;
    return true;
  });

  const otherCommunityUsers = communityUsers.filter((u) => u.uid !== user?.uid);

  const availableGoogleUsers = otherCommunityUsers.filter((u) => {
    const q = addSearch.trim().toLowerCase();
    const alreadyAdded = contacts.some((c) => c.name.toLowerCase() === u.displayName.toLowerCase());
    if (alreadyAdded) return false;
    if (!q) return true;
    return (
      u.displayName.toLowerCase().includes(q) ||
      (u.handle || "").toLowerCase().includes(q) ||
      (u.moodTag || "").toLowerCase().includes(q)
    );
  });

  const handleAddContactFromUser = async (u: UserProfile) => {
    if (!user || addingUserId) return;
    const existingContact = contacts.find((c) => c.name.toLowerCase() === u.displayName.toLowerCase());
    const alreadyAdded = Boolean(existingContact);
    if (alreadyAdded) {
      // Migrate legacy contacts (created before userUid existed) in place.
      if (existingContact && !existingContact.userUid) {
        void updateContactThought(existingContact.id, { userUid: u.uid }).catch(() => {});
      }
      showToast(`${u.displayName} est déjà dans tes contacts.`);
      return;
    }
    setAddingUserId(u.uid);
    try {
      await createContact(user.uid, {
        name: u.displayName,
        userUid: u.uid,
        phone: (u.handle && u.handle.trim().length >= 3 ? u.handle : `@${u.displayName.toLowerCase().replace(/[^a-z0-9_]/g, "").slice(0, 20) || "membre"}`),
        avatarKey: u.avatarKey || "kris-mascot",
        photoDataUrl: u.photoDataUrl || "",
        online: true,
        note: u.moodTag || "Ajouté depuis Google",
        thoughtText: u.thoughtText || "",
        thoughtMusicPreset: u.thoughtMusicPreset || "none",
        thoughtMusicTitle: u.thoughtMusicTitle || "",
        thoughtMusicUrl: u.thoughtMusicUrl || ""
      });
      triggerPopSound("sticker");
      showToast(`${u.displayName} ajouté à tes amis !`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Ajout du contact impossible.");
    } finally {
      setAddingUserId(null);
    }
  };

  const handleStartDirectChat = async (name: string, avatarKey: string, statusText: string, userUid?: string) => {
    if (!user) return;
    const resolvedUid =
      userUid || otherCommunityUsers.find((u) => u.displayName.toLowerCase() === name.toLowerCase())?.uid;
    // Prefer the salon truly shared with this user (both uids in memberIds)
    // so both accounts end up in the same conversation, not parallel copies.
    const sharedExisting =
      resolvedUid &&
      salons
        .filter(
          (s) =>
            s.category === "direct" &&
            s.memberIds.includes(user.uid) &&
            s.memberIds.includes(resolvedUid)
        )
        .sort((a, b) => (a.createdAt?.toMillis?.() ?? 0) - (b.createdAt?.toMillis?.() ?? 0))[0];
    const existing =
      sharedExisting ||
      salons.find((s) => s.category === "direct" && s.name.toLowerCase() === name.toLowerCase());
    if (existing) {
      // Legacy salon owned by me but missing their uid: patch it so they can
      // actually receive messages in realtime.
      if (
        resolvedUid &&
        existing.ownerId === user.uid &&
        !existing.memberIds.includes(resolvedUid)
      ) {
        void updateSalonMeta(existing.id, {
          memberIds: Array.from(new Set([...existing.memberIds, resolvedUid]))
        }).catch(() => {});
      }
      setActiveSalonId(existing.id);
      triggerPopSound("tap");
      setScreen("salon");
      return;
    }
    try {
      const salonId = await createSalon(user.uid, {
        name,
        statusText,
        category: "direct",
        avatarKey,
        memberNames: [name],
        memberIds: resolvedUid ? [resolvedUid] : undefined
      });
      setActiveSalonId(salonId);
      triggerPopSound("send");
      showToast(`Salon ouvert avec ${name}`);
      setScreen("salon");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Ouverture du salon impossible.");
    }
  };

  const openBubbleForContact = (c: Contact) => {
    const matchedSalon = salons.find(
      (s) => s.name.toLowerCase() === c.name.toLowerCase() || s.memberNames.includes(c.name)
    );
    const bubble: PersonBubbleProfile = {
      id: `contact-${c.id}`,
      name: c.name,
      subtitle: contactPresenceLabel(c),
      avatarKey: c.avatarKey,
      photoDataUrl: c.photoDataUrl,
      online: contactIsOnline(c),
      hasChat: Boolean(matchedSalon),
      thoughtText: c.thoughtText || "",
      thoughtMusicTitle: c.thoughtMusicTitle || "",
      thoughtMusicPreset: c.thoughtMusicPreset || "none",
      thoughtMusicUrl: c.thoughtMusicUrl || "",
      userUid:
        c.userUid ||
        otherCommunityUsers.find(
          (u) =>
            u.displayName.toLowerCase() === c.name.toLowerCase() ||
            (!!c.phone &&
              (u.handle || "").replace(/^@/, "").toLowerCase() === c.phone.replace(/^@/, "").toLowerCase())
        )?.uid,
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

  const openContactOptions = (c: Contact) => {
    setOptionsContact(c);
    setEditContactNote(c.note || "");
    setEditContactPhoto(c.photoDataUrl || "");
    setContactOptionPanel(null);
    triggerPopSound("tap");
  };

  const handleContactPhotoUpload = async (file: File | undefined) => {
    if (!file) return;
    try {
      const dataUrl = await compressImageFileToDataUrl(file);
      setEditContactPhoto(dataUrl);
      triggerPopSound("sticker");
    } catch {
      showToast("Image non reconnue.");
    }
  };

  const handleSaveContactMeta = async () => {
    if (!optionsContact || savingContactEdit) return;
    setSavingContactEdit(true);
    try {
      await updateContactThought(optionsContact.id, {
        note: editContactNote,
        photoDataUrl: editContactPhoto
      });
      setOptionsContact(null);
      setContactOptionPanel(null);
      triggerPopSound("sticker");
      showToast("Contact mis à jour !");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Mise à jour impossible.");
    } finally {
      setSavingContactEdit(false);
    }
  };

  const contactPersonaOptions: PersonaOptionItem[] = optionsContact
    ? [
        {
          id: "personnaliser",
          label: "PHOTO & NOTE",
          hint: "Importer une photo perso ou modifier la note du contact",
          accentClass: "bg-pop-yellow",
          icon: Camera
        },
        {
          id: "bulle",
          label: "BULLE & SON",
          hint: "Voir ou modifier sa bulle de pensée et sa musique",
          accentClass: "bg-pop-pink",
          icon: Music,
          directAction: true
        },
        {
          id: "favori",
          label: optionsContact.favorite ? "RETIRER FAVORI" : "AJOUTER FAVORI",
          hint: "Marquer ou retirer ce contact des favoris",
          accentClass: "bg-pop-yellow",
          icon: Star,
          directAction: true
        },
        {
          id: "audio",
          label: "APPEL AUDIO",
          hint: "Lancer un appel vocal",
          accentClass: "bg-pop-pink",
          icon: Phone,
          directAction: true
        },
        {
          id: "video",
          label: "APPEL VIDÉO",
          hint: "Lancer un appel vidéo",
          accentClass: "bg-pop-yellow",
          icon: Video,
          directAction: true
        },
        {
          id: "supprimer",
          label: "SUPPRIMER",
          hint: "Retirer ce contact de ton répertoire",
          accentClass: "bg-pop-pink",
          icon: Trash2,
          directAction: true
        }
      ]
    : [];

  const handleCreateGroup = async () => {
    if (!user || !groupName.trim() || creatingGroup) return;
    setCreatingGroup(true);
    try {
      const members = selectedMembers;
      const memberIds = members
        .map(
          (name) =>
            contacts.find((c) => c.name.toLowerCase() === name.toLowerCase())?.userUid ||
            otherCommunityUsers.find((u) => u.displayName.toLowerCase() === name.toLowerCase())?.uid
        )
        .filter((id): id is string => Boolean(id));
      const salonId = await createSalon(user.uid, {
        name: groupName.trim(),
        statusText: `${Math.max(1, members.length)} membre${members.length > 1 ? "s" : ""}`,
        category: "group",
        avatarKey: groupAvatarKey,
        photoDataUrl: groupPhotoDataUrl,
        memberNames: members,
        memberIds
      });
      setActiveSalonId(salonId);
      setShowGroupModal(false);
      setGroupName("");
      setSelectedMembers([]);
      setGroupPhotoDataUrl("");
      triggerPopSound("sticker");
      showToast(`Groupe créé !`);
      setScreen("salon");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Création du groupe impossible.");
    } finally {
      setCreatingGroup(false);
    }
  };

  const candidateMembers = Array.from(
    new Set([
      ...contacts.map((c) => ({
        name: c.name,
        avatarKey: c.avatarKey,
        photoDataUrl: c.photoDataUrl,
        uid:
          c.userUid ||
          otherCommunityUsers.find((u) => u.displayName.toLowerCase() === c.name.toLowerCase())?.uid
      })),
      ...otherCommunityUsers.map((u) => ({
        name: u.displayName,
        avatarKey: u.avatarKey,
        photoDataUrl: u.photoDataUrl,
        uid: u.uid
      }))
    ].map((m) => JSON.stringify(m)))
  ).map((s) => JSON.parse(s) as { name: string; avatarKey: string; photoDataUrl?: string; uid?: string });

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
                  {contactIsOnline(c) && (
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
                  <div
                    className={`mt-0.5 font-label text-[10px] uppercase ${
                      contactIsOnline(c)
                        ? "font-bold text-emerald-600 dark:text-emerald-400"
                        : "text-light-on-surface-variant/80 dark:text-dark-on-surface-variant/80"
                    }`}
                  >
                    {contactPresenceLabel(c)}
                  </div>
                </div>
              </button>

              <div className="flex items-center justify-end sm:justify-start gap-1.5 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-light-outline-variant/40">
                <button
                  type="button"
                  aria-label={`Appel audio avec ${c.name}`}
                  title="Appel audio"
                  onClick={() =>
                    void requestCall("audio", {
                      contactName: c.name,
                      avatarKey: c.avatarKey,
                      subtitle: contactPresenceLabel(c)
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
                      subtitle: contactPresenceLabel(c)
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
                      contactPresenceLabel(c),
                      c.userUid ||
                      otherCommunityUsers.find(
                        (u) =>
                          u.displayName.toLowerCase() === c.name.toLowerCase() ||
                          (!!c.phone &&
                            (u.handle || "").replace(/^@/, "").toLowerCase() ===
                              c.phone.replace(/^@/, "").toLowerCase())
                      )?.uid
                    )
                  }
                  className="flex-1 sm:flex-none min-h-[38px] px-3 py-1.5 rounded-sm bg-light-secondary-container text-light-on-background border border-light-on-background font-label text-[11px] uppercase font-semibold hover:bg-pop-yellow cursor-pointer"
                >
                  Discuter
                </button>

                <button
                  type="button"
                  aria-label={`Options pour ${c.name}`}
                  title="Options"
                  onClick={() => openContactOptions(c)}
                  className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-sm border-2 border-light-on-background dark:border-dark-outline bg-light-surface-container-low dark:bg-dark-surface-container hover:bg-pop-yellow hover:text-light-on-background cursor-pointer"
                >
                  <SlidersHorizontal className="w-4 h-4" />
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

      {/* Modal: Add Friend (from Google accounts on the app) */}
      {showAddModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Ajouter un ami"
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 persona-backdrop-in"
          onClick={() => setShowAddModal(false)}
        >
          <div
            className="max-w-md w-full rounded-t-2xl sm:rounded-xl border-2 border-light-on-background dark:border-dark-outline bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-4 sm:p-6 pop-shadow flex flex-col gap-4 max-h-[90dvh] overflow-y-auto modal-sheet-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-headline text-xl font-bold">Ajouter un ami</h2>
                <p className="font-label text-[10px] uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Comptes Google déjà sur l&apos;app
                </p>
              </div>
              <button
                type="button"
                aria-label="Fermer"
                onClick={() => setShowAddModal(false)}
                className="w-11 h-11 sm:w-8 sm:h-8 rounded-md border border-light-on-background flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <label className="flex items-center gap-2 px-3.5 min-h-[44px] rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border-2 border-light-on-background">
              <Search className="w-4 h-4 text-light-on-surface-variant shrink-0" />
              <input
                type="search"
                value={addSearch}
                onChange={(e) => setAddSearch(e.target.value)}
                placeholder="Rechercher un pseudo..."
                className="w-full min-w-0 bg-transparent outline-none text-sm"
              />
            </label>

            <div className="flex flex-col gap-2 max-h-[50dvh] overflow-y-auto pr-1">
              {availableGoogleUsers.length === 0 ? (
                <div className="p-4 rounded-lg border-2 border-dashed border-light-outline-variant text-center">
                  <p className="font-body text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Aucun nouveau compte à ajouter pour le moment.
                  </p>
                </div>
              ) : (
                availableGoogleUsers.map((u) => (
                  <div
                    key={u.uid}
                    className="p-2.5 rounded-lg border-2 border-light-on-background dark:border-dark-outline bg-light-surface-container-low dark:bg-dark-surface-container flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <img
                        src={resolveAvatarSrc(u.avatarKey, u.photoDataUrl)}
                        alt={u.displayName}
                        loading="lazy"
                        decoding="async"
                        className="w-10 h-10 rounded-md object-cover border-2 border-light-on-background shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="font-title text-sm font-bold truncate">{u.displayName}</p>
                        <p className="font-body text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                          {u.handle || "@membre"} {u.moodTag ? `· ${u.moodTag}` : ""}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={addingUserId === u.uid}
                      onClick={() => void handleAddContactFromUser(u)}
                      className="min-h-[38px] px-3 py-1.5 rounded-md bg-light-primary text-light-on-primary border-2 border-light-on-background font-label text-[11px] uppercase font-bold disabled:opacity-60 cursor-pointer shrink-0"
                    >
                      {addingUserId === u.uid ? "..." : "Ajouter"}
                    </button>
                  </div>
                ))
              )}
            </div>

            <p className="font-body text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Les amis s&apos;ajoutent depuis les comptes Google connectés à l&apos;app (pas par numéro saisi manuellement).
            </p>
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

      {/* Persona 3 Reload Options Menu for Selected Contact */}
      {optionsContact && (
        <PersonaOptionsModal
          open={Boolean(optionsContact)}
          onClose={() => {
            setOptionsContact(null);
            setContactOptionPanel(null);
          }}
          badgeLabel="Options Ami"
          title={optionsContact.name}
          options={contactPersonaOptions}
          activeOptionId={contactOptionPanel}
          onBackToMenu={() => setContactOptionPanel(null)}
          onSelectOption={(id) => {
            if (id === "personnaliser") {
              triggerPopSound("sticker");
              setContactOptionPanel("personnaliser");
              return;
            }
            const target = optionsContact;
            setOptionsContact(null);
            setContactOptionPanel(null);
            if (id === "bulle") {
              openBubbleForContact(target);
            } else if (id === "favori") {
              void toggleContactFavorite(target.id, !target.favorite)
                .then(() => {
                  showToast(target.favorite ? "Retiré des favoris." : "Ajouté aux favoris !");
                })
                .catch((err) => {
                  showToast(err instanceof Error ? err.message : "Mise à jour favori impossible.");
                });
            } else if (id === "audio") {
              void requestCall("audio", {
                contactName: target.name,
                avatarKey: target.avatarKey,
                subtitle: contactPresenceLabel(target)
              });
            } else if (id === "video") {
              void requestCall("video", {
                contactName: target.name,
                avatarKey: target.avatarKey,
                subtitle: contactPresenceLabel(target)
              });
            } else if (id === "supprimer") {
              void removeContact(target.id)
                .then(() => {
                  showToast("Contact supprimé.");
                })
                .catch((err) => {
                  showToast(err instanceof Error ? err.message : "Suppression impossible.");
                });
            }
          }}
          footerAction={
            contactOptionPanel === "personnaliser" ? (
              <button
                type="button"
                disabled={savingContactEdit}
                onClick={() => void handleSaveContactMeta()}
                className="min-h-[40px] px-4 py-1.5 rounded-md bg-light-primary text-light-on-primary border-2 border-light-on-background font-label text-xs uppercase font-bold disabled:opacity-60 cursor-pointer"
              >
                {savingContactEdit ? "..." : "Enregistrer"}
              </button>
            ) : undefined
          }
          renderPanel={(panelId) => {
            if (panelId !== "personnaliser") return null;
            return (
              <div className="flex flex-col gap-3.5">
                <div className="flex items-center gap-3">
                  <img
                    src={resolveAvatarSrc(optionsContact.avatarKey, editContactPhoto)}
                    alt={optionsContact.name}
                    className="w-16 h-16 rounded-xl object-cover border-2 border-light-on-background bg-white shrink-0"
                  />
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-pop-yellow text-light-on-background border-2 border-light-on-background font-label text-xs uppercase font-bold cursor-pointer">
                      <Camera className="w-3.5 h-3.5" />
                      <span>Photo perso</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          void handleContactPhotoUpload(e.target.files?.[0]);
                          e.target.value = "";
                        }}
                      />
                    </label>
                    {editContactPhoto && (
                      <button
                        type="button"
                        onClick={() => setEditContactPhoto("")}
                        className="min-h-[40px] px-3 py-1.5 rounded-md border-2 border-light-error text-light-error font-label text-xs uppercase cursor-pointer"
                      >
                        Retirer
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex flex-col gap-1">
                  <label htmlFor="editContactNoteInput" className="font-label text-[11px] uppercase text-light-on-surface-variant">
                    Note ({editContactNote.length}/{FIELD_LIMITS.contactNoteMax})
                  </label>
                  <input
                    id="editContactNoteInput"
                    type="text"
                    maxLength={FIELD_LIMITS.contactNoteMax}
                    value={editContactNote}
                    onChange={(e) => setEditContactNote(e.target.value)}
                    placeholder="Petite note..."
                    className="px-3 py-2.5 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border-2 border-light-on-background text-sm outline-none"
                  />
                </div>
              </div>
            );
          }}
        />
      )}
    </main>
  );
}
