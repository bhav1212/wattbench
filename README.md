# WattBench
![Status: alpha](https://img.shields.io/badge/status-alpha-8e711b)

Compare correctness, latency and **measured** CPU package energy without pretending every machine has a wattmeter. [Open the bench](https://bhav1212.github.io/wattbench/).

![Actual three-model browser benchmark; unavailable energy is explicit](docs/demo.png)
## Problem and features
The fastest or largest model may not be the best fit for a task. Run three small classifiers in the browser or compare your installed local Ollama models with the Python collector. Both accept the same labeled workload. Reports include exact-label accuracy, median and p95 request latency, workload fingerprint and nullable joules. Reopen or download reports without sending prompts or outputs to a server.
## Quickstart
Use the live app with its invented workload or upload your own JSON containing `train` and `test` arrays of `{ "text": "...", "label": "..." }`. Train/test text overlap is rejected. To host locally with Node 22.18+, run `npm ci && npm run dev`.

For actual local language models, start Ollama on your machine, use model names from `ollama list`, and run from a clone with Python 3.10+:
```sh
python3 scripts/wattbench.py --models MODEL_A MODEL_B --workload public/workload.json --out result.json
```
Open `result.json` in the viewer. To require a real sensor reading, add `--energy package`. That mode fails explicitly if counters are absent or unreadable; rerun without it for latency and quality only. No model is downloaded and no permissions are elevated by this tool.
## Configuration and interpretation
The collector uses loopback only, [Ollama generate](https://docs.ollama.com/api/generate), temperature zero, a fixed seed, one warm-up per model and 1–10 repetitions. Labels are exact-match, not open-ended answer grading. Package measurements use readable Linux [powercap](https://docs.kernel.org/power/powercap/powercap.html) top-level package counters; subdomains are excluded to avoid double counting and polling handles single wraps. Readings include other system activity and exclude separate GPU/display power. Use a quiet dedicated machine. Do not compare unlike workloads, timing methods or sensor scopes. Browser timers are coarse and may round to zero; browser results **never** report energy. Reports omit raw text, answers, hostnames and file paths.
## Architecture
```mermaid
flowchart LR
  Workload --> Browser[Three fitted classifiers]
  Workload --> Local[Loopback Ollama collector]
  Sensors -->|optional| Local
  Browser --> Report
  Local --> Report
```
## Roadmap
External meter import and confidence intervals across independent runs.
## Contributing and license
[Contributing](CONTRIBUTING.md) · [MIT](LICENSE). CI uses a local protocol fixture, not a claim that hardware energy was measured on the runner.
