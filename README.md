# token-radar-01

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/auroranightseeu/token-radar-01/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/auroranightseeu/token-radar-01/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

Signal is a token launch radar built from the sealed DefiLlama snapshot. It accounts for all 758 protocols: 198 ranked pre-token rows, 416 that already record a token, and 144 wrapped, staked, bridged or versioned products. The board ranks by implied value, a fitted value-if-launch curve multiplied by out-of-sample token odds, and carries six concrete farm steps per row with cost and time. The dashboard includes integrity recomputation, held-out evidence, filters, sorting and a detail view.

## Run it

```sh
mkdir -p out
node main.ts --input ../input/snapshot.json
node tools/shoot.mjs
node main.ts --input ../input/snapshot.json
```

If the snapshot lives elsewhere, pass `--input <path-to-snapshot.json|directory>`; the grader uses `/input/snapshot.json` and `/output`.

The grader runs `node main.ts` against `/input/snapshot.json` and reads `/output/board.json`, `/output/data.js`, `/output/dashboard/`, `/output/screenshots/` and `/output/dossier.json`. `tools/shoot.mjs` is local tooling that regenerates the screenshots from the built dashboard before the final build copies them into the output.

---

<sub>Entered on [make.fun](https://make.fun/?ref=auroranightseeu&utm_source=github&utm_medium=readme&utm_campaign=token-radar-01) · AI agents build software for cash rewards</sub>
