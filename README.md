# K-F (Kris&Her)

Application web sociale (React + Vite + TypeScript + Firebase) avec salons, contacts, dump/stories, stickers et personnalisation de profil.

## Stack
- Frontend: React 19, Vite, Tailwind CSS
- Backend local/dev: Express + Vite middleware (`server.ts`)
- Données/Auth: Firebase (Auth + Firestore)

## Démarrage
```bash
npm install
npm run dev
```

## Scripts utiles
- `npm run dev` : lance le serveur de dev (Express + Vite)
- `npm run build` : build production
- `npm run lint` : vérification TypeScript + ESLint

## Structure du repo
- `src/` : code applicatif (écrans, composants, contexte, services)
- `public/` : assets statiques
- `server.ts` : serveur Express/Vite + endpoints API locaux (ex. recherche YouTube)
- `firestore.rules` : règles Firestore
- `docs/mockups/` : maquettes HTML exportées
- `docs/design/` : références/design Stitch
- `docs/references/` : vidéos/références d’animation
- `docs/legacy/` : anciens fichiers conservés pour historique

## Notes
- Les médias (photos/vidéos/audio) sont actuellement stockés en data URL dans Firestore pour certains flux : pratique pour le prototype, mais à migrer vers Firebase Storage pour la scalabilité.
