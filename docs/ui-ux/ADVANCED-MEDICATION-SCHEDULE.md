# Advanced medication schedule — UI and draft behavior

- Four mutually exclusive animated switches live inside their own expanding card; reduced motion uses the app motion preset. Expanded content stays within the card and is separated by a single divider.
- The multiple-times selection initializes the actual wizard draft to three daily administrations only when no prior value exists. Existing values are retained.
- Interval units do not silently replace a previous schedule: selecting a different unit requires a deliberate quantity confirmation. Cancelling leaves the previous draft unchanged and keeps continuation disabled while the new selection is pending.
- Weekdays and cycle on/off periods remain explicit; incomplete data disables continuation without displaying inline validation errors. The existing validator and backend bounds remain authoritative. Cycle fields are independent; no duration is guessed.
- Existing local wizard/store, mapper and scheduled reminder contracts are retained. The prior unresolved multi-condition and PRN manual-intake limitations are outside this UI task.
- Verification: TypeScript passed; targeted wizard and store suites 51 tests passed; full Jest 177 suites / 1547 tests passed. Changed production files passed ESLint. UI guardrail retains the pre-existing `medicationManagementShared.tsx:199` spacing violation. No real-device or visual screenshot verification was performed.
