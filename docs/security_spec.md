# Spécification de Sécurité Firestore — kris&her Web

## 1. Architecture & Isolation PII
- Les données sensibles (`email`, `phone`, préférences de session) sont isolées dans `/users/{userId}/private/settings` et ne sont lisibles/modifiables que par le propriétaire (`request.auth.uid == userId`).
- `/users/{userId}` ne contient que l'identité publique d'affichage (`displayName`, `handle`, `bio`, `avatarKey`, `bannerColor`, `moodTag`).
- Les contacts (`/contacts/{contactId}`) sont strictement isolés par `ownerId == request.auth.uid`.
- Les salons (`/salons/{salonId}`) et leurs messages (`/salons/{salonId}/messages/{messageId}`) ne sont accessibles qu'aux membres explicites (`ownerId` ou `request.auth.uid in memberIds`).
- Les réactions sur les dumps utilisent une sous-collection atomique `/dumps/{dumpId}/likes/{likeUserId}` couplée à `existsAfter` / `exists` afin d'empêcher tout gonflage arbitraire de `likesCount`.

## 2. Invariants de Sécurité
1. **Authentification & Email vérifié**: Aucune lecture sans `request.auth != null`, aucune écriture sans `request.auth.token.email_verified == true`.
2. **Validation d'identifiant**: Tout `docId` est validé par `^[a-zA-Z0-9_-]{1,128}$`.
3. **Schéma strict**: Chaque document impose `keys().hasOnly(...)` et `keys().hasAll(...)`, la validation de chaque type, les bornes de longueur de chaînes et de tableaux, et les listes fermées (`enum`).
4. **Immuabilité**: `ownerId`, `uid` et `createdAt` ne peuvent jamais être modifiés après création.
5. **Horodatage serveur**: `createdAt` et `updatedAt` doivent correspondre exactement à `request.time`.
6. **Compteurs intègres**: Sur `dumps/{dumpId}`, `likesCount` doit démarrer à `0` et ne peut varier que de `+1` (création concomitante du marqueur `likes/{uid}`) ou `-1` (suppression concomitante du marqueur `likes/{uid}`).

## 3. Matrice des Menaces ("Dirty Dozen")
1. **Unauthenticated Access**: Rejeté par `isSignedIn()` sur toutes les collections.
2. **Unverified Email Write**: Rejeté par `isEmailVerified()` sur `create`, `update`, `delete`.
3. **Privilege Escalation / Cross-User Forgery**: `ownerId`/`uid` forcés à `request.auth.uid` à la création et immuables.
4. **PII Leak via Collection List**: Aucune PII dans `/users/{userId}`; `private/settings` et `contacts` restreints à `ownerId == request.auth.uid`.
5. **Message Injection in Foreign Salon**: `salons/{salonId}/messages` vérifie l'appartenance au salon parent via `get(...)`.
6. **Unauthorized Group Takeover**: Seul `ownerId` peut supprimer un salon; `ownerId` et `createdAt` sont immuables; `memberIds` borné à 20 entrées.
7. **Like Counter Spoofing**: `likesCount` sur `dumps/{dumpId}` ne peut pas être modifié directement sans opération corrélée sur `/dumps/{dumpId}/likes/{uid}`.
8. **Oversized Payload / Base64 Abuse**: Toutes les chaînes sont bornées (`<= 1000` chars max pour les messages, `<= 280` pour les dumps, `<= 64` pour les clés d'images).
9. **Timestamp Backdating**: `createdAt == request.time` et `updatedAt == request.time` obligatoires.
10. **Path Traversal / Malformed IDs**: `isValidId(id)` sur chaque document.
11. **Ownership Hijack via Update**: `affectedKeys().hasOnly(...)` sur les mises à jour ciblées et immutabilité stricte des champs d'identité.
12. **Blind Collection Dump on Private Docs**: Aucun `allow list: if isSignedIn();` sur des collections privées (`contacts`, `salons`, `private`).
