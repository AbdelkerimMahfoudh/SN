# SN — iPhone test before deploying the backend

This build uses the local mock corrections (`EXPO_PUBLIC_SN_API_URL` is empty in `eas.json`), so no server is needed.

## Build
1. `npx eas-cli logout`, then `npx eas-cli login` as **salah_ndb**
2. `npx eas-cli init` (links SN to salah_ndb, writes `projectId`)
3. `npx eas-cli build -p ios --profile production --auto-submit` (sign in to the Apple team when asked)
4. In App Store Connect → TestFlight: add the testers once the build is processed

## On the iPhone
Camera
- [ ] First open asks for camera access, in French
- [ ] "Cadrez la page entière": an A4 sheet fits inside the brackets; the cropped page includes all four edges
- [ ] Flash on/off; photo library button
- [ ] Refuse access → the screen offers "Ouvrir les Réglages"

Multipage
- [ ] Shoot 3 pages; counter shows 3; preview shows "Page 1 sur 3"
- [ ] Recadrer, Pivoter, Reprendre (replaces the right page), Ajouter (opens on the new page), Supprimer
- [ ] "Joindre 3 pages au message" → 3 thumbnails in the composer; remove one with ✕
- [ ] Attach a PDF from Fichiers

Chat
- [ ] Envoyer → "Correction en cours…" then a mint "Corrigé proposé" card marked MAQUETTE
- [ ] Copier (paste in Notes), Modifier (save, card shows "modifié")
- [ ] Follow-up message in the same conversation

History
- [ ] Appears under Aujourd’hui with title, preview, time; search finds it (also without accents)
- [ ] Tap → conversation resumes with its pages
- [ ] Force-quit and reopen → still there
- [ ] Réglages → Effacer l’historique → confirmation → list empty

PDF export
- [ ] Exporter en PDF → share sheet; PDF opens, French accents and the MAQUETTE note are correct
- [ ] Save to Fichiers, send by mail/WhatsApp

Display
- [ ] Clair / Sombre / Système; the text-size slider changes the corrections
- [ ] Small iPhone (SE / mini) and large (Pro Max): composer above the keyboard, nothing cut off
