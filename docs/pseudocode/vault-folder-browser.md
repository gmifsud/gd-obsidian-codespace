---
type: pseudocode
project: gd-obsidian-codespace
date: 2026-12-11
baseline: 6fc704bc
requirements_status: approved-for-planning
status: approved
---

# Vault folder browser

**Review decision.** Choosing a vault folder changes the parent of the proposed link. Only **Mount** writes to disk. A successful registration means the link resolves to the requested source and the settings write has completed. See the [approved requirements](../vault-folder-browser.md) and the [YAML acceptance map](../../config/input/vault-folder-browser-20261211.yaml). Function and event names below describe proposed behaviour.

## 1. Compose the destination · VM-02, VM-03

The dialog holds source text, destination text, an optional selected parent and whether the destination was manually edited. Represent root as the empty vault-relative parent; absence means no parent was chosen. Keep the pending-parent label separate from the destination input so an empty child cannot accidentally submit the parent itself.

```text
on source input or successful source browse:
    copy input to source text
    if destination is manual: preserve exactly what the user typed
    else if a parent was chosen:
        derive the native basename from the current source, ignoring trailing separators
        show parent/child using "/" or just child at vault root
        if source has no usable child name: leave destination empty for manual naming
    else if source came from Browse and destination is empty:
        use existing suggestMountPath(source, configured destinations)
    // Plain typing with no chosen parent retains today's text-only workflow.

on manual destination edit:
    store the entered text and mark it manual, including an intentional clear

on parent chosen:
    take the last non-empty vault path segment from the current destination, if present
    otherwise use the native basename of the current source, if available
    remember the chosen parent; replace the directory portion of the destination
    preserve manual ownership of an edited child; an automatically derived child stays automatic
    if neither field supplied a child: show pending parent; wait for source or manual destination
    programmatic field updates do not dispatch a manual edit
```

A source ending in a filesystem root requires an explicit child name when using a chosen parent. Preserve the existing default suggestion for the original source-browse path. Test **compose-parent**, **compose-root**, **parent-first**, **manual-precedence**, **existing-default**. [Current dialog](../../src/settings.ts#L50) · [Existing suggestion](../../src/external_mount.ts#L502)

## 2. Choose a vault parent · VM-01, VM-05

```text
on Choose parent folder:
    enumerate loaded TFolder entries once for this picker opening
    include the vault root exactly once under the localised label "Vault root"
    show full vault paths for other choices
    omit folders with a dot-prefixed segment
    omit any path equal to or below a configured mount, comparing whole segments
    use the existing Windows case rule; App2 is a sibling of App
    let the existing fuzzy picker handle query edits, empty results, arrows and Enter
    selection updates the draft; Escape makes no change
    on dismissal return focus to the invoking form control if it is still mounted
```

Apply these choices through optional picker behaviour confined to the mount dialog. Other callers retain their existing folder list. Refresh configured paths at submission; on-disk links may also exist outside the settings list. Opening, typing and cancelling the picker perform no filesystem or settings writes. Test **picker-navigation**, **picker-cancel**, **eligibility**. [Picker](../../src/settings.ts#L27) · [Existing caller](../../src/main.ts#L59)

## 3. Submit the mapping · VM-04, VM-05

```text
on Mount:
    if already submitting: return
    mark busy before the first await; disable duplicate activation and edits while pending
    snapshot source and final destination
    try:
        require both values; normalise and validate using existing mount rules
        reject configured duplicate destinations or placement below a configured mount
        use the current mount list for this check, including Windows case handling
        await mountManager.createMount(record, configuredLinkType)  // section 4
        stage exactly one existing-format record for this mapping
        await settings persistence
        mark registration committed
    on validation or link failure:
        show the cause; retain both fields; allow correction, retry or cancel
    on settings-write failure:
        remove only this attempt's staged registration from memory
        keep the on-disk link; tell the user which vault path now exists
        keep both inputs so retry can verify and adopt the identical link
    finally:
        end busy state; unlock the form if it is still open
    if committed:
        close form, refresh settings and dashboard, and show success
        a display-refresh failure asks for refresh; it does not undo a saved registration
```

Keep the settings owner responsible for registration. The current callback closes the dialog before it can return a result, and `saveSettings("dashboard")` persists then refreshes. Give the modal an awaitable result and distinguish a failed write from a failed refresh. The existing `saveSettings("none")` provides the write-only phase; reuse the current dashboard refresh logic after commit. If two add dialogs can submit at once, serialise their registration step on the settings owner and repeat the duplicate check there. Removing a staged record must preserve other settings edits. On retry the manager checks the actual link target again; a changed target is a conflict. An externally dismissed modal must not direct focus or errors into disposed controls: report the outcome through settings/Notice. Test **single-submit**, **persist-retry**, **live-mapping**, **invalid-target**, **duplicate-and-adopt**, **link-denied**. [Registration](../../src/settings.ts#L668) · [Settings writer](../../src/main.ts#L525)

## 4. Prepare parents and recover from failure · VM-05, VM-06

```text
createMount:
    use existing desktop, source-directory, vault-boundary and final-path validation
    inspect the destination:
        identical unregistered link → reuse
        ordinary entry or different link → reject
        missing entry → continue
    created = empty list
    try:
        walk parent segments from the verified vault root
        for each segment:
            if it exists: require an ordinary directory; do not record it
            if it is missing: mkdir this single segment, without recursive mode
                if another writer won (EEXIST): validate that entry; do not record it
                on our successful mkdir: record the path and its directory identity
            propagate access/IO errors; only a missing entry takes the create branch
        revalidate the destination boundary immediately before linking
        create the link with the existing platform/link-type selection
    on any failure during preparation or linking:
        for each recorded directory deepest first:
            verify it remains under the vault, with ordinary ancestors and the same identity
            stop if ownership cannot be established or if the directory was replaced
            remove only with a nonrecursive empty-directory operation
            stop on nonempty or inaccessible entries
        report the original error, including any incomplete cleanup as secondary detail
```

The current filesystem wrapper exposes recursive mkdir, and its convenience stat helpers collapse all errors into a missing result. Narrowly extend the parent-preparation calls to distinguish existence, type and identity. Use filesystem-provided identity where reliable. If identity cannot be verified, leave the empty directory. Path-based checks cannot guarantee atomicity against another process continually replacing directory entries; the fixture evidence covers ordinary concurrent creation and population. No cleanup traverses the external source. Test **existing-parent**, **owned-chain**, **concurrent-content**. [Current creation](../../src/external_mount.ts#L164) · [Boundary check](../../src/external_mount.ts#L339) · [Current cleanup](../../src/external_mount.ts#L379)

## Verification after approval

1. Pin the cleanup failure cases in the existing temporary-filesystem fixture, then the pure path cases. Observe each intended failure before implementing the corresponding change.
2. Exercise the delayed and failed operations with a dialog/settings test double. Check the visible state, filesystem state and registration count independently.
3. Run the existing npm test, lint and build commands from the repository root. In a disposable Windows vault, verify VM-01 keyboard/focus behaviour, the narrow dialog, a resolved external file, a persisted **Linked** row after reopening and a mapping created by an earlier version. Record desktop evidence separately.

Gregory approved this pseudocode. Implementation and verification results are recorded in the [implementation plan](../implementation-plan.md).
