# Navigation rules

Code: [src/platform/navigation.ts](../../src/platform/navigation.ts).

- Screens leave through `useLeave()`:
  - `back(fallback)`: to the caller
  - `up(parent)`: back in history if the parent is the previous entry, else replace. Never push the parent
  - `afterDelete(gone, fallback)`
- ESLint forbids `navigate(-n)` and `history.back()` outside `src/platform`.
- Forms with unsaved changes use `useUnsavedChangesGuard` (needs the data router, `createBrowserRouter` in `App.tsx`).
- On web, bottom sheets push a history entry so Back closes them. A sheet whose open state is in the URL pushes that
  URL itself and passes `history={false}` to `BottomSheet`.
- A URL change made from a history sheet waits for `afterOverlaysClosed()`.
- Every new flow gets a "then Back" case in `tests/e2e/navigation.spec.ts`.
