import { expect, it } from "vitest";
import { workload, run, report } from "../src/bench";
const data = {
	train: [
		{ text: "red apple", label: "fruit" },
		{ text: "blue bus", label: "vehicle" },
	],
	test: [
		{ text: "apple tree", label: "fruit" },
		{ text: "bus ride", label: "vehicle" },
	],
};
it("runs fitted models on distinct evaluation rows without inventing joules", async () => {
	const r = await run(workload(data), 2);
	expect(r.rows).toHaveLength(3);
	for (const row of r.rows) {
		expect(row.count).toBe(4);
		expect(row.correct).toBe(4);
		expect(row.joules).toBeNull();
	}
	expect(report(r)).toEqual(r);
	expect(JSON.stringify(r)).not.toContain("apple tree");
});
it("rejects leakage and impossible reported metrics", async () => {
	expect(() => workload({ ...data, test: data.train })).toThrow(/separate/);
	const r = await run(data, 1);
	r.rows[0].joules = -1;
	expect(() => report(r)).toThrow(/measurement/);
});
