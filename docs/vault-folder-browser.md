---
type: feature-spec
project: gd-obsidian-codespace
status: pending-approval
date: 2026-12-11
baseline: 6fc704bc
tags: [obsidian, external-mounts]
---

# Choose a vault folder for an external mount

**Outcome.** In Settings → Code Space → External folders → Add external folder, a desktop user can place a repository under an existing vault folder without typing its ancestry. Add **Choose parent folder…** beside **Mount location in vault**. Keep the final destination visible and editable before the user presses **Mount**.

**Mapping decision for sign-off.** Selecting `Work/Projects/Tools.Harness` for `D:\Repos\Tools\gd-tool-harness` proposes `Work/Projects/Tools.Harness/gd-tool-harness`. The chosen folder is the parent. The mount is a child entry with its own name. This follows the mappings in the supplied screenshot and the mount manager’s rule that an ordinary existing directory cannot be the link destination.

## Current behaviour and dependencies

The screenshot shows Browse beside the external source and a text-only destination. The source picker suggests `External/<source name>` when the destination is empty. The plugin already provides a keyboard-searchable Obsidian folder picker displaying full vault paths. Use it with destination-specific filtering. Keep other callers’ folder choices intact. The dialog currently closes before asynchronous validation and mount creation, so a failed submission loses the form. [Dialog and picker](https://github.com/gmifsud/gd-obsidian-codespace/blob/6fc704bc/src/settings.ts#L27) · [Submit](https://github.com/gmifsud/gd-obsidian-codespace/blob/6fc704bc/src/settings.ts#L129) · [Mount and persist](https://github.com/gmifsud/gd-obsidian-codespace/blob/6fc704bc/src/settings.ts#L668)

## Requirements and acceptance

| ID | Given / when | Observable result and verification |
|---|---|---|
| VM-01 | From the destination row, open the picker by keyboard or mouse and search for a folder name shared by two branches. | Show full vault-relative folder paths and an explicit **Vault root** choice. Arrow keys and Enter select. Escape dismisses only the picker, returns focus to the form and preserves both fields. A query with no matches allows another search. No disk or settings writes occur while browsing. |
| VM-02 | With the example source selected, choose the example parent. Repeat after manually changing the final name to `harness-docs`, and once with Vault root. | Show the exact example mapping above. On a subsequent parent choice retain the edited final name, replacing only its parent. At root show just the final name, without a leading slash. Preserve spaces and use vault-style separators. |
| VM-03 | Choose the parent before entering a source, then browse or type the external directory. Alternatively complete the original text-only workflow. | Show the pending parent until a source name is available, then derive the child once. A manual destination edit takes precedence over later source changes. The existing source-first default and fully typed paths remain available. No mount exists until **Mount**. |
| VM-04 | Select a valid destination and press Mount, including a rapid second click. | Indicate work in progress and submit once. Success creates the expected link, persists one existing-format mount record, closes the form and shows the mapping in settings. Reopen settings and verify the external files appear at that vault path. Use a disposable fixture. |
| VM-05 | A destination is already occupied, a permitted parent becomes unsafe after selection, or the OS denies link creation. | Omit configured mount roots, their descendants and hidden folders from picker choices. Reapply existing filesystem checks at submit for typed and picked paths. On rejection show the cause, retain both fields and allow correction or cancellation. Never replace an occupied directory. Preserve existing handling of an identical link versus a registered duplicate. |
| VM-06 | Select an existing empty parent, then simulate link creation failure after parent preparation. | The selected parent and every pre-existing ancestor still exist. Only empty directories actually created by this attempt are eligible for cleanup. Verify with a forced failure in a temporary vault. The current cleanup walks upwards from the parent and can remove a pre-existing empty directory. [Creation](https://github.com/gmifsud/gd-obsidian-codespace/blob/6fc704bc/src/external_mount.ts#L203) · [Cleanup](https://github.com/gmifsud/gd-obsidian-codespace/blob/6fc704bc/src/external_mount.ts#L379) |

## Delivery and reversal

1. Pin destination composition and failure cleanup with fixture tests. Reuse the current mount manager as the authority for filesystem checks.
2. Connect the vault picker and async submit result to the existing dialog. Localise the new labels and verify the second control fits the narrow dialog in the screenshot.
3. Exercise the acceptance cases on Windows with a disposable external directory before release. Check keyboard focus, a denied write, and an existing mount created by the previous version.

The feature uses the existing desktop vault user’s permissions, loaded folder list and persisted mount format. It needs no new service, folder index, migration or permission. Existing records remain readable after rollback. Scope is the **Add external folder** dialog and the cleanup needed to protect its selected parent. Creating ordinary vault folders from the picker, repointing mounts, mapping onto an occupied directory, and editor or terminal changes are outside this delta.

**Status.** Proposed for Gregory’s sign-off. The screenshot and checkout establish current behaviour. Acceptance cases describe future verification.
