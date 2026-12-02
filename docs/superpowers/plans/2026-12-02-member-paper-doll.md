# Member 2D Paper Doll Implementation Plan

**Goal:** Adopt the user-selected eight-direction 2D demo in the guild member page, while retaining the 3D approach as a runnable prototype.

**Approved direction:** The user compared the two interactive demos and chose 2D, explicitly asking to retain 3D. Preserve member identity, existing profile behavior and common header layout. Horizontal dragging changes eight directions; accessible controls provide left/right rotation and front reset. Rotation is presentation-only and does not write profile data. Do not add equipment editing/persistence in this iteration.

**Architecture:** Port the demo's directional art to a DOM-free indexed-pixel renderer using existing lookIndices, palette and PixelArt. Expand profile portraits to 64×96. Encapsulate drag/capture and keyboard-accessible controls in MemberPortrait.svelte. Keep the 3D renderer out of the production bundle and preserve the runnable comparison under docs/demos.

- [x] Renderer: write failing tests for distinct directions, angle wrapping, identity/palette preservation, all original hair/headgear options and bounded pixels. Implement the 64×96 eight-view renderer and portraitFor(userId, direction) adapter; update the preview utility for its dimensions.
- [x] Viewer: test controls, horizontal drag, pointer capture/cancellation, member-switch reset and no profile writes. Implement MemberPortrait.svelte and integrate it into GuildMembersTab with shared responsive CSS and existing CSP.
- [x] Retention: save the self-contained, runnable 2D/3D comparison in docs/demos/avatar-rotation-demos.html with a short usage/retention note. No 3D production dependency.
- [x] Validation: run all tests/build, inspect multiple hairstyles/headgear/directions, then use a separate demo instance to test desktop/mobile dragging, profile persistence/guards and console errors. Request spec and quality review; address findings.
- [x] Handoff: update design, handoff and tasks with selection, controls, preview location and actual test results; commit locally on feature/member-paper-doll. Do not push/PR without a new request.
