import { normalizePath } from "obsidian";
import { mountSourceName, suggestMountPath } from "./external_mount";

type MountDraft = {
	source: string;
	destination: string;
	parent?: string;
	manual: boolean;
};

export function emptyMountDraft(): MountDraft {
	return { source: "", destination: "", manual: false };
}

function childPath(parent: string, name: string): string {
	return parent && name ? parent + "/" + name : name;
}

export function changeSource(draft: MountDraft, source: string, browsed: boolean, existing: string[]): MountDraft {
	let destination = draft.destination;
	if (!draft.manual) {
		if (draft.parent !== undefined) destination = childPath(draft.parent, mountSourceName(source));
		else if (browsed && !destination) destination = suggestMountPath(source, existing);
	}
	return { ...draft, source, destination };
}

export function changeDestination(draft: MountDraft, destination: string): MountDraft {
	return { ...draft, manual: true, destination };
}

export function chooseParent(draft: MountDraft, parent: string): MountDraft {
	const child = normalizePath(draft.destination.trim()).split("/").filter(Boolean).pop() || mountSourceName(draft.source);
	return { ...draft, parent, destination: childPath(parent, child) };
}

export function eligibleParent(path: string, mountPaths: string[], ignoreCase: boolean): boolean {
	const key = (value: string) => {
		const normalized = normalizePath(value).replace(/^\/+|\/+$/g, "");
		return ignoreCase ? normalized.toLowerCase() : normalized;
	};
	const parent = key(path);
	return !parent.split("/").some(part => part.startsWith(".")) && !mountPaths.some(mount => {
		const root = key(mount);
		return root !== "" && (parent === root || parent.startsWith(root + "/"));
	});
}
