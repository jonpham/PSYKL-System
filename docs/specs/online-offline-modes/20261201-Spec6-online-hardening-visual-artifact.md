# Visual Artifact — Online Hardening

> Production workflow, `online-offline-modes` Spec 6 ([spec](20261201-Spec6-online-hardening.md)). Decision 18 in the initiative [`DESIGN.md`](../../initiatives/online-offline-modes/DESIGN.md).
> Glossary: API path = Offline Mode off, the default. IDB = IndexedDB, the browser's local database.

## Form B — Low-fidelity wireframes

**1. Header when the server cannot be reached (API path).** The slot the sync control uses with Offline Mode on holds one quiet icon. Nothing shows while the server answers.

```text
Server answers (unchanged)                  Server cannot be reached
┌───────────────────────────────────────┐   ┌───────────────────────────────────────┐
│ ☰ PSYKL        Tasks              ⋯   │   │ ☰ PSYKL        Tasks          ⊘   ⋯   │
└───────────────────────────────────────┘   └───────────────────────────────────────┘
                                                        ⊘ = "Can't reach PSYKL. Retry" (tap retries now)
```

**2. Screens with nothing to show yet.** Instead of an empty list or "Failed to load tasks", one line. Anything already on screen stays.

```text
┌ Tasks ────────────────────────────────┐   ┌ Recently Deleted ─────────────────────┐
│                                       │   │                                       │
│   Can't reach PSYKL.                  │   │   Can't reach PSYKL.                  │
│                                       │   │                                       │
└───────────────────────────────────────┘   └───────────────────────────────────────┘
  (was: "Failed to load tasks")               (was: "Nothing deleted in the last 30 days.")
```

**3. Recently Deleted, Restore.** The button is disabled while its restore is with the server, so a second tap sends nothing.

```text
│ ☐ Milk                 task     30d  [Restore]  │  → tap →  │ ☐ Milk   task   30d  [Restore] (dimmed) │  → row leaves
```

**4. Settings in a browser without IDB.** Offline Mode cannot work there, so the switch says so instead of breaking the app.

```text
┌ Settings ─────────────────────────────────┐
│ Data                                      │
│   Offline Mode              [ ──○ Off ]   │  ← disabled
│   Not available in this browser.          │
└───────────────────────────────────────────┘
```

## State storyboard

| State                              | What the user sees                                                                             | How they got here                        |
| ---------------------------------- | ---------------------------------------------------------------------------------------------- | ---------------------------------------- |
| Server answers                     | Unchanged: no icon in the header.                                                              | Normal use                               |
| Server unreachable, data on screen | ⊘ in the header (tap to retry); lists and tasks stay.                                          | Network dropped, or the server went down |
| Server unreachable, nothing loaded | ⊘ in the header; "Can't reach PSYKL." where the list or Recently Deleted would be.             | Opened the app while unreachable         |
| Server back                        | ⊘ leaves and the screens fill in by themselves, within 30 seconds or on returning to the app.  | Connection or server recovered           |
| Restore pressed                    | Restore dims until the server answers; then the row leaves (or stays if refused).              | Tapped Restore, once or several times    |
| Restore a list with a refused task | The list and every task the server accepts come back; only the refused task stays in the list. | One task cannot be restored              |
| Browser without IDB                | Offline Mode off and disabled: "Not available in this browser."                                | Private browsing or blocked site data    |

## Notes

- Copy is short on purpose (operator: verbose messages annoy users). Writes that fail stay silent as before (Spec 4 operator decision); capture keeps "could not be saved".
