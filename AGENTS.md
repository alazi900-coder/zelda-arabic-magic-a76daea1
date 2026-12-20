# AGENTS.md

- The phone app lives in `expo/` and is a native shell around the website: native screens for the game library and navigation, and the site's own tool pages inside an embedded view. Why: the per-game tools are browser code and are not rewritten for the phone.
- The phone app keeps no data of its own; accounts and translations stay with the website and Lovable Cloud. Why: one set of data for both.
- `expo/lib/games.ts` mirrors `src/lib/game-library.ts`; change both together. Why: `src/test/expo-games-sync.test.ts` fails when they drift.
- The embedded view marks itself with `ArabicGameToolsApp` in its user agent; web pages use it to hide what cannot work there. Why: Google sign-in is refused inside embedded views.
- Account-owned projects and glossaries reference `public.profiles` with cascading deletion, and profiles cascade from the auth account. Why: concurrent saves and stale sessions must not leave orphaned account data.
