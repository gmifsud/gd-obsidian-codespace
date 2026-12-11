import { createRequire } from "node:module";
import { beforeAll, describe, expect, it } from "vitest";
import { emptyMountDraft, chooseParent, changeDestination, changeSource, eligibleParent } from "../src/mount_draft";

beforeAll(() => Object.assign(window, { require: createRequire(import.meta.url) }));

describe("external mount draft", () => {
	it("retains the edited child when choosing a new parent or root", () => {
		const edited = changeDestination(emptyMountDraft(), "External/harness docs");
		const picked = chooseParent(edited, "Work/Projects");
		expect(picked.destination).toBe("Work/Projects/harness docs");
		expect(chooseParent(picked, "").destination).toBe("harness docs");
		expect(changeSource(picked, "/some/other", false, []).destination).toBe(picked.destination);
	});

	it("holds the pending parent until a typed or browsed source supplies a name", () => {
		const pending = chooseParent(emptyMountDraft(), "Work/Projects");
		expect(pending.destination).toBe("");
		for (const browse of [false, true]) {
			expect(changeSource(pending, "/repos/app/", browse, []).destination).toBe("Work/Projects/app");
		}
		expect(changeSource(pending, "/", true, []).destination).toBe("");
	});

	it("preserves the original browse suggestion and manual clear", () => {
		const suggested = changeSource(emptyMountDraft(), "/repos/app", true, ["External/app"]);
		expect(suggested.destination).toBe("External/app-2");
		expect(changeSource(changeDestination(suggested, ""), "/repos/tool", true, []).destination).toBe("");
	});

	it("filters whole path segments including Windows case variants", () => {
		const mounts = ["External/App"];
		expect(["", "External/App2"].every(path => eligibleParent(path, mounts, true))).toBe(true);
		for (const path of ["External/App", "external/app/src", "deep/.hidden/sub"]) {
			expect(eligibleParent(path, mounts, true)).toBe(false);
		}
	});
});
