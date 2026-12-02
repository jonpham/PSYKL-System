# Visual Artifact — Offline Sync on RxDB (skeleton)

> Production workflow, `online-offline-modes` Spec 7 ([spec](20261201-Spec7-offline-sync-rxdb.md)). Decision 19 and rulings S7-1 to S7-5 (operator, 2026-12-01).
> Glossary: sync path = Offline Mode on. Everything below shows only with Offline Mode on; the API path (default) is unchanged.

## Form B — Low-fidelity wireframes

**1. Header control (unchanged look).** Same slot and glyph as today; it now reads one state instead of counts.

```text
Synced                                      Waiting, or can't reach PSYKL
┌───────────────────────────────────────┐   ┌───────────────────────────────────────┐
│ ☰ PSYKL        Tasks          ⟳   ⋯   │   │ ☰ PSYKL        Tasks          ⟳•  ⋯   │
└───────────────────────────────────────┘   └───────────────────────────────────────┘
  ⟳ = "Sync clear" (opens Sync)                ⟳• = "Sync needs attention" (opens Sync)
```

**2. Sync screen: one line.** Replaces the Waiting / Could not be sent / Replaced by another device sections.

```text
┌ Sync ─────────────────────────────┐ ┌ Sync ─────────────────────────────┐ ┌ Sync ─────────────────────────────┐
│                                   │ │                                   │ │                                   │
│   All changes synced.             │ │   Changes waiting to sync.        │ │   Can't reach PSYKL.              │
│                                   │ │                                   │ │                                   │
└───────────────────────────────────┘ └───────────────────────────────────┘ └───────────────────────────────────┘
```

**3. Task list: no pending dots, no ceiling.** A task added offline looks like any other task; New Task never turns into "Reconnect to keep adding."

```text
Before                                      After
│ ○ call the dentist          •   │         │ ○ call the dentist              │
│ (+) Reconnect to keep adding.   │         │ (+) New Task                    │
```

## State storyboard

| State        | What the user sees                                          | How they got here                                        |
| ------------ | ----------------------------------------------------------- | -------------------------------------------------------- |
| First open   | Server lists and tasks fill in; Sync: "All changes synced." | Turned Offline Mode on (old local data discarded)        |
| Synced       | ⟳ "Sync clear"; Sync: "All changes synced."                 | Every local change has reached the server                |
| Waiting      | ⟳• "Sync needs attention"; Sync: "Changes waiting to sync." | Made a change that has not been sent yet                 |
| Can't reach  | ⟳• "Sync needs attention"; Sync: "Can't reach PSYKL."       | Offline, or the server is down; changes are kept locally |
| Back online  | Returns to Synced by itself (focus, `online`, or 30 s)      | Connection or server recovered, with a PSYKL tab open    |
| Edit refused | The item shows the server's version; no message             | The server refused the change (e.g. a 409)               |
| Second tab   | Changes from one tab appear in the other                    | PSYKL open twice on one device                           |

## Notes

- Retired with no replacement in this skeleton (S7-2): the Waiting and Could-not-be-sent lists, "What happened to this edit?", pending-sync dots, the 25-change nag and the 100-change ceiling. A fuller Sync design comes after the milestone.
- Changes are sent only while a PSYKL tab is open (S7-4): Background Sync is retired.
- Appearance, contrast, Show Completed and the open list reset once on upgrade (S7-3).
