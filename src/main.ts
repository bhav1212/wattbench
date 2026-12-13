import { run, report, workload, type Work, type Report } from "./bench";
import "./style.css";
const el = <T extends HTMLElement>(id: string) =>
		document.getElementById(id) as T,
	msg = (s: string) => {
		el("status").textContent = s;
	};
let custom: Work | null = null,
	current: Report | null = null;
function show(r: Report) {
	report(r);
	current = r;
	el("results").hidden = false;
	el("rows").replaceChildren();
	el("method").textContent =
		`${r.engine} · ${r.repeats} repeat(s) · workload ${r.workload.slice(0, 12)}`;
	el("energy").textContent = r.energy_note;
	for (const row of r.rows) {
		const tr = document.createElement("tr");
		for (const v of [
			row.model,
			`${row.correct}/${row.count}`,
			row.median_ms.toFixed(3),
			row.p95_ms.toFixed(3),
			row.joules === null
				? "Not measured"
				: (row.joules / row.count).toPrecision(4),
		]) {
			const td = document.createElement("td");
			td.textContent = v;
			tr.append(td);
		}
		el("rows").append(tr);
	}
}
function guard(fn: () => Promise<void>) {
	return () =>
		fn().catch((e: Error) => {
			msg(e.message);
		});
}
async function fileJSON(id: string) {
	const f = el<HTMLInputElement>(id).files?.[0];
	if (!f || f.size > 1e6) throw Error("Choose a JSON file under 1 MB.");
	return JSON.parse(await f.text());
}
el("file").onchange = guard(async () => {
	custom = workload(await fileJSON("file"));
	current = null;
	el("results").hidden = true;
	msg(
		`Loaded your ${custom.train.length} training and ${custom.test.length} evaluation cases.`,
	);
});
el("report").onchange = guard(async () => {
	show(report(await fileJSON("report")));
	msg("Displaying imported measurements, not a new inference run.");
});
el("run").onclick = guard(async () => {
	const b = el<HTMLButtonElement>("run");
	b.disabled = true;
	try {
		msg("Running on this device…");
		let w = custom;
		if (!w) {
			const r = await fetch("./workload.json");
			if (!r.ok) throw Error("Example data unavailable.");
			w = workload(await r.json());
		}
		show(await run(w, el<HTMLInputElement>("repeats").valueAsNumber));
		msg("Completed on this device. Warm-up excluded.");
	} finally {
		b.disabled = false;
	}
});
el("save").onclick = () => {
	if (!current) return;
	const u = URL.createObjectURL(
			new Blob([JSON.stringify(current, null, 2)], {
				type: "application/json",
			}),
		),
		a = document.createElement("a");
	a.href = u;
	a.download = "wattbench-report.json";
	a.click();
	setTimeout(() => URL.revokeObjectURL(u), 1500);
};
