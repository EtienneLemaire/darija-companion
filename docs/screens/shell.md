# Shell and global overlays

What surrounds every screen: the two layouts, navigation, and the overlays that can appear anywhere.

| | |
|---|---|
| Code | [App.tsx](../../src/app/App.tsx), [AppLayout.tsx](../../src/app/AppLayout.tsx), [FocusLayout.tsx](../../src/app/FocusLayout.tsx), [Navigation.tsx](../../src/ui/Navigation.tsx), [UpdatePrompt.tsx](../../src/app/UpdatePrompt.tsx), [NotFound.tsx](../../src/app/NotFound.tsx), [useInstall.tsx](../../src/features/install/useInstall.tsx) |

## AppLayout (every non-focus screen)

- **Bottom nav** below 900 px: 5 tabs, 78 px, icons + labels: Accueil · Leçons · Bibliothèque · Pratiquer ·
  Réglages. Active tab = primary colour (`aria-current="page"`), highlighted when the URL starts with the
  tab's path (so `/lecons/…` keeps "Leçons" active). Screens without a tab of their own light a parent tab
  (`parentTab()` in `AppLayout.tsx`, [SIMPLIFICATION_PLAN.md](../../SIMPLIFICATION_PLAN.md) §2.3): `/element/…`
  and `/dictionnaire` → Bibliothèque; `/bibliotheque/memo` and `/a-demander` → Leçons. The routes don't
  change.
- **Sidebar** from 900 px: brand "Darija Companion", the same 5 entries ("Mes leçons" for Leçons), and a
  compact **"Révision du jour"** card at the bottom ("N cartes · ~M min" + Commencer).
- Scrolls to top on every route change; handles the Android back button.
- Hosts the **update toast**.

## FocusLayout (Révision, Écoute et répète)

No navigation, no update toast: one task, full screen. Android back still works. Screens provide their own ✕.

## Global overlays

| Overlay | Shown | Content |
|---|---|---|
| [Ajout rapide](quick-add.md) | opened by Home, Leçon, Bibliothèque, Dictionnaire; also reopens itself at start if a draft was open when the app was killed | bottom sheet |
| "Remplacer le brouillon en cours ?" | when the dictionary opens Quick Add over an unsaved draft | Garder mon brouillon / Remplacer par « … » |
| **Update toast** | web app, new version ready; AppLayout only, never during review or an exercise | "Nouvelle version disponible. · Plus tard · Recharger" |
| "C'est installé ✓" toast | after the browser's `appinstalled` | — |
| **Install sheet** | Home install card, Réglages › Application | Variant per browser: the browser's own prompt when offered; otherwise steps for the menu, iOS Safari, other iOS browsers, or an in-app browser ("Ouvre le lien dans ton navigateur" + copy link) |
| Toasts | any action | short French confirmations ("Enregistré : …", "Noté pour la prochaine leçon") |
| Not Found | unknown route or id | "Introuvable · … n'existe pas (ou plus)." + "Retour à l'accueil" |

## Rules the layers rely on

- Bottom sheets push a history entry on the web, so Back closes the sheet before leaving the page, except
  sheets whose open state is in the URL (letter, number fiche): opening them pushes that URL instead.
- Screens leave through `useLeave()` ([navigation.ts](../../src/platform/navigation.ts)): `back` (to the caller),
  `up` (to the parent, never pushed), `afterDelete` (past the deleted thing's pages). ESLint forbids
  `navigate(-n)` and `history.back()` elsewhere. After any back link, save, cancel, quit or delete, Back goes
  where the learner expects ([navigation.spec.ts](../../tests/e2e/navigation.spec.ts)).
- Forms with unsaved changes (lesson form, item edit) use `useUnsavedChangesGuard`: every way of leaving asks.
  It needs the data router (`createBrowserRouter` in App.tsx).
- State that must survive Android killing the WebView (Quick Add draft, review session) lives in
  `localStorage`.
- Screens ask `platform/runtime` (`apk` | `pwa` | `browser`) to decide what to show (install card, storage
  status, backup wording), never the user agent.

## Notes for later

- Five tabs is the practical maximum for the bottom nav; a new top-level area means replacing a tab
  (Réglages is the usual candidate to move behind an icon) or merging two.
- Every screen lights a tab now; a new L2 screen outside its tab's path needs a line in `parentTab()`.
