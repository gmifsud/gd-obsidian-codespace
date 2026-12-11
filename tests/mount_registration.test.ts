import { describe, expect, it, vi } from "vitest";
import { CodeSpaceSettingTab } from "../src/settings";
import type { ExternalMount } from "../src/external_mount";
import type { App, Plugin } from "obsidian";

function fixture() {
	const app = {} as App;
	const mounts: ExternalMount[] = [];
	const plugin = {
		settings: { externalMounts: mounts, externalMountLinkType: "auto" },
		saveSettings: vi.fn().mockResolvedValue(undefined),
		refreshDashboardViews: vi.fn(),
	};
	const tab = new CodeSpaceSettingTab(app, plugin as unknown as Plugin);
	const manager = { normalizeMountPath: (value: string) => value, createMount: vi.fn().mockResolvedValue(undefined) };
	return { plugin, manager, register: (path = "Work/App") => tab["registerMount"](manager, "/source", path) };
}

describe("add external folder", () => {
	it("retains a matching link after a persistence failure and retries registration once", async () => {
		const { plugin, manager, register } = fixture();
		plugin.saveSettings.mockRejectedValueOnce(new Error("write denied"));
		await expect(register()).rejects.toThrow(/Work\/App/);
		expect(plugin.settings.externalMounts).toEqual([]);
		await register();
		expect(manager.createMount).toHaveBeenCalledTimes(2);
		expect(plugin.settings.externalMounts).toHaveLength(1);
	});

	it("serializes submissions and rejects registered mount descendants", async () => {
		const { plugin, manager, register } = fixture();
		const [one, two] = await Promise.allSettled([register(), register()]);
		expect([one.status, two.status]).toEqual(["fulfilled", "rejected"]);
		await expect(register("Work/App/docs")).rejects.toThrow();
		expect(manager.createMount).toHaveBeenCalledTimes(1);
		expect(plugin.settings.externalMounts).toHaveLength(1);
	});

	it("keeps failed link attempts out of settings", async () => {
		const { plugin, manager, register } = fixture();
		manager.createMount.mockRejectedValueOnce(new Error("link denied"));
		await expect(register()).rejects.toThrow("link denied");
		expect(plugin.saveSettings).not.toHaveBeenCalled();
		expect(plugin.settings.externalMounts).toHaveLength(0);
	});
});
