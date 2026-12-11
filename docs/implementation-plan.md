---
type: implementation-plan
project: gd-obsidian-codespace
status: folder-browser-verified
date: 2026-12-11
baseline: 6fc704bc
tags: [obsidian, external-mounts, editor, terminal]
---

# Code Space implementation plan

**First delivery:** the vault-folder browser, including safe failure recovery. The [feature spec](vault-folder-browser.md) defines VM-01 through VM-06. The six product-audit findings follow as independent work items. Editor draft recovery has the highest consequence among them.

## Design for the folder browser

Use a **functional core with an imperative shell**. Choosing a source, choosing a parent and editing the destination are ordinary form events. A pure TypeScript function can decide the proposed destination without access to Obsidian, disk or settings. The modal owns that draft and focus. The existing `ExternalMountManager` acts as the **facade** for filesystem checks and link operations. The settings callback owns registration and persistence. This keeps preview and submission distinct and leaves one authority for deciding whether the disk operation is valid.

```text
Source field / vault folder picker / manual destination
                     ↓
             In-memory mount draft → editable vault-relative path
                     ↓ Mount
      Settings callback → ExternalMountManager → filesystem link
                     ↓
        Persist mount record → refresh dashboard → close dialog
```

A concrete example of the proposed pure boundary, expressed as a TypeScript acceptance case:

```typescript
expect(chooseMountParent(
  { sourcePath: "D:\\Repos\\Tools\\gd-tool-harness", mountPath: "External/harness-docs" },
  "Work/Projects/Tools.Harness"
).mountPath).toBe("Work/Projects/Tools.Harness/harness-docs");
```

Use a small draft value to distinguish an unselected parent, an explicitly selected vault root and a manual destination. An omitted parent preserves the current source-picker default. Selecting a parent replaces the directory portion, keeping the final name. When the parent is chosen first, show it as pending and derive the child when a source is supplied. Compute native basenames at the platform boundary and compose vault paths with forward slashes. Separate manual field edits from programmatic updates so new source input cannot overwrite a user's chosen name.

The folder browser needs a single selection callback, a predicate for eligible folders and a root label. Reuse the current fuzzy picker. Apply mount-specific options only in this dialog. Loaded-folder enumeration from the picker is adequate for this slice. A persistent folder index, interchangeable link strategies and a class for each form state would add maintenance without removing a current decision. [Shared picker and mount form](../src/settings.ts#L27) · [Other picker caller](../src/main.ts#L59) · [Current path suggestion](../src/external_mount.ts#L502)

## Implementation order for the first delivery

| Step | Change | Evidence required before moving on |
|---|---|---|
| 1. Protect the selected parent · VM-06 | Replace the upward prune-to-vault-root on failed link creation. Record only directories this attempt actually creates while preparing the target, and remove those in reverse order only while empty and still owned by the attempt. Existing parents and directories created by a competing operation are outside the cleanup set. Preserve the original link error. | Force a link failure under an existing empty parent, under newly created nested parents, and after another writer adds content. The existing parent and other writer's content survive. Exercise the existing identical-link and mismatched-link cases. [Creation](../src/external_mount.ts#L203) · [Cleanup](../src/external_mount.ts#L379) · [Existing temporary fixtures](../tests/external_mount.test.ts#L33) |
| 2. Specify destination composition · VM-02, VM-03 | Add pure tests, then implement the small draft operations. Retain the current automatic `External/<name>` suggestion, including configured-name collisions. A deliberately picked destination stays visible for correction if occupied. Keep fully typed paths available. | Table-driven tests cover source first, parent first, explicit root, trailing separators, spaces, repeated parent selection, typed rename and source change after a manual edit. [Current suggestion tests](../tests/external_mount.test.ts#L164) |
| 3. Connect the picker · VM-01, VM-05 | Add **Choose parent folder…** beside the destination field. Offer root once. Filter hidden segments, configured mount roots and their descendants by path segment. Keep similarly named siblings selectable. Revalidate the actual destination at submission because the folder list can go stale. Localise labels using the existing locale structure. | Keyboard select, Escape, empty search and return focus. Try two folders with the same leaf name, a configured mount named `App` and an eligible sibling named `App2`. Confirm existing new-file and settings pickers behave as before. [Picker](../src/settings.ts#L27) · [Mount boundary](../src/external_mount.ts#L339) |
| 4. Await mount and registration · VM-04, VM-05 | Change the modal's void callback into an awaited operation. Guard the in-flight submission before any await. The settings owner checks duplicates, creates or recognises the identical link, persists one record, then refreshes. Close on success. A rejected operation retains the fields and explains which step failed. | Test double-submit, occupied destination, permission failure and success. Inject a settings-write failure **after** link creation. Restore in-memory registration on failed persistence so retry can adopt the existing identical link. Do not remove a pre-existing identical link. After retry and reopening settings, confirm one link and one persisted record. [Current submit](../src/settings.ts#L129) · [Registration](../src/settings.ts#L668) · [Persistence before refresh](../src/main.ts#L525) |
| 5. Verify the complete desktop journey | Run focused Vitest cases, the existing suite, lint and build. In a disposable Windows vault, verify source → parent → edit name → Mount, reverse selection order, existing mappings and the narrow dialog from the supplied screenshot. | Record exact checkout, commands and results. Separately record the live vault-relative path, resolved external target and persisted row after reopening. Confirm cancellation created nothing. A successful build alone does not establish keyboard, link or persistence behaviour. |

**Release and reversal:** This slice uses the existing mount record and desktop permissions. A prior plugin version can read newly created mappings. Rolling back the plugin leaves user-created links in place. Use the existing guarded Remove action when the user explicitly wants to unmount.

## Independent audit work after the picker

| Order | Finding and pattern choice | Implementation and acceptance |
|---|---|---|
| 1 | **Dirty editor close.** Use an explicit save outcome inside the existing serialised save loop. Preserve the host-facing save signature. | Distinguish saved, deliberately reloaded, cancelled and failed. On close preserve the latest still-dirty text before the editor is destroyed. Before building persistent recovery, verify the host close lifecycle and agree where local drafts may live, how simultaneous views are distinguished, and when drafts expire. Test conflict cancellation, encoding cancellation, denied write, a concurrent edit during save, and deliberate reload. Reopening offers the exact unsaved text while leaving the external file intact. [Save](../src/code_view.ts#L1141) · [Close](../src/code_view.ts#L1688) · [I/O tests](../tests/code_view_io.test.ts) |
| 2 | **Terminal lifetime.** Make the existing ownership contract explicit. This is a copy and verification fix that can ship independently. | Describe hide/show, transfer and host closure in README and the available controls. Verify with a disposable shell that hiding preserves the PID, transfer keeps it running, and closing the owning host terminates its group without affecting another host. Persistent sessions after closure would be a separate product decision. [README](../README.md#L147) · [Ownership](../src/terminal/terminal_panel.ts#L111) · [Disposal](../src/terminal/session_manager.ts#L117) |
| 3 | **Overlapping mount sources.** Add one canonical-path policy to the existing mount boundary. | Check equal and parent/child real sources in both directions on add, restore and relink. Exclude the record being repaired. Cover Windows case, sibling names with a shared prefix, and two concurrent submissions. Keep legacy overlapping entries visible for correction. Verify rejected operations do not change links. [Source validation](../src/external_mount.ts#L333) · [Restore](../src/settings.ts#L540) |
| 4 | **Moved repository.** Reuse the source picker and guarded link operations behind **Locate source folder**. Depends on the canonical-path policy. | Validate the replacement before changing the old mapping. Keep mount ID and vault path stable. Refuse mismatched targets. Define recovery at each boundary, including replacement-link or settings-write failure. A note made before a disposable repository moves must resolve at the same path afterwards. [Relink](../src/external_mount.ts#L264) · [Settings action](../src/settings.ts#L621) |
| 5 | **Note → exact source range.** Represent the reference as a vault-relative path plus optional line range. Use that value for formatting and for navigation in the chosen leaf. | Add dashboard copy-link and editor selection-to-embed actions. Pass the parsed range through header navigation. Let the destination editor apply the clamped range once its decoded document is ready. Reuse the outline selection behaviour without relying on its fixed delay. Preserve PDF expansion and existing modifier destinations. Verify duplicate basenames across two mounts, spaces, EOF, Reading view, Live Preview, keyboard activation, current tab, new tab, split and window. [Embed handler](../src/code_embed.ts#L909) · [Outline selection](../src/outline_view.ts#L227) · [Decoded load](../src/code_view.ts#L861) |
| 6 | **Independent editor and terminal fonts.** Extend the existing settings propagation. CodeMirror and xterm each apply the family through their own rendering API. | Normalise absent or empty preferences to theme inheritance. Scope the editor family to editable surfaces including the fenced-block modal. Preserve preview typography. Feed the terminal family through initial creation and all-session updates. Avoid resetting per-session zoom on a family-only change. Wait for the owning document’s fonts, then refit; discard stale work after view transfer or disposal. Verify fallback, theme reset, unchanged shell PID/scrollback, session switching, pop-out, WebGL and DOM, prompt icons, cursor alignment and wrapping at 100% and 125%. [Settings fan-out](../src/main.ts#L525) · [Shared editor/preview CSS](../styles.css#L76) · [Terminal settings](../src/terminal/terminal_component.ts#L230) · [Font fallback](../src/terminal/terminal_theme.ts#L125) |

Only locating a moved repository depends on another audit item. Range navigation and typography can be prioritised independently. Each item should land with its own acceptance evidence so a mount change never gates shipping a verified editor or terminal fix.

**Folder browser delivered locally.** Gregory approved the pseudocode. Implemented VM-01 through VM-06 on `main` over `6fc704bc`. The six broader audit items remain in the backlog.

| Verification | Result |
|---|---|
| Red regression | An injected link failure removed the pre-existing empty parent on the baseline. The regression fixture now passes, including concurrent population and a competing mkdir. |
| Automated | `npm run test` passed 170 tests across 21 files. `npm run lint` and `npm run build` passed. |
| Desktop | In an isolated Windows Obsidian 1.15.1 profile, verified root and nested choices, duplicate folder names, Escape focus return, both selection orders, an edited child name, narrow-dialog control bounds at 464 px, cancellation and an occupied destination. |
| Partial failure | An injected settings-write failure retained both fields and the link. Retrying persisted one registration. The mounted TypeScript file was indexed in Obsidian and resolved to the external fixture. |
| Final bundle | SHA-256 `94c3cf61bde49109e76670f4df2bc05114fe616302f9de8439a3aaa310702c96` matched the checkout build and fixture copy. After reloading the plugin and reopening settings, the previous-format mapping and new entries showed **Linked**. A further source-first mount resolved correctly. |

Verification used a disposable vault. No release or installation into the Knowledge vault was performed.
