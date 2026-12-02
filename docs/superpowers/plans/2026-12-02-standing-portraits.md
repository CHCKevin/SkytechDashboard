# Standing Guild Portraits Implementation Plan

**Goal:** Apply the user-approved classic Ragnarok-inspired, approximately three-head standing proportions to the existing detailed profile portraits.

**Architecture:** Keep the 48×72 PixelArt contract and deterministic `lookIndices` identity. Replace seated-template scaling with an independent standing illustration, using the existing palette and original hairstyle/headgear choices. Do not change hall sprites.

**Approved design:** Full-body front standing pose, narrower shoulders, natural hanging arms and visible hands, longer separated legs and proportionate boots; expressive eyes, grouped hair highlights and fantasy tunic details. This plan records the visual direction explicitly approved in chat; no additional design approval is needed.

- [x] Add silhouette regression assertions for roughly three-head proportions, narrow torso, hanging hands and longer separated legs. Run the portrait test and observe failure against the old seated illustration.
- [x] Redraw `web/src/lib/portrait.js` at 48×72 using small indexed-pixel polygon/line helpers and the existing palette. Retain all five hair and six headgear variants and deterministic colors.
- [x] Render a before/after contact sheet with representative hairstyles and headgear; visually inspect head/body/limb proportions and refine if necessary. Keep generated previews in ignored `art-out/`.
- [x] Run portrait and profile component tests plus `npm run build`. Request code review and address concrete findings.
- [x] Update design/handoff/task records with the approved standing portrait change and actual validation; commit locally on `feature/guild-members`.

Reference: https://www.spriters-resource.com/pc_computer/ragnarokonline/asset/141313/ (visual style only; no game asset is imported).
