# Visual Artifact — Offline Mode off by default

> Production workflow, `online-offline-modes` Spec 5 ([spec](20261201-Spec5-online-by-default.md)). Decision 17 (draft) in the initiative [`DESIGN.md`](../../initiatives/online-offline-modes/DESIGN.md).
> Glossary: IDB = IndexedDB, the browser's local database. Sync queue = changes saved on the device and waiting to be sent.

## Form C — State storyboard

The only surface that changes is the position the Offline Mode switch starts in. Every other surface is the one Spec 4 shipped for Offline Mode off: no sync control in the header, no Sync item in the navigation.

```text
Before (Specs 1-4)                          After (Spec 5)
┌ Settings ─────────────────────────┐       ┌ Settings ─────────────────────────┐
│ Data                              │       │ Data                              │
│   Offline Mode      [ ●── On ]    │       │   Offline Mode      [ ──○ Off ]   │
│   Keep a copy on this device and  │       │   Keep a copy on this device and  │
│   sync when online.               │       │   sync when online.               │
└───────────────────────────────────┘       └───────────────────────────────────┘
  first open, nothing stored                  first open, nothing stored
```

| State                                 | What the user sees                                                                                                                                  | How they got here                                    |
| ------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| First open                            | Offline Mode **off**. Lists and tasks come straight from the server; no sync control, no Sync item.                                                 | New device or browser, nothing stored                |
| Chose off earlier                     | Off, as before.                                                                                                                                     | Turned the switch off in Specs 3-4                   |
| Chose on                              | **On**, as before: the sync path, sync control and Sync item.                                                                                       | Turned the switch on (it is stored either way)       |
| Existing device that never touched it | Off. Changes left in its sync queue are not shown; they go out if the user turns Offline Mode on (or through a background sync registered earlier). | Used the app in Specs 1-4 without opening the switch |
| Browser that blocks storage           | Off (was on). The choice applies until reload, then reads off again.                                                                                | Private browsing or blocked site data                |

## Notes

- No new copy. The switch's description already reads correctly in both positions.
- Turning the switch on from the default works exactly as it does today; turning it off still sends queued changes first (Decision 11).
