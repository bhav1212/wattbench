import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
test("run a new workload, export aggregate data and reopen it", async ({
	page,
}, info) => {
	await page.goto("/");
	const w = {
		train: [
			{ text: "wooden table", label: "object" },
			{ text: "bright sky", label: "weather" },
		],
		test: [
			{ text: "wooden chair", label: "object" },
			{ text: "cloudy sky", label: "weather" },
		],
	};
	await page
		.locator("#file")
		.setInputFiles({
			name: "mine.json",
			mimeType: "application/json",
			buffer: Buffer.from(JSON.stringify(w)),
		});
	await expect(page.locator("#status")).toContainText("Loaded your");
	await page.locator("#run").click();
	await expect(page.locator("#rows tr")).toHaveCount(3);
	const dl = page.waitForEvent("download");
	await page.locator("#save").click();
	const f = info.outputPath("result.json");
	await (await dl).saveAs(f);
	const r = JSON.parse(await readFile(f, "utf8"));
	expect(r.rows[0].count).toBe(6);
	await page.locator("#report").setInputFiles(f);
	await expect(page.locator("#status")).toContainText("imported measurements");
});
