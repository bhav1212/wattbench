export type Item = { text: string; label: string };
export type Work = { train: Item[]; test: Item[] };
export type Result = {
	model: string;
	correct: number;
	count: number;
	median_ms: number;
	p95_ms: number;
	joules: number | null;
};
export type Report = {
	version: 1;
	engine: string;
	workload: string;
	repeats: number;
	energy_note: string;
	rows: Result[];
};
export function workload(x: unknown): Work {
	const w = x as Work;
	if (
		!w ||
		!Array.isArray(w.train) ||
		!Array.isArray(w.test) ||
		w.train.length < 2 ||
		!w.test.length ||
		w.train.length > 250 ||
		w.test.length > 100
	)
		throw Error("Use 2–250 training and 1–100 test records.");
	for (const r of [...w.train, ...w.test])
		if (
			typeof r?.text !== "string" ||
			!r.text.trim() ||
			r.text.length > 1000 ||
			typeof r.label !== "string" ||
			!r.label.trim() ||
			r.label.length > 60
		)
			throw Error("Each record needs a short text and label.");
	const labels = new Set(w.train.map((v) => v.label));
	if (labels.size < 2 || w.test.some((v) => !labels.has(v.label)))
		throw Error(
			"Training must cover every evaluation label and at least two classes.",
		);
	if (
		w.test.some((v) =>
			w.train.some(
				(t) => t.text.trim().toLowerCase() === v.text.trim().toLowerCase(),
			),
		)
	)
		throw Error("Keep test texts separate from training examples.");
	return w;
}
const tokenize = (s: string) => s.toLowerCase().match(/[\p{L}\d]+/gu) ?? [];
type Vec = Map<string, number>;
function vec(words: string[]) {
	const v: Vec = new Map();
	for (const t of words) v.set(t, (v.get(t) ?? 0) + 1);
	return v;
}
const dot = (a: Vec, b: Vec) =>
	[...a].reduce((s, [k, v]) => s + v * (b.get(k) ?? 0), 0);
const cos = (a: Vec, b: Vec) =>
	dot(a, b) / (Math.sqrt(dot(a, a) * dot(b, b)) || 1);
export function models(train: Item[]) {
	const docs = train.map((t) => ({ ...t, v: vec(tokenize(t.text)) })),
		labels = [...new Set(train.map((t) => t.label))].sort(),
		vocab = new Set(train.flatMap((t) => tokenize(t.text))),
		groups = labels.map((l) => {
			const group = docs.filter((r) => r.label === l);
			const features = vec(group.flatMap((r) => tokenize(r.text)));
			return {
				l,
				n: group.length,
				features,
				total: [...features.values()].reduce((s, v) => s + v, 0),
			};
		});
	const pick = (score: (g: (typeof groups)[number]) => number) =>
		groups.map((g) => ({ l: g.l, s: score(g) })).sort((a, b) => b.s - a.s)[0].l;
	return [
		{
			name: "Nearest document",
			predict: (s: string) => {
				const v = vec(tokenize(s));
				return docs
					.map((d) => ({ l: d.label, s: cos(d.v, v) }))
					.sort((a, b) => b.s - a.s)[0].l;
			},
		},
		{
			name: "Class centroid",
			predict: (s: string) => {
				const v = vec(tokenize(s));
				return pick((g) => cos(v, g.features));
			},
		},
		{
			name: "Multinomial Bayes",
			predict: (s: string) => {
				const words = tokenize(s).filter((w) => vocab.has(w));
				return pick(
					(g) =>
						Math.log(g.n / train.length) +
						words.reduce(
							(sum, w) =>
								sum +
								Math.log(
									(1 + (g.features.get(w) ?? 0)) / (g.total + vocab.size),
								),
							0,
						),
				);
			},
		},
	];
}
export function quantile(a: number[], q: number) {
	return [...a].sort((x, y) => x - y)[Math.max(0, Math.ceil(q * a.length) - 1)];
}
export async function run(w: Work, repeats: number): Promise<Report> {
	workload(w);
	if (!Number.isInteger(repeats) || repeats < 1 || repeats > 10)
		throw Error("Choose 1–10 repetitions.");
	const normalized = JSON.stringify({
		train: w.train.map(({ text, label }) => ({ text, label })),
		test: w.test.map(({ text, label }) => ({ text, label })),
	});
	const digest = [
		...new Uint8Array(
			await crypto.subtle.digest(
				"SHA-256",
				new TextEncoder().encode(normalized),
			),
		),
	]
		.map((x) => x.toString(16).padStart(2, "0"))
		.join("");
	const rows: Result[] = [];
	for (const m of models(w.train)) {
		m.predict(w.test[0].text);
		let correct = 0;
		const times: number[] = [];
		for (let i = 0; i < repeats; i++)
			for (const r of w.test) {
				const start = performance.now(),
					guess = m.predict(r.text);
				times.push(performance.now() - start);
				correct += Number(guess === r.label);
			}
		rows.push({
			model: m.name,
			correct,
			count: times.length,
			median_ms: quantile(times, 0.5),
			p95_ms: quantile(times, 0.95),
			joules: null,
		});
		await new Promise((r) => setTimeout(r, 0));
	}
	return {
		version: 1,
		engine: "browser classifiers",
		workload: digest,
		repeats,
		energy_note:
			"Not measured. A browser cannot read CPU package energy counters. Sub-millisecond timings may round to zero.",
		rows,
	};
}
export function report(v: unknown): Report {
	const r = v as Report;
	if (
		!r ||
		r.version !== 1 ||
		typeof r.engine !== "string" ||
		typeof r.energy_note !== "string" ||
		typeof r.workload !== "string" ||
		!/^[a-f0-9]{64}$/.test(r.workload) ||
		!Number.isInteger(r.repeats) ||
		r.repeats < 1 ||
		!Array.isArray(r.rows) ||
		!r.rows.length ||
		r.rows.length > 32
	)
		throw Error("Not a WattBench v1 report.");
	for (const row of r.rows)
		if (
			typeof row.model !== "string" ||
			!Number.isInteger(row.count) ||
			row.count < 1 ||
			!Number.isInteger(row.correct) ||
			row.correct < 0 ||
			row.correct > row.count ||
			![row.median_ms, row.p95_ms].every((x) => Number.isFinite(x) && x >= 0) ||
			row.p95_ms < row.median_ms ||
			(row.joules !== null && (!Number.isFinite(row.joules) || row.joules < 0))
		)
			throw Error("Invalid measurement row.");
	return r;
}
