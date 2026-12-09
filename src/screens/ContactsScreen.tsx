import { MessageSquare, Search, Sparkles, Star, Trash2, UserPlus, Users } from "lucide-react";
import { useState } from "react";
import { ARTWORK_CATALOG, getArtworkSrc } from "../constants/artwork";
import { useApp } from "../context/AppContext";
import {
  createContact,
  createSalon,
  removeContact,
  seedStarterPack,
  toggleContactFavorite
} from "../services/firestoreService";
import { FIELD_LIMITS, type Contact, type UserProfile } from "../types/models";

export function ContactsScreen() {
  const {
    user,
    profile,
    contacts,
    salons,
    communityUsers,
    setActiveSalonId,
    setScreen,
    theme,
    showToast,
    triggerPopSound
  } = useApp();

  const [newName, setNewName] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [newAvatarKey, setNewAvatarKey] = useState("mochi");
  const [newNote, setNewNote] = useState("");
  const [addingContact, setAddingContact] = useState(false);

  const [searchTerm, setSearchTerm] = useState("");
  const [filterMode, setFilterMode] = useState<"all" | "online" | "favorites">("all");

  const [groupName, setGroupName] = useState("Crew Atelier 2026");
  const [groupAvatarKey, setGroupAvatarKey] = useState("street-crew");
  const [selectedMembers, setSelectedMembers] = useState<string[]>([]);
  const [creatingGroup, setCreatingGroup] = useState(false);
  const [groupSuccess, setGroupSuccess] = useState(false);
  const [seeding, setSeeding] = useState(false);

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

  const handleAddContact = async () => {
    if (!user || !newPhone.trim() || addingContact) return;
    setAddingContact(true);
    try {
      const displayName = newName.trim() || `Pote ${newPhone.trim().slice(-4)}`;
      await createContact(user.uid, {
        name: displayName,
        phone: newPhone.trim(),
        avatarKey: newAvatarKey,
        online: true,
        note: newNote.trim()
      });
      setNewName("");
      setNewPhone("");
      setNewNote("");
      triggerPopSound("sticker");
      showToast(`${displayName} ajouté à tes contacts !`);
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

  const toggleGroupMember = (name: string) => {
    setSelectedMembers((prev) =>
      prev.includes(name) ? prev.filter((item) => item !== name) : [...prev, name]
    );
  };

  const handleCreateGroup = async () => {
    if (!user || !groupName.trim() || creatingGroup) return;
    setCreatingGroup(true);
    try {
      const members =
        selectedMembers.length > 0
          ? selectedMembers
          : contacts.slice(0, 3).map((c) => c.name);
      const salonId = await createSalon(user.uid, {
        name: groupName.trim(),
        statusText: `${Math.max(1, members.length)} membre${members.length > 1 ? "s" : ""} · Groupe Pop Street`,
        category: "group",
        avatarKey: groupAvatarKey,
        memberNames: members
      });
      setActiveSalonId(salonId);
      setGroupSuccess(true);
      triggerPopSound("sticker");
      showToast(`Groupe "${groupName.trim()}" lancé !`);
      window.setTimeout(() => {
        setGroupSuccess(false);
        setScreen("salon");
      }, 600);
    } finally {
      setCreatingGroup(false);
    }
  };

  const handleSeedPack = async () => {
    if (!user || !profile || seeding) return;
    setSeeding(true);
    try {
      await seedStarterPack(user.uid, profile);
      triggerPopSound("sticker");
      showToast("Équipe Pop Street ajoutée !");
    } finally {
      setSeeding(false);
    }
  };

  return (
    <main className="flex-1 p-5 md:p-8 max-w-6xl w-full mx-auto flex flex-col gap-6">
      <header className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b-2 border-light-on-background dark:border-dark-outline-variant">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-md bg-pop-yellow text-light-on-background border-2 border-light-on-background flex items-center justify-center">
            <UserPlus className="w-5 h-5" />
          </div>
          <div>
            <h1 className="font-headline text-2xl md:text-3xl font-bold">
              Nouveau salon &amp; Contacts
            </h1>
            <p className="font-label text-xs uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Répertoire &amp; Groupes · {theme === "dark" ? "Nocturne" : "Diurne"}
            </p>
          </div>
        </div>

        <span className="px-3.5 py-1.5 rounded-sm bg-light-secondary-container text-light-on-background border-2 border-light-on-background font-label text-xs uppercase font-semibold tabular-nums">
          {contacts.length} ami{contacts.length > 1 ? "s" : ""} sur kris&amp;her
        </span>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Add & Directory */}
        <section aria-label="Répertoire des contacts" className="lg:col-span-7 flex flex-col gap-5">
          {/* Add Contact Banner */}
          <div className="rounded-lg border-2 border-light-on-background dark:border-dark-outline bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-5 pop-shadow-sm flex flex-col gap-3">
            <span className="font-headline text-base font-bold">Trouver ou ajouter un pote</span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                maxLength={FIELD_LIMITS.contactNameMax}
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Prénom ou pseudo..."
                className="px-3.5 py-2.5 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border-2 border-light-on-background dark:border-dark-outline-variant focus:border-light-primary outline-none text-sm"
              />
              <input
                type="tel"
                maxLength={FIELD_LIMITS.phoneMax}
                value={newPhone}
                onChange={(e) => setNewPhone(e.target.value)}
                placeholder="+33 6 12 34 56 78"
                className="px-3.5 py-2.5 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border-2 border-light-on-background dark:border-dark-outline-variant focus:border-light-primary outline-none text-sm"
              />
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <input
                type="text"
                maxLength={FIELD_LIMITS.contactNoteMax}
                value={newNote}
                onChange={(e) => setNewNote(e.target.value)}
                placeholder="Note courte (ex: Studio photo, coloc...)"
                className="flex-1 px-3.5 py-2 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border-2 border-light-on-background dark:border-dark-outline-variant focus:border-light-primary outline-none text-sm"
              />
              <button
                type="button"
                disabled={!newPhone.trim() || addingContact}
                onClick={() => void handleAddContact()}
                className="px-5 py-2.5 rounded-md bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary border-2 border-light-on-background font-label text-xs uppercase font-semibold disabled:opacity-50 cursor-pointer"
              >
                {addingContact ? "Ajout..." : "Ajouter"}
              </button>
            </div>

            <div className="flex items-center gap-2 overflow-x-auto pt-1">
              <span className="font-label text-[11px] uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0">
                Avatar :
              </span>
              {ARTWORK_CATALOG.slice(0, 7).map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setNewAvatarKey(item.key)}
                  className={`w-9 h-9 rounded-sm overflow-hidden border-2 shrink-0 cursor-pointer ${
                    newAvatarKey === item.key
                      ? "border-light-primary ring-2 ring-pop-yellow"
                      : "border-light-on-background/50"
                  }`}
                >
                  <img src={item.src} alt={item.label} className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          </div>

          {/* Search & Filter */}
          <div className="flex flex-col sm:flex-row gap-3">
            <label className="flex-1 flex items-center gap-2 px-3.5 py-2.5 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-low border-2 border-light-on-background dark:border-dark-outline">
              <Search className="w-4 h-4 text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0" />
              <input
                type="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Filtrer par nom ou numéro..."
                className="w-full bg-transparent outline-none text-sm"
              />
            </label>

            <div className="flex items-center gap-1.5">
              {(["all", "online", "favorites"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setFilterMode(m)}
                  className={`px-3 py-2 rounded-md border-2 font-label text-xs uppercase cursor-pointer ${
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

          {/* Contacts List */}
          {contacts.length === 0 ? (
            <div className="rounded-lg p-8 bg-light-surface-container-lowest dark:bg-dark-surface-container-low border-2 border-dashed border-light-on-background dark:border-dark-outline-variant text-center flex flex-col items-center gap-3">
              <p className="font-body text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Ton répertoire est vide. Ajoute un contact ci-dessus ou importe l&apos;équipe Pop Street.
              </p>
              <button
                type="button"
                disabled={seeding}
                onClick={() => void handleSeedPack()}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-pop-pink text-light-on-background border-2 border-light-on-background pop-shadow-sm font-label text-xs uppercase font-semibold cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                <span>{seeding ? "Chargement..." : "Importer l'équipe Pop Street"}</span>
              </button>
            </div>
          ) : filteredContacts.length === 0 ? (
            <div className="rounded-lg p-6 bg-light-surface-container-lowest dark:bg-dark-surface-container-low border-2 border-light-outline-variant text-center font-body text-sm">
              Aucun contact ne correspond à ta recherche.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {filteredContacts.map((c: Contact) => (
                <div
                  key={c.id}
                  className="rounded-lg p-3.5 bg-light-surface-container-lowest dark:bg-dark-surface-container-low border-2 border-light-on-background dark:border-dark-outline pop-shadow-sm flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="relative w-12 h-12 shrink-0 rounded-md overflow-hidden border-2 border-light-on-background">
                      <img src={getArtworkSrc(c.avatarKey)} alt={c.name} className="w-full h-full object-cover" />
                      {c.online && (
                        <span
                          title="En ligne"
                          className="absolute bottom-0.5 right-0.5 w-2.5 h-2.5 rounded-full bg-light-secondary border border-light-surface-container-lowest"
                        />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="font-title font-bold text-sm truncate">{c.name}</div>
                      <div className="font-label text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                        {c.phone}
                      </div>
                      {c.note && (
                        <div className="font-body text-[11px] text-light-tertiary dark:text-dark-tertiary truncate">
                          {c.note}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      aria-label={c.favorite ? "Retirer des favoris" : "Ajouter aux favoris"}
                      onClick={() => void toggleContactFavorite(c.id, !c.favorite)}
                      className={`p-1.5 rounded-sm border cursor-pointer ${
                        c.favorite
                          ? "bg-pop-yellow text-light-on-background border-light-on-background"
                          : "border-transparent text-light-on-surface-variant hover:border-light-outline-variant"
                      }`}
                    >
                      <Star className="w-3.5 h-3.5" fill={c.favorite ? "currentColor" : "none"} />
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        void handleStartDirectChat(
                          c.name,
                          c.avatarKey,
                          c.online ? "En ligne · Salon direct" : "Hors ligne · Salon direct"
                        )
                      }
                      className="px-2.5 py-1.5 rounded-sm bg-light-secondary-container text-light-on-background border border-light-on-background font-label text-[11px] uppercase font-semibold hover:bg-pop-yellow cursor-pointer"
                    >
                      Discuter
                    </button>

                    <button
                      type="button"
                      aria-label="Supprimer ce contact"
                      onClick={() => void removeContact(c.id)}
                      className="p-1.5 rounded-sm text-light-error hover:bg-light-error-container cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Community Profiles */}
          {otherCommunityUsers.length > 0 && (
            <div className="rounded-lg border-2 border-light-on-background dark:border-dark-outline bg-light-surface-container-low dark:bg-dark-surface-container p-4 flex flex-col gap-3">
              <span className="font-label text-xs uppercase font-semibold">
                Membres inscrits sur kris&amp;her ({otherCommunityUsers.length})
              </span>
              <div className="flex flex-wrap gap-2.5">
                {otherCommunityUsers.map((u: UserProfile) => (
                  <button
                    key={u.uid}
                    type="button"
                    onClick={() => void handleStartDirectChat(u.displayName, u.avatarKey, u.moodTag || "Membre kris&her")}
                    className="inline-flex items-center gap-2 px-3 py-1.5 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-low border-2 border-light-on-background text-xs font-title font-semibold hover:bg-pop-yellow hover:text-light-on-background cursor-pointer"
                  >
                    <img src={getArtworkSrc(u.avatarKey)} alt={u.displayName} className="w-6 h-6 rounded-sm object-cover" />
                    <span>{u.displayName}</span>
                    <MessageSquare className="w-3.5 h-3.5" />
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Right: Create Group Salon Card */}
        <aside
          aria-label="Créer un salon de groupe"
          className="lg:col-span-5 rounded-lg border-2 border-light-on-background dark:border-dark-outline bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-6 pop-shadow flex flex-col gap-5"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Users className="w-5 h-5 text-light-primary dark:text-dark-primary" />
              <h2 className="font-headline text-xl font-bold">Créer un groupe</h2>
            </div>
            <span className="px-2.5 py-0.5 rounded-sm bg-pop-pink text-light-on-background border border-light-on-background font-label text-[11px] uppercase font-semibold">
              Multi
            </span>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="groupNameInput" className="font-label text-xs uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Nom du salon
            </label>
            <input
              id="groupNameInput"
              type="text"
              maxLength={FIELD_LIMITS.salonNameMax}
              value={groupName}
              onChange={(e) => setGroupName(e.target.value)}
              placeholder="Ex: Crew Atelier 2026"
              className="w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border-2 border-light-on-background dark:border-dark-outline-variant focus:border-light-primary outline-none text-sm"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="font-label text-xs uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Icône du salon
            </span>
            <div className="flex items-center gap-2 overflow-x-auto">
              {ARTWORK_CATALOG.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setGroupAvatarKey(item.key)}
                  className={`w-10 h-10 rounded-md overflow-hidden border-2 shrink-0 cursor-pointer ${
                    groupAvatarKey === item.key
                      ? "border-light-primary ring-2 ring-pop-yellow"
                      : "border-light-on-background/50"
                  }`}
                >
                  <img src={item.src} alt={item.label} className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <span className="font-label text-xs uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Membres invités
            </span>
            {contacts.length === 0 ? (
              <p className="font-body text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Ajoute des contacts pour les inviter, ou lance le groupe directement.
              </p>
            ) : (
              <div className="max-h-52 overflow-y-auto flex flex-col gap-2 pr-1">
                {contacts.map((c) => {
                  const checked = selectedMembers.includes(c.name);
                  return (
                    <label
                      key={c.id}
                      className="p-2.5 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-between cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5">
                        <img
                          src={getArtworkSrc(c.avatarKey)}
                          alt={c.name}
                          className="w-7 h-7 rounded-sm object-cover border border-light-on-background"
                        />
                        <span className="font-title text-sm font-medium">{c.name}</span>
                      </div>
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleGroupMember(c.name)}
                        className="w-4 h-4 accent-light-primary"
                      />
                    </label>
                  );
                })}
              </div>
            )}
          </div>

          <button
            type="button"
            disabled={!groupName.trim() || creatingGroup}
            onClick={() => void handleCreateGroup()}
            className="w-full py-3 rounded-md bg-pop-yellow text-light-on-background border-2 border-light-on-background pop-shadow-sm font-label text-xs uppercase font-bold hover:-translate-y-0.5 disabled:opacity-50 transition-all cursor-pointer"
          >
            {creatingGroup ? "Création..." : "Lancer le salon"}
          </button>

          {groupSuccess && (
            <div className="p-2.5 rounded-md bg-light-secondary-container text-light-on-background border border-light-on-background text-center font-label text-xs uppercase font-semibold">
              Salon créé et prêt !
            </div>
          )}
        </aside>
      </div>
    </main>
  );
}
