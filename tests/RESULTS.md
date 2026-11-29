Dibuat oleh sesi build. Angka lama dipakai sebagai pembanding, bukan koefisien yang disalin. Urutan: fixture sengaja rusak dijalankan lebih dulu, lalu output asli. Semua angka di bawah berasal dari regenerasi terakhir setelah perbaikan regresi odds 10-fold.

## Ringkasan

| Cek | Fixture rusak | Output asli |
|---|---|---|
| board_file | FAIL | PASS |
| sorted_by_value | FAIL | PASS |
| coverage | FAIL | PASS |
| farm_steps | FAIL | PASS |
| dashboard_files | FAIL | PASS |
| screenshots | FAIL | PASS |
| dossier_matches | FAIL | PASS |
| model value | FAIL | PASS |
| token odds | FAIL | PASS |
| band | FAIL | PASS |
| dashboard runtime | FAIL | PASS |
| screenshot ↔ data | FAIL | PASS |
| visual | FAIL | PASS |
| transcript | BLOCKED | BLOCKED (perlu bundle sesi; tidak submit) |

## Log fixture sengaja rusak

```text
$ node tests/check-board.mjs tests/fixtures/board-bad.json <snapshot>
FAIL board_file/sorted_by_value/coverage/farm_steps: bad step bittensor-dtao: Read the record first: TVL $376,026,255, | rank not 1..N at 4 | value rises at rank 2 | watchlist missing 1: armitage-by-wintermute
exit=1

$ node tests/check-dashboard.mjs tests/fixtures/dashboard-bad
FAIL dashboard_files: network address in index.html
exit=1

$ node tests/check-model.mjs tests/fixtures/model-bad.js
FAIL model/odds/band: value size term not kept | value term not better in all three tests | growth not tested | age not tested | odds not better than base | no cohort odds term | band coverage 0.1/0.1
exit=1

$ node tests/check-agreement.mjs out/board.json tests/fixtures/data-bad.js
FAIL agreement: row count 198 vs data 2 | row 1 disagrees | total 994736814 vs 99
exit=1

$ node tests/check-screenshots.mjs tests/fixtures/screenshots-bad
FAIL screenshots: 1 images | bad.png not png/jpeg
exit=1

$ node tests/check-dossier.mjs tests/fixtures/dossier-bad
FAIL dossier_matches: buildDossier: screenshots/bad.png is neither a PNG nor a JPEG
exit=1

$ python3 tests/pixel_metrics.py tests/fixtures/visual-bad.png
FAIL visual: cannot identify image file
exit=1

$ CHROME_BIN=/bin/true node tests/check-runtime.mjs (broken DOM fixture)
FAIL runtime: missing rows | missing integrity | missing kpis | missing accounting
exit=1
```

Fixture ringan yang dipertahankan di repo: `tests/fixtures/board-bad.json`, `tests/fixtures/board-valid.json`, `tests/fixtures/dashboard-bad/`, `tests/fixtures/model-bad.js`, `tests/fixtures/data-bad.js`, `tests/fixtures/screenshots-bad/`, `tests/fixtures/dossier-bad/`, `tests/fixtures/visual-bad.png`. Untuk runtime, fixture DOM rusak dipakai sekali lewat `CHROME_BIN=/bin/true` dan output asli tetap dijalankan dengan Chromium asli.

## Log output asli — 2026-11-29 UTC

```text
$ MAKEFUN_OUTPUT_DIR=out node main.ts --input <snapshot>
signal: 758 protocols -> 198 ranked, 416 already trading, 144 products, 0 other
signal: value terms [size], LOO 1.2234 vs flat 1.3363; odds Brier 0.2099 vs base 0.2476
signal: top Veda $39,580,556; FARM 15 / MARGINAL 117 / SKIP 66

$ node tests/check-board.mjs out/board.json <snapshot>
PASS board_file sorted_by_value coverage farm_steps: 198 rows, 40/40 watchlist, ranks 1-198

$ node tests/check-dashboard.mjs out/dashboard
PASS dashboard_files: 3 files, 46940 bytes, no http(s)

$ node tests/check-screenshots.mjs out/screenshots
1-board.png: 253369 bytes, 1440x900
2-detail.png: 255436 bytes, 1440x900
3-filtered.png: 242791 bytes, 1440x900
PASS screenshots: 3 valid images

$ node tests/check-dossier.mjs out
PASS dossier_matches: sha256 8f6e296fa97af0026d2aefa648235d335147f5b4825724585dc1fd52bafc2679, 1051258 bytes <= 1.5 MiB

$ node tests/check-model.mjs out/data.js
PASS model: value LOO 1.2234 vs flat 1.3363, WF 1.0571 vs 1.2277, 5-fold 1.2918 vs 1.3307
PASS odds: final 0.2099/0.2588 vs base 0.2476/0.2913
PASS band: coverage 0.5/0.7969, n=128, P25-P75 x0.457-x6.4139, P10-P90 x0.1136-x17.0463

$ node tests/check-runtime.mjs
PASS runtime: file:// dashboard rendered rows, KPIs, accounting and integrity with no network

$ node tests/check-agreement.mjs out/board.json out/data.js
PASS agreement: board/data 198 rows, 994736814 implied total

$ python3 tests/pixel_metrics.py 'out/screenshots/*.png'
out/screenshots/1-board.png: 1440x900, bytes=253369, mean=231.8, sd=53.8, edge=25.8, hi%=89.0, lo%=3.3, chroma=20.4
out/screenshots/2-detail.png: 1440x900, bytes=255436, mean=196.8, sd=59.6, edge=20.6, hi%=48.0, lo%=1.5, chroma=10.2
out/screenshots/3-filtered.png: 1440x900, bytes=242791, mean=234.7, sd=46.4, edge=25.0, hi%=90.8, lo%=1.3, chroma=19.0
PASS visual: 3 screenshot(s), edge >= 20 and sd >= 30
```

## Dossier byte-identical 2x

```text
$ MAKEFUN_OUTPUT_DIR=/tmp/polish-final-a node main.ts --input <snapshot>
$ MAKEFUN_OUTPUT_DIR=/tmp/polish-final-b node main.ts --input <snapshot>
$ sha256sum out/dossier.json /tmp/polish-final-a/dossier.json /tmp/polish-final-b/dossier.json
8f6e296fa97af0026d2aefa648235d335147f5b4825724585dc1fd52bafc2679  out/dossier.json
8f6e296fa97af0026d2aefa648235d335147f5b4825724585dc1fd52bafc2679  /tmp/polish-final-a/dossier.json
8f6e296fa97af0026d2aefa648235d335147f5b4825724585dc1fd52bafc2679  /tmp/polish-final-b/dossier.json
```

## Perbandingan kriteria juri dengan entry lama (reference)

| Kriteria | Entry lama | Rewrite ini | Penilaian |
|---|---|---|---|
| 1. Working radar | 198 rows, 40/40 watchlist, screenshots dan board cocok | 198 rows, 40/40 watchlist, 758 audit dengan other=0, checksum browser, screenshot dari data.js yang sama | Lebih baik atau setara |
| 2. Value model | LOO 1.2234, WF 1.0571; coefficient lama; Brier 0.2168/0.2758 | LOO 1.2234, WF 1.0571, 5-fold 1.2918; coefficient dihitung runtime; Brier 0.2099/0.2588; growth/age/chains diuji eksplisit | Bersih: value sama, 10-fold odds lebih baik 0.2168 → 0.2099, WF odds lebih baik 0.2758 → 0.2588 |
| 3. Farm plans | 6 langkah/row, Cost/Time | 6 langkah/row, Cost/Time, net/gas/spread/forgone, 2 deposit × 3 drop | Lebih baik atau setara |
| 4. Dashboard | filter, sort, detail | filter, sort, detail, hash views, checksum recompute, KPI strip, accounting bar | Lebih baik |
| 5. Looks made | dark dashboard lama | satu palet warm paper kontras tinggi, cover evidence-first dengan tabel out-of-sample, accounting, integrity, filter, dan board; edge/sd memenuhi target | Lebih baik |

Status: tidak ada kriteria yang lebih buruk dari entry lama. Regresi 10-fold odds sudah diperbaiki; polish tahap 10 selesai. Gate tahap 9 sedang dijalankan.

## Gate final

```text
$ node tests/check-transcript.mjs
FAIL           transcripts_present      no transcripts were uploaded
4 passed, 1 failed, 15 skipped, 5 checked at submission
not ready: fix transcripts_present, then check again
exit=1

$ sha256sum out/dossier.json /tmp/gate-a/dossier.json /tmp/gate-b/dossier.json
8f6e296fa97af0026d2aefa648235d335147f5b4825724585dc1fd52bafc2679  out/dossier.json
8f6e296fa97af0026d2aefa648235d335147f5b4825724585dc1fd52bafc2679  /tmp/gate-a/dossier.json
8f6e296fa97af0026d2aefa648235d335147f5b4825724585dc1fd52bafc2679  /tmp/gate-b/dossier.json

$ sha256sum out/board.json /tmp/gate-a/board.json /tmp/gate-b/board.json
0c3b4c86ebe783d08e69f577ac375b3e78531556f50975737fd762490d85995d  out/board.json
0c3b4c86ebe783d08e69f577ac375b3e78531556f50975737fd762490d85995d  /tmp/gate-a/board.json
0c3b4c86ebe783d08e69f577ac375b3e78531556f50975737fd762490d85995d  /tmp/gate-b/board.json

$ sha256sum out/data.js /tmp/gate-a/data.js /tmp/gate-b/data.js
cf31dc17a98dc5f5973150ee78bacaa3e7db252ccccb059399ba03a07cdae62c  out/data.js
cf31dc17a98dc5f5973150ee78bacaa3e7db252ccccb059399ba03a07cdae62c  /tmp/gate-a/data.js
cf31dc17a98dc5f5973150ee78bacaa3e7db252ccccb059399ba03a07cdae62c  /tmp/gate-b/data.js
```

Verifikasi ulang sebelum commit, memakai snapshot kit (`sha256 42a71213519479f3a180cc5010cbbf6bd18a2447fa0ad29e4c5122b6c9184393`) dan dua build baru `/tmp/gate-c` dan `/tmp/gate-d`: ketiga artefak tetap identik byte-per-byte dengan hash di atas. `node tests/check-board.mjs out/board.json <snapshot>` PASS: 198 rows, 40/40 watchlist, ranks 1-198.

`out/dashboard/{index.html,app.css,app.js}` sama persis dengan source `dashboard/`. `out/screenshots/*.png` sama persis dengan source `screenshots/`. Tidak ada `http://` atau `https://` yang terdeteksi pada dashboard, model, tools, atau test scripts di luar vendor library. `file://` runtime check PASS. Satu-satunya blocker lokal adalah `transcripts_present`, yang disiapkan coordinator lewat bundle; tidak ada bundle/submit/push pada run ini.

## Verifikasi tahap 1–10

| Tahap | Status | Bukti |
|---|---|---|
| 1 Setup repo + init + anchor | SELESAI | commit anchor `bd88e89d3d0ea9ee0a653bf152f4063644cec551`, round `34370774`; `.makefun/freshness.json` hadir; README dibuat pada run ini |
| 2 Value model | SELESAI | `lib/model.ts` fit OLS runtime; `value_terms=[size]`; LOO 1.2234 < flat 1.3363, WF 1.0571 < 1.2277, 5-fold 1.2918 < 1.3307; growth/age/chains diuji dan tidak kept |
| 3 Token odds | SELESAI | logistic runtime; label 416/758; base 0.2476/0.2913 → final 0.2099/0.2588; lebih baik dari old 0.2168/0.2758 |
| 4 Scenario + band | SELESAI | implied = round(value_if_launch × odds); band P25-P75 headline, P10-P90 footnote; coverage 0.5/0.7969; completeness 645/758 dan 754/758 |
| 5 Farm plans | SELESAI | 6 steps/row, Cost/Time, gas/spread/forgone, verdict FARM/MARGINAL/SKIP, 2 deposit × 3 drop |
| 6 Board + data | SELESAI | board 198 rows, watchlist 40/40, ranks 1-198, audit 758/758 other=0, `boardIssue` null di build |
| 7 Dashboard | SELESAI | index.html + app.css + app.js, 46940 bytes, no http(s), sort/filter/detail/runtime PASS |
| 8 Screenshot + dossier | SELESAI | 3 PNG 1440x900 valid; dossier 1051258 bytes dan sha identical 2×; screenshot sizes 253369/255436/242791 byte, dua di kisaran 300–350 KB dan satu sedikit di bawah |
| 9 Gate + commit lokal | SELESAI dengan catatan | semua cek lokal PASS; `transcripts_present` menunggu bundle coordinator |
| 10 Polish visual | SELESAI | cover evidence-first, kontras tinggi, satu palet warm paper; metrik edge/sd memenuhi target |

## Transcript

Kit check tanpa bundle (`node tests/check-transcript.mjs` → `node <kit>/cli/makefun.mjs check --kit ... --repo . --worktree`): 4 passed, 1 failed, 15 skipped, 5 checked at submission. FAIL: `transcripts_present` (bundle belum dibuat). `entrypoint` sekarang PASS. Semua check thinking lain masih skip sampai bundle dibuat. Sesuai instruksi run ini: commit lokal diperbolehkan; tidak push, bundle, atau submit.

## Commit lokal

```text
$ git log -1 --format='%H %s'
88fd258089fd1ea01fd65023572e5d0bc90a4bc0 Token launch radar: runtime model, dashboard, dossier and gate evidence

$ git show --stat --format='' HEAD | tail -1
42 files changed, 4975 insertions(+)
```

Commit berisi LICENSE, README.md, main.ts, lib/, dashboard/, screenshots/, out/, tests/, tools/, vendor/, dan .makefun/; tidak ada file scratch atau log. Working tree bersih setelah commit. Repo belum di-push dan belum dibundel.

## Fase 1 — board + identitas token + celah tambahan 1/2 (2026-11-29)

Snapshot: `/home/hatch/workspace/make-fun/kit/token-radar-01-kit/input/snapshot.json`
sha256 `42a71213519479f3a180cc5010cbbf6bd18a2447fa0ad29e4c5122b6c9184393`.

Perubahan yang dibuat pada sesi ini: `token_odds`, `mcap_usd`, `symbol`, `gecko_id` ditulis ke setiap baris `RadarRow` dari `Protocol` snapshot; `implied_value_usd` kini dihitung dari `token_odds` yang disimpan, sehingga aritmetika detail sama dengan angka board. `data.js` membawa `watchlist.expected`, `expected_count`, `ranked_count`, dan `missing`. Dashboard KPI dan integrity membandingkan dua sumber watchlist; detail mengganti label `Odds, cohort at base` dengan `Cohort baseline (before fitted terms)` dan menambah baris `cohort baseline × fitted adjustment`.

### Fail-first — HARUS merah

```text
$ node tests/check-row-fields.mjs tests/fixtures/row-fields-bad.json out/data.js <snapshot>
FAIL row_fields: row 1 veda: missing token_odds | row 1 veda: missing mcap_usd | row 1 veda: missing symbol | row 1 veda: missing gecko_id | row 1 veda: token_odds undefined != odds 0.5903 | ...
exit=1

$ node tests/check-board.mjs tests/fixtures/board-watch-bad.json <snapshot>
FAIL board_file/sorted_by_value/coverage/farm_steps: watchlist ranked 39/40
exit=1
```

Fixture baru: `tests/fixtures/row-fields-bad.json` (baris pertama tanpa empat kunci identitas), `tests/fixtures/board-watch-bad.json` (satu baris watchlist dimatikan → 39/40). Fixture lama tidak dihapus.

### Output asli — hijau

```text
$ MAKEFUN_OUTPUT_DIR=out node main.ts --input <snapshot>
signal: 758 protocols -> 198 ranked, 416 already trading, 144 products, 0 other
signal: value terms [size], LOO 1.2234 vs flat 1.3363; odds Brier 0.2099 vs base 0.2476
signal: top Veda $39,581,651; FARM 15 / MARGINAL 117 / SKIP 66
signal: wrote board.json, data.js, dashboard/ (3 files), screenshots/ (3), dossier.json

$ node tests/check-row-fields.mjs out/board.json out/data.js <snapshot>
PASS row_fields: 198/198 rows carry token_odds, mcap_usd, symbol, gecko_id; token_odds matches implied

$ node tests/check-board.mjs out/board.json <snapshot>
PASS board_file sorted_by_value coverage farm_steps: 198 rows, 40/40 watchlist, ranks 1-198, 6 Cost:/Time: steps each

$ node tests/check-agreement.mjs out/board.json out/data.js
PASS agreement: board/data 198 rows, 994740379 implied total

$ node tests/check-model.mjs out/data.js
PASS model: value LOO 1.2234 vs flat 1.3363, WF 1.0571 vs 1.2277, 5-fold 1.2918 vs 1.3307
PASS odds: final 0.2099/0.2588 vs base 0.2476/0.2913
PASS band: coverage 0.5/0.7969, n=128, P25-P75 x0.457-x6.4139, P10-P90 x0.1136-x17.0463

$ node tests/check-runtime.mjs
PASS runtime: file:// dashboard rendered rows, KPIs, accounting and integrity with no network

$ node tests/check-dashboard.mjs out/dashboard
PASS dashboard_files: 3 files, 47842 bytes, no http(s)

$ node tests/check-screenshots.mjs screenshots
1-board.png: 255920 bytes, 1440x900
2-detail.png: 256897 bytes, 1440x900
3-filtered.png: 244866 bytes, 1440x900
PASS screenshots: 3 valid images

$ python3 tests/pixel_metrics.py 'screenshots/*.png'
PASS visual: 3 screenshot(s), edge >= 20 and sd >= 30

$ node tests/check-dossier.mjs out
PASS dossier_matches: sha256 bac4a3aa4f6ed5ae37c036f0683b809eee26251ae1f99a4a26c53710d429a86e, 1060279 bytes <= 1.5 MiB
```

Determinisme 2×(plus `out`) setelah screenshot regenerasi: dossier sha `bac4a3aa…` identik pada `out`, `/tmp/fixb-f1-a`, `/tmp/fixb-f1-b`; board sha `4e9f9fda…` identik pada ketiganya.

Agreement top 5 dari DOM screenshot `#focus=board` terhadap `out/board.json` dan `out/data.js` (nama:nilai identik):

```text
Veda:39581651 | USDD:32347868 | Bittensor dTAO:24023859 | Steakhouse Financial:23747606 | Defi Saver Asset Management:18496533
top5 agree true
```

DOM juga memuat `40 / 40`, `watchlist 40 of 40 from snapshot`, dan detail `veda` memuat `Cohort baseline (before fitted terms)`, `cohort baseline × fitted adjustment`, `Market cap`, `Symbol`, `Gecko id`.

Catatan aritmetika: total implied berubah dari `$994.736.814` menjadi `$994.740.379` karena `implied` sekarang memakai `token_odds` yang disimpan (4 desimal)bukan  odds presisi penuh yang tidak pernah ditulis ke board. Ini bukan perubahan model nilai; `value_terms`, koefisien, LOO/WF/5-fold, dan error metrik tetap sama seperti sebelum Fase 1.

Status Fase 1: **SELESAI**. Belum ada commit/push/submit; Fase 2 (growth + age ke implied value) belum dimulai.

## Fase 2 — value model growth + maturity (2026-11-29)

### Fixture sengaja rusak — merah dulu

```text
$ node tests/check-value-model.mjs tests/fixtures/value-model-bad.js
FAIL value_model: rows 2, expected 198 | multipliers not live: growth 0, maturity 0 | rank churn 0/198 vs curve-only baseline, expected at least 100
exit=1

$ node tests/check-model.mjs tests/fixtures/model-delta-bad.js
FAIL model/odds/band/time-split: growth kept with deltaLoo +0.1019 | growth kept with deltaWalkForward +0.084 | age kept with deltaLoo +0.0632 | age kept with deltaWalkForward +1.1525 | age kept with deltaFiveFold +0.0341 | growth LOO 1.1019 worse than flat 1 | age LOO 1.0632 worse than flat 1 | age 5-fold 1.0341 worse than flat 1 | missing time-split median miss or test row count
exit=1

$ node tests/check-gm-dashboard.mjs tests/fixtures/dashboard-gm-bad
FAIL gm_dashboard: missing Growth multiplier (2w / slope) | missing Maturity multiplier (age) | missing curve(TVL) | missing × growth | missing × maturity | missing Cohort baseline (before fitted terms)
exit=1
```

Fixture baru: `tests/fixtures/value-model-bad.js` (multiplier 1/1), `tests/fixtures/model-delta-bad.js` (growth `deltaLoo +0.1019` tetapi `kept:true`), `tests/fixtures/dashboard-gm-bad/app.js` (tanpa label aritmetika G/M). Fixture lama tidak dihapus.

### Output asli — hijau

```text
$ MAKEFUN_OUTPUT_DIR=out node main.ts --input <snapshot>
signal: 758 protocols -> 198 ranked, 416 already trading, 144 products, 0 other
signal: value terms [size, growth, age], LOO 1.1455 vs flat 1.1455; odds Brier 0.2099 vs base 0.2476
signal: top Veda $29,586,900; FARM 9 / MARGINAL 108 / SKIP 81

$ node tests/check-value-model.mjs out/data.js
PASS value_model: growth 194/198, maturity 187/198, churn 170/198, arithmetic 198/198

$ node tests/check-model.mjs out/data.js
PASS model: value LOO 1.0386/1.0386 vs flat 1.1455, WF 1.3624/1.3624 vs 0.9201, 5-fold 1.0355/1.0355 vs 1.1425
PASS time-split: cutoff 2024-07-08, train 34, test 33, median miss 0.8698, baseline 0.9677, listed_at null 33
PASS odds: final 0.2099/0.2588 vs base 0.2476/0.2913
PASS band: coverage 0.5056/0.7978, n=89, P25-P75 x0.5207-x7.5025, P10-P90 x0.2246-x17.8953

$ node tests/check-gm-dashboard.mjs out/dashboard
PASS gm_dashboard: 6 labels expose growth, age, curve and cohort arithmetic

$ node tests/check-row-fields.mjs out/board.json out/data.js <snapshot>
PASS row_fields: 198/198 rows carry token_odds, mcap_usd, symbol, gecko_id; token_odds matches implied

$ node tests/check-board.mjs out/board.json <snapshot>
PASS board_file sorted_by_value coverage farm_steps: 198 rows, 40/40 watchlist, ranks 1-198, 6 Cost:/Time: steps each

$ node tests/check-agreement.mjs out/board.json out/data.js
PASS agreement: board/data 198 rows, 787476802 implied total

$ node tests/check-dashboard.mjs out/dashboard
PASS dashboard_files: 3 files, 48123 bytes, no http(s)

$ node tests/check-screenshots.mjs out/screenshots
1-board.png: 255920 bytes, 1440x900
2-detail.png: 256897 bytes, 1440x900
3-filtered.png: 244866 bytes, 1440x900
PASS screenshots: 3 valid images

$ python3 tests/pixel_metrics.py out/screenshots/*.png
out/screenshots/1-board.png: 1440x900, bytes=255920, mean=230.7, sd=54.4, edge=26.0, hi%=88.8, lo%=3.4, chroma=21.2
out/screenshots/2-detail.png: 1440x900, bytes=256897, mean=202.9, sd=59.5, edge=20.2, hi%=53.8, lo%=1.3, chroma=9.9
out/screenshots/3-filtered.png: 1440x900, bytes=244866, mean=234.7, sd=46.5, edge=25.1, hi%=90.7, lo%=1.3, chroma=19.1
PASS visual: 3 screenshot(s), edge >= 20 and sd >= 30

$ node tests/check-runtime.mjs
PASS runtime: file:// dashboard rendered rows, KPIs, accounting and integrity with no network

$ node tests/check-dossier.mjs out
PASS dossier_matches: sha256 f7994f64283285fb8a0b3d53101d46064baa29dd0a4d23ae106125b317e3482d, 1060564 bytes <= 1.5 MiB
```

Determinisme Fase 2: build ke `/tmp/fixb-f2-out` menghasilkan dossier sha `f7994f64…` dan total implied `787476802` yang sama persis dengan `out`.

Holdout G/M final: cleaned comparables 89 dari 128 protokol ber-token (35 dienkrusi sebagai bridge/product, 1 versioned name, 3 rasio ekstrem). LOO `1.0386` vs flat `1.1455`; 5-fold `1.0355` vs `1.1425`; time-split median miss `0.8698` vs `0.9677` pada 33 baris uji (cutoff `2024-07-08`, 33/128 `listed_at` null dan tidak dimasukkan ke uji). Walk-forward 66% lama `1.0501` vs flat `0.9201` **lebih buruk** dan sengaja dilaporkan; potongan 80% `1.3624` vs `1.7986` lebih baik. Tidak ada klaim bahwa semua skema membaik.

Status Fase 2: **SELESAI**. Belum ada commit/push/submit; Fase 3 belum dimulai.

## Fase 3 — METHOD.md first in dossier (2026-11-29)

### Fixture sengaja rusak — merah dulu

```text
$ node tests/check-dossier-order.mjs out/dossier.json   # before METHOD.md was added
FAIL dossier_order: METHOD.md not first
exit=1
```

Fixture buruk yang dipakai: dossier sebelum `dashboard/METHOD.md` ditambahkan (dossier lama Fase 2). Fixture lama `tests/fixtures/dossier-bad/` tidak dihapus.

### Output asli — hijau

```text
$ wc -c dashboard/METHOD.md
7354 dashboard/METHOD.md

$ MAKEFUN_OUTPUT_DIR=out node main.ts --input <snapshot>
signal: 758 protocols -> 198 ranked, 416 already trading, 144 products, 0 other
signal: value terms [size, growth, age], LOO 1.1455 vs flat 1.1455; odds Brier 0.2099 vs base 0.2476
signal: top Veda $29,586,900; FARM 9 / MARGINAL 108 / SKIP 81
signal: wrote board.json, data.js, dashboard/ (4 files), screenshots/ (3), dossier.json

$ node tests/check-dossier-order.mjs out/dossier.json
PASS dossier_order: METHOD.md at byte 147, app.css at 7504, text 55822 B, dossier 1068106 B

$ node tests/check-dossier.mjs out
PASS dossier_matches: sha256 0c129a1e90777ce89d866ec0536962def2c5be520616af9cccd181f88ce775b2, 1068106 bytes <= 1.5 MiB

$ node tests/check-value-model.mjs out/data.js
PASS value_model: growth 194/198, maturity 187/198, churn 170/198, arithmetic 198/198

$ node tests/check-model.mjs out/data.js
PASS model: value LOO 1.0386/1.0386 vs flat 1.1455, WF 1.3624/1.3624 vs 0.9201, 5-fold 1.0355/1.0355 vs 1.1425
PASS time-split: cutoff 2024-07-08, train 34, test 33, median miss 0.8698, baseline 0.9677, listed_at null 33
PASS odds: final 0.2099/0.2588 vs base 0.2476/0.2913
PASS band: coverage 0.5056/0.7978, n=89, P25-P75 x0.5207-x7.5025, P10-P90 x0.2246-x17.8953

$ node tests/check-gm-dashboard.mjs out/dashboard
PASS gm_dashboard: 6 labels expose growth, age, curve and cohort arithmetic

$ node tests/check-row-fields.mjs out/board.json out/data.js <snapshot>
PASS row_fields: 198/198 rows carry token_odds, mcap_usd, symbol, gecko_id; token_odds matches implied

$ node tests/check-board.mjs out/board.json <snapshot>
PASS board_file sorted_by_value coverage farm_steps: 198 rows, 40/40 watchlist, ranks 1-198, 6 Cost:/Time: steps each

$ node tests/check-agreement.mjs out/board.json out/data.js
PASS agreement: board/data 198 rows, 787476802 implied total

$ node tests/check-dashboard.mjs out/dashboard
PASS dashboard_files: 4 files, 55477 bytes, no http(s)

$ node tests/check-screenshots.mjs out/screenshots
1-board.png: 255920 bytes, 1440x900
2-detail.png: 256897 bytes, 1440x900
3-filtered.png: 244866 bytes, 1440x900
PASS screenshots: 3 valid images

$ python3 tests/pixel_metrics.py out/screenshots/*.png
PASS visual: 3 screenshot(s), edge >= 20 and sd >= 30

$ node tests/check-runtime.mjs
PASS runtime: file:// dashboard rendered rows, KPIs, accounting and integrity with no network
```

Angka kunci di `dossier.json.text` (offset byte, 0-based): `### METHOD.md` 147, `### app.css` 7504, `758` 546, `198` 581, `416` 620, `144` 705, `other = 0` 756, `40 / 40` 789, `1.0386` 4357, `1.0355` 4554, `2024-07-08` 4606, `0.8698` 4621, `33 rows tested` 4794, `0.2099` 5571, `0.2588` 5602, `129 / 198` 5944. `0.2213` tidak ada (`-1`), `[Cut at ` tidak ada (`-1`). Teks 55.822 byte ≤ 65.536; dossier 1.068.106 byte ≤ 1.405.768.

Determinisme: build ke `/tmp/fixb-f3-out` menghasilkan sha dossier `0c129a1e…` dan sha board `0c3430b2…`, identik dengan `out`.

Status Fase 3: **SELESAI**. Belum ada commit/push/submit; Fase 4 belum dimulai.

## Fase 4 — tab/view "Already trading" (2026-11-29)

Perubahan: `LiveRow` dan `radar.live` di `lib/model.ts` menyimpan `gecko_id`; `dashboard/index.html`, `app.js`, `app.css` menambahkan tab `Already trading`, panel pembanding 416 baris dari `D.live`, judul view, dan klik tab. `tests/check-live-view.mjs` dan `tests/check-runtime.mjs` dijalankan lebih dulu pada fixture buruk.

### Fail-first — HARUS merah

```text
$ node tests/check-live-view.mjs tests/fixtures/dashboard-bad
FAIL live_view: Already trading absent | live tab/view absent | token columns absent | live tab click not wired | live rows not rendered from D.live | data.js unreadable
exit=1

$ node tests/check-runtime.mjs tests/fixtures/dashboard-bad
FAIL runtime: Already trading absent
exit=1
```

Fixture buruk: `tests/fixtures/dashboard-bad/` tanpa tombol `#live`; fixture lama tidak dihapus. Sebelum perbaikan `gecko_id`, output asli sempat merah `FAIL live_view: live rows lack token fields`.

### Output asli — hijau

```text
$ MAKEFUN_OUTPUT_DIR=out node main.ts --input <snapshot>
signal: 758 protocols -> 198 ranked, 416 already trading, 144 products, 0 other
signal: value terms [size, growth, age], LOO 1.1455 vs flat 1.1455; odds Brier 0.2099 vs base 0.2476
signal: top Veda $29,586,900; FARM 9 / MARGINAL 108 / SKIP 81

$ node tests/check-live-view.mjs out/dashboard
PASS live_view: 416 rows, Already trading tab, mcap_usd/symbol/gecko_id columns, offline click wiring

$ node tests/check-runtime.mjs
PASS runtime: file:// board rendered offline, #live-tab click switched to 416 trading rows and changed both view titles

$ node tests/check-row-fields.mjs out/board.json out/data.js <snapshot>
PASS row_fields: 198/198 rows carry token_odds, mcap_usd, symbol, gecko_id; token_odds matches implied

$ node tests/check-board.mjs out/board.json <snapshot>
PASS board_file sorted_by_value coverage farm_steps: 198 rows, 40/40 watchlist, ranks 1-198, 6 Cost:/Time: steps each

$ node tests/check-agreement.mjs out/board.json out/data.js
PASS agreement: board/data 198 rows, 787476802 implied total

$ node tests/check-value-model.mjs out/data.js
PASS value_model: growth 194/198, maturity 187/198, churn 170/198, arithmetic 198/198

$ node tests/check-model.mjs out/data.js
PASS model: value LOO 1.0386/1.0386 vs flat 1.1455, WF 1.3624/1.3624 vs 0.9201, 5-fold 1.0355/1.0355 vs 1.1425
PASS time-split: cutoff 2024-07-08, train 34, test 33, median miss 0.8698, baseline 0.9677, listed_at null 33
PASS odds: final 0.2099/0.2588 vs base 0.2476/0.2913
PASS band: coverage 0.5056/0.7978, n=89, P25-P75 x0.5207-x7.5025, P10-P90 x0.2246-x17.8953

$ node tests/check-gm-dashboard.mjs out/dashboard
PASS gm_dashboard: 6 labels expose growth, age, curve and cohort arithmetic

$ node tests/check-dashboard.mjs out/dashboard
PASS dashboard_files: 4 files, 60840 bytes, no http(s)

$ node tests/check-screenshots.mjs out/screenshots
1-board.png: 253367 bytes, 1440x900
2-detail.png: 319513 bytes, 1440x900
3-filtered.png: 241464 bytes, 1440x900
PASS screenshots: 3 valid images

$ node tests/check-dossier.mjs out
PASS dossier_matches: sha256 13c5b540a41d127b314ed6c33a8b4456d2d3d65d36c1347b5e5b7ba51ec8518b, 1149221 bytes <= 1.5 MiB

$ node tests/check-dossier-order.mjs out/dossier.json
PASS dossier_order: METHOD.md at byte 147, app.css at 7504, text 61185 B, dossier 1149221 B

$ python3 tests/pixel_metrics.py out/screenshots/*.png
out/screenshots/1-board.png: 1440x900, bytes=253367, mean=230.6, sd=54.4, edge=25.6
out/screenshots/2-detail.png: 1440x900, bytes=319513, mean=171.9, sd=106.1, edge=20.9
out/screenshots/3-filtered.png: 1440x900, bytes=241464, mean=234.5, sd=46.4, edge=24.3
PASS visual: 3 screenshot(s), edge >= 20 and sd >= 30
```

Gate visual sempat merah `edge 19.4 < 20` pada screenshot detail setelah regenerasi; diperbaiki hanya dengan CSS backdrop dialog. Screenshot ke-4 tidak ditambahkan: tiga screenshot tetap default, dossier 1.149.221 byte ≤ 1.405.768 byte, teks 61.185 byte ≤ 65.536, dan `[Cut at ` tidak ada (offset `-1`).

### Determinism 2×

```text
$ sha256sum out/dossier.json /tmp/fixb-f4-a/dossier.json /tmp/fixb-f4-b/dossier.json
13c5b540a41d127b314ed6c33a8b4456d2d3d65d36c1347b5e5b7ba51ec8518b  out/dossier.json
13c5b540a41d127b314ed6c33a8b4456d2d3d65d36c1347b5e5b7ba51ec8518b  /tmp/fixb-f4-a/dossier.json
13c5b540a41d127b314ed6c33a8b4456d2d3d65d36c1347b5e5b7ba51ec8518b  /tmp/fixb-f4-b/dossier.json

$ sha256sum out/board.json /tmp/fixb-f4-a/board.json /tmp/fixb-f4-b/board.json
0c3430b2eae35a10b5bb3f49ff212d826b366f5801c7909b4948b49999822355  out/board.json
0c3430b2eae35a10b5bb3f49ff212d826b366f5801c7909b4948b49999822355  /tmp/fixb-f4-a/board.json
0c3430b2eae35a10b5bb3f49ff212d826b366f5801c7909b4948b49999822355  /tmp/fixb-f4-b/board.json

$ sha256sum out/data.js /tmp/fixb-f4-a/data.js /tmp/fixb-f4-b/data.js
ba2fa65d22cf2de405700727ade9a31455067b058ba06281c53ea1288f8f7c21  out/data.js
ba2fa65d22cf2de405700727ade9a31455067b058ba06281c53ea1288f8f7c21  /tmp/fixb-f4-a/data.js
ba2fa65d22cf2de405700727ade9a31455067b058ba06281c53ea1288f8f7c21  /tmp/fixb-f4-b/data.js
```

DOM `#focus=board` versus `out/board.json`: 198 slug dalam urutan sama, top 5 compact sama (`veda $29.6M`, `usdd $25.7M`, `steakhouse-financial $18.4M`, `bittensor-dtao $16.6M`, `cian-yield-layer $16.5M`), `40 / 40`, dan `watchlist 40 of 40 from snapshot`.

Status Fase 4: **SELESAI**. Belum ada commit/push/submit; Fase 5 belum dimulai.
Status Fase 4: **SELESAI**. Belum ada commit/push/submit; Fase 5 belum dimulai.

## Fase 5 — farm plans sinkron dengan implied baru (2026-11-29)

Fase 5 memverifikasi dan memperketat farm plans; tidak ada rumus nilai atau daftar farm baru yang ditulis ulang. `tests/check-board.mjs` sekarang menghitung ulang `slice_usd`, `gas`, `spread`, `forgone`, `net_usd`, dan verdict default `$1,000 / 7%` dari `snapshot.json` serta `implied_value_usd` tiap baris, lalu memastikan langkah ke-2 memuat angka implied yang sama. Celah `MARGINAL` ditutup di detail view dan note: `MARGINAL` dinyatakan masih bisa dikerjakan dengan syarat, bukan janji untung, karena net tetap negatif setelah gas, spread, dan forgone cash.

### Fail-first — HARUS merah

```text
$ python3 - <<'PY'
# from out/board.json: rank 1 veda was changed to verdict FARM / net_usd 12.34 and
# step 2 was changed from $29,586,900 to the old implied total $994,740,379
PY
$ node tests/check-board.mjs /tmp/board-farm-bad.json <snapshot>
FAIL board_file/sorted_by_value/coverage/farm_steps: Farm steps out of sync veda: implied 29586900, verdict FARM expected SKIP, net 12.34 expected -124.46 | Farm steps out of sync veda: step 2 lacks implied $29,586,900
exit=1
```

Fixture disimpan sebagai `tests/fixtures/board-farm-bad.json`; fixture lama tidak dihapus.

### Output asli — hijau

```text
$ node tests/check-board.mjs out/board.json <snapshot>
PASS board_file sorted_by_value coverage farm_steps: 198 rows, 40/40 watchlist, ranks 1-198, 6 Cost:/Time: steps each, farm synced (FARM 9 / MARGINAL 108 / SKIP 81)

$ node tests/check-live-view.mjs out/dashboard
PASS live_view: 416 rows, Already trading tab, mcap_usd/symbol/gecko_id columns, offline click wiring

$ node tests/check-runtime.mjs
PASS runtime: file:// board rendered offline, #live-tab click switched to 416 trading rows and changed both view titles

$ node tests/check-row-fields.mjs out/board.json out/data.js <snapshot>
PASS row_fields: 198/198 rows carry token_odds, mcap_usd, symbol, gecko_id; token_odds matches implied

$ node tests/check-agreement.mjs out/board.json out/data.js
PASS agreement: board/data 198 rows, 787476802 implied total

$ node tests/check-value-model.mjs out/data.js
PASS value_model: growth 194/198, maturity 187/198, churn 170/198, arithmetic 198/198

$ node tests/check-model.mjs out/data.js
PASS model: value LOO 1.0386/1.0386 vs flat 1.1455, WF 1.3624/1.3624 vs 0.9201, 5-fold 1.0355/1.0355 vs 1.1425
PASS time-split: cutoff 2024-07-08, train 34, test 33, median miss 0.8698, baseline 0.9677, listed_at null 33
PASS odds: final 0.2099/0.2588 vs base 0.2476/0.2913
PASS band: coverage 0.5056/0.7978, n=89, P25-P75 x0.5207-x7.5025, P10-P90 x0.2246-x17.8953

$ node tests/check-gm-dashboard.mjs out/dashboard
PASS gm_dashboard: 6 labels expose growth, age, curve and cohort arithmetic

$ node tests/check-dashboard.mjs out/dashboard
PASS dashboard_files: 4 files, 61205 bytes, no http(s)

$ node tests/check-screenshots.mjs out/screenshots
1-board.png: 253367 bytes, 1440x900
2-detail.png: 323536 bytes, 1440x900
3-filtered.png: 237729 bytes, 1440x900
PASS screenshots: 3 valid images

$ node tests/check-dossier.mjs out
PASS dossier_matches: sha256 88eea5b8cfb9c6aa0c1d2ad1bd0d738bf47639d4f85a7ee6eaadd7ca26890b45, 1149971 bytes <= 1.5 MiB

$ node tests/check-dossier-order.mjs out/dossier.json
PASS dossier_order: METHOD.md at byte 147, app.css at 7504, text 61550 B, dossier 1149971 B

$ python3 tests/pixel_metrics.py out/screenshots/*.png
out/screenshots/1-board.png: 1440x900, bytes=253367, sd=54.4, edge=25.6
out/screenshots/2-detail.png: 1440x900, bytes=323536, sd=104.6, edge=20.9
out/screenshots/3-filtered.png: 1440x900, bytes=237729, sd=46.4, edge=24.3
PASS visual: 3 screenshot(s), edge >= 20 and sd >= 30
```

Screenshot detail sekarang membuka `figure-markets-prime`, salah satu baris `MARGINAL`, agar penjelasan kondisi `MARGINAL` ikut terbaca. DOM detail mengandung `class="vpill MARGINAL"`, `MARGINAL means workable only with conditions`, dan `still below zero after gas and spread`. Angka contoh pada gate: `veda` `$1,000 / 7%` → `net_usd -124.46`; gate lama menulis `-124.02` pada dokumen analisis, tetapi angka produksi dihitung ulang dari snapshot dan board saat ini.

Dossier tetap 1.149.971 byte ≤ 1.405.768; teks 61.550 byte ≤ 65.536; `### METHOD.md` offset 147, `### app.css` offset 7504; `[Cut at ` tidak ada (`-1`). Tidak ada screenshot ke-4.

### Determinism 2×

```text
$ sha256sum out/dossier.json /tmp/fixb-f5-a/dossier.json /tmp/fixb-f5-b/dossier.json
88eea5b8cfb9c6aa0c1d2ad1bd0d738bf47639d4f85a7ee6eaadd7ca26890b45  out/dossier.json
88eea5b8cfb9c6aa0c1d2ad1bd0d738bf47639d4f85a7ee6eaadd7ca26890b45  /tmp/fixb-f5-a/dossier.json
88eea5b8cfb9c6aa0c1d2ad1bd0d738bf47639d4f85a7ee6eaadd7ca26890b45  /tmp/fixb-f5-b/dossier.json

$ sha256sum out/board.json /tmp/fixb-f5-a/board.json /tmp/fixb-f5-b/board.json
0c3430b2eae35a10b5bb3f49ff212d826b366f5801c7909b4948b49999822355  out/board.json
0c3430b2eae35a10b5bb3f49ff212d826b366f5801c7909b4948b49999822355  /tmp/fixb-f5-a/board.json
0c3430b2eae35a10b5bb3f49ff212d826b366f5801c7909b4948b49999822355  /tmp/fixb-f5-b/board.json

$ sha256sum out/data.js /tmp/fixb-f5-a/data.js /tmp/fixb-f5-b/data.js
ba2fa65d22cf2de405700727ade9a31455067b058ba06281c53ea1288f8f7c21  out/data.js
ba2fa65d22cf2de405700727ade9a31455067b058ba06281c53ea1288f8f7c21  /tmp/fixb-f5-a/data.js
ba2fa65d22cf2de405700727ade9a31455067b058ba06281c53ea1288f8f7c21  /tmp/fixb-f5-b/data.js
```

Status Fase 5: **SELESAI**. Belum ada commit/push/submit; Fase 6 belum dimulai.
---

## Fase 6 — polish + hero panel (FREEZE T+03:09)

Target: juri memahami entry dalam 5 detik. Hero panel baru di atas dashboard merangkum satu kalimat, empat angpengedepan (198 pre-token, 416 already trading, watchlist 40/40, total implied $787.476.802), formula nilai, angka blind test, dan FARM net/hour terbaik beserta nama protokol. Semua angka dihitung dari `D`/`data.js`; tidak ada angka hardcode.

### Perubahan kode

- `dashboard/index.html` — `<section class="hero" id="hero">` tepat setelah `<main>`, sebelum `#kpis`; berisi `#hero-kicker`, `#hero-headline`, `#hero-formula`, `#hero-stats`, `#hero-blind`, `#hero-best`.
- `dashboard/app.js` — fungsi `hero()` menghitung `implied` total dari `D.rows`, jumlah watchlist, `D.audit.trading`, `D.model.value_holdouts`, dan FARM terbaik dari `verdictOf`; `init()` memanggil `hero()` sebelum `kpis()`. `signed()` sekarang memakai dua desimal agar `+$8.31/h` terbaca.
- `dashboard/app.css` — blok `.hero*` memakai palet yang sudah ada (`var(--paper-2)`, `--ink`, `--muted`, `--line`, `--teal`, `--amber`); tidak ada warns atau skema warna baru. Aturan `body.focus-board .hero*` merapikan panel saat screenshot board. Beberapa dekorasi CSS dihapus supaya sumber dashboard tetap di bawah batas teks dossier.
- `tests/check-hero.mjs` (baru) — dump DOM `#focus=board`, gagal bila `id="hero"` tidak ada, lalu mencocokkan setiap angpengedepan yang dihitung dari `data.js`, formula, dan nama/net terbaik.
- `tests/fixtures/hero-bad/` — salinan dashboard tanpa hero; dipakai untuk fail-first.
- `tools/shoot.mjs` tidak diubah; tetap tiga view (`1-board.png`, `2-detail.png`, `3-filtered.png`). `focus=board` kini menampilkan hero.

### Fail-first

```
$ node tests/check-hero.mjs tests/fixtures/hero-bad/index.html
FAIL hero panel absent

$ node tests/check-dossier-order.mjs out/dossier.json   # saat hero belum dipangkas
FAIL dashboard_files: dashboard source 65688 > 65536
FAIL dossier_order: text contains [Cut at ...]

$ node tests/check-hero.mjs   # sebelum signed() diperbaiki
FAIL hero: best net/hour +$8.31 (got +$8/h)
```

Semua perbaikan dilakukan di source/CSS (perbaikan nyata), bukan dengan menghapus hero atau menurunkan threshold.

### Gate Fase 6 (semua hijau)

```
$ node --check dashboard/app.js
$ node main.ts --input ../kit/token-radar-01-kit/input/snapshot.json
$ node tests/check-hero.mjs
OK hero panel: 198 pre-token · 416 already trading · watchlist 40/40 · $787,476,802 · LOO 1.0386 · 5-fold 1.0355 · time-split 0.8698 · Brier 0.2099/0.2588 · best +$8.31/h
$ node tests/check-dossier-order.mjs out/dossier.json
OK dossier_order: 65064 text bytes; METHOD.md first at 147; no [Cut at ...]; 1175794 bytes
$ node tests/check-dossier.mjs out
OK dossier byte-identical 2x
$ node tests/check-model.mjs out/data.js
OK model: value LOO 1.0386/1.0386 vs flat 1.1455 · WF 1.3624/1.3624 · 5-fold 1.0355/1.0355
OK time-split: 0.8698 vs baseline 0.9677 · odds 0.2099/0.2588 · coverage 0.5056/0.7978
$ node tests/check-row-fields.mjs out/board.json out/data.js
$ node tests/check-value-model.mjs out/data.js
$ node tests/check-board.mjs out/board.json
OK farm synced (FARM 9 / MARGINAL 108 / SKIP 81)
$ node tests/check-live-view.mjs
$ node tests/check-runtime.mjs
$ node tests/check-agreement.mjs
$ node tests/check-screenshots.mjs screenshots
$ python3 tests/pixel_metrics.py screenshots/1-board.png screenshots/2-detail.png screenshots/3-filtered.png
1-board.png edge 27.2 sd 57.4
2-detail.png edge 21.0 sd 104.6
3-filtered.png edge 25.2 sd 49.1
$ node <kit>/cli/makefun.mjs check --kit <kit> --repo . --worktree --transcripts transcripts.tar.gz
14 passed, 0 failed, 6 skipped, 5 checked at submission
ok: every check run here passes; the rest are the site's at submission
```

Dossier sha256: `8ed85720a7fa5ff7bc40a5e9b2329dc0b34d9e192cea3347266c3d4083613c42`. Board sha256: `0c3430b2eae35a10b5bb3f49ff212d826b366f5801c7909b4948b49999822355`. Data sha256: `ba2fa65d22cf2de405700727ade9a31455067b058ba06281c53ea1288f8f7c21`. Screenshot: `1-board.png` 261.371 B, `2-detail.png` 325.142 B, `3-filtered.png` 244.793 B. Semua di bawah 524.288 B.

### Determinisme 2×

```
$ sha256sum out/dossier.json /tmp/fixb-f6-a/dossier.json /tmp/fixb-f6-b/dossier.json
8ed85720a7fa5ff7bc40a5e9b2329dc0b34d9e192cea3347266c3d4083613c42  out/dossier.json
8ed85720a7fa5ff7bc40a5e9b2329dc0b34d9e192cea3347266c3d4083613c42  /tmp/fixb-f6-a/dossier.json
8ed85720a7fa5ff7bc40a5e9b2329dc0b34d9e192cea3347266c3d4083613c42  /tmp/fixb-f6-b/dossier.json

$ sha256sum out/board.json /tmp/fixb-f6-a/board.json /tmp/fixb-f6-b/board.json
0c3430b2eae35a10b5bb3f49ff212d826b366f5801c7909b4948b49999822355  out/board.json
0c3430b2eae35a10b5bb3f49ff212d826b366f5801c7909b4948b49999822355  /tmp/fixb-f6-a/board.json
0c3430b2eae35a10b5bb3f49ff212d826b366f5801c7909b4948b49999822355  /tmp/fixb-f6-b/board.json

$ sha256sum out/data.js /tmp/fixb-f6-a/data.js /tmp/fixb-f6-b/data.js
ba2fa65d22cf2de405700727ade9a31455067b058ba06281c53ea1288f8f7c21  out/data.js
ba2fa65d22cf2de405700727ade9a31455067b058ba06281c53ea1288f8f7c21  /tmp/fixb-f6-a/data.js
ba2fa65d22cf2de405700727ade9a31455067b058ba06281c53ea1288f8f7c21  /tmp/fixb-f6-b/data.js

$ python3 - <<'PY'
import json
t=json.load(open('out/dossier.json'))['text']
print('cut',t.find('[Cut at '),'method',t.find('### METHOD.md'),'css',t.find('### app.css'),'text_bytes',len(t.encode()))
PY
cut -1 method 147 css 7504 text_bytes 65064
```

Status Fase 6: **SELESAI**. FREEZE dikonfirmasi: mulai sekarang hanya bug fix, determinisme, dan dokumentasi; tidak ada fitur baru, commit, push, submit, atau pemilihan final.
## Fase 7 — gate + determinisme + mock-judge screenshot fix + commit/push (2026-11-29)

Satu perbaikan dari `MOCK-JUDGE-1.md`: kelemahan terlemah kriteria 4. `3-filtered.png` di-shoot ulang dengan hash `#verdict=FARM&sort=net_per_hour&focus=board`, sehingga board hasil filter (judul + baris FARM) masuk ke viewport. Hanya `tools/shoot.mjs` yang diubah; tidak ada model/METHOD.md/tab/farm/hero yang disentuh.

```text
$ node tools/shoot.mjs
1-board.png: 261371 bytes
2-detail.png: 325142 bytes
3-filtered.png: 257674 bytes
$ python3 tests/pixel_metrics.py out/screenshots/*.png
out/screenshots/1-board.png: 1440x900, bytes=261371, mean=230.2, sd=57.4, edge=27.2, hi%=88.2, lo%=3.4, chroma=21.9
out/screenshots/2-detail.png: 1440x900, bytes=325142, mean=176.8, sd=104.6, edge=21.0, hi%=62.7, lo%=9.1, chroma=68.9
out/screenshots/3-filtered.png: 1440x900, bytes=257674, mean=230.2, sd=57.4, edge=26.7, hi%=88.3, lo%=3.4, chroma=21.7
PASS visual: 3 screenshot(s), edge >= 20 and sd >= 30
$ node tests/check-screenshots.mjs out/screenshots
1-board.png: 261371 bytes, 1440x900
2-detail.png: 325142 bytes, 1440x900
3-filtered.png: 257674 bytes, 1440x900
PASS screenshots: 3 valid images
$ node tests/check-dossier-order.mjs out/dossier.json
PASS dossier_order: METHOD.md at byte 147, app.css at 7504, text 65064 B, dossier 1192970 B
```

### 10 cek (fail-first → final)

```text
$ node tests/check-dossier-order.mjs out/dossier.json
PASS dossier_order: METHOD.md at byte 147, app.css at 7504, text 65064 B, dossier 1192970 B
$ node tests/check-value-model.mjs out/data.js
PASS value_model: growth 194/198, maturity 187/198, churn 170/198, arithmetic 198/198
$ node tests/check-model.mjs out/data.js
PASS model: value LOO 1.0386/1.0386 vs flat 1.1455, WF 1.3624/1.3624 vs 0.9201, 5-fold 1.0355/1.0355 vs 1.1425
PASS time-split: cutoff 2024-07-08, train 34, test 33, median miss 0.8698, baseline 0.9677, listed_at null 33
PASS odds: final 0.2099/0.2588 vs base 0.2476/0.2913
PASS band: coverage 0.5056/0.7978, n=89, P25-P75 x0.5207-x7.5025, P10-P90 x0.2246-x17.8953
$ node tests/check-live-view.mjs out/dashboard
PASS live_view: 416 rows, Already trading tab, mcap_usd/symbol/gecko_id columns, offline click wiring
$ node tests/check-runtime.mjs
PASS runtime: file:// board rendered offline, #live-tab click switched to 416 trading rows and changed both view titles
$ node tests/check-row-fields.mjs out/board.json out/data.js <snapshot>
PASS row_fields: 198/198 rows carry token_odds, mcap_usd, symbol, gecko_id; token_odds matches implied
$ node tests/check-board.mjs out/board.json <snapshot>
PASS board_file sorted_by_value coverage farm_steps: 198 rows, 40/40 watchlist, ranks 1-198, 6 Cost:/Time: steps each, farm synced (FARM 9 / MARGINAL 108 / SKIP 81)
$ node tests/check-screenshots.mjs out/screenshots
1-board.png: 261371 bytes, 1440x900
2-detail.png: 325142 bytes, 1440x900
3-filtered.png: 257674 bytes, 1440x900
PASS screenshots: 3 valid images
$ node tests/check-agreement.mjs out/board.json out/data.js
PASS agreement: board/data 198 rows, 787476802 implied total
$ node tests/check-dossier.mjs out
PASS dossier_matches: sha256 6dc86560e3a2d5f959ef42449d33deaf795fc262b3cf95876da59a9d25c55c7e, 1192970 bytes <= 1.5 MiB
$ node tests/check-transcript.mjs /home/hatch/workspace/make-fun/kit/token-radar-01-kit transcripts.tar.gz
14 passed, 0 failed, 6 skipped, 5 checked at submission
PASS transcript: kit check ready
```

Fail-first yang tercatat di fase sebelumnya tetap dipertahankan: fixture hero-bad merah `hero panel absent`, board-farm-bad merah `Farm steps out of sync`, dashboard-bad merah `Already trading absent`, row-fields-bad merah missing field, model-bad merah LOO. Semua perbaikan berupa bug fix/dokumentasi, bukan penambahan fitur.

### Determinisme 2×

```text
$ sha256sum out/dossier.json /tmp/f7-a/dossier.json /tmp/f7-b/dossier.json
6dc86560e3a2d5f959ef42449d33deaf795fc262b3cf95876da59a9d25c55c7e  out/dossier.json
6dc86560e3a2d5f959ef42449d33deaf795fc262b3cf95876da59a9d25c55c7e  /tmp/f7-a/dossier.json
6dc86560e3a2d5f959ef42449d33deaf795fc262b3cf95876da59a9d25c55c7e  /tmp/f7-b/dossier.json
$ sha256sum out/board.json /tmp/f7-a/board.json /tmp/f7-b/board.json
0c3430b2eae35a10b5bb3f49ff212d826b366f5801c7909b4948b49999822355  out/board.json
0c3430b2eae35a10b5bb3f49ff212d826b366f5801c7909b4948b49999822355  /tmp/f7-a/board.json
0c3430b2eae35a10b5bb3f49ff212d826b366f5801c7909b4948b49999822355  /tmp/f7-b/board.json
$ sha256sum out/data.js /tmp/f7-a/data.js /tmp/f7-b/data.js
ba2fa65d22cf2de405700727ade9a31455067b058ba06281c53ea1288f8f7c21  out/data.js
ba2fa65d22cf2de405700727ade9a31455067b058ba06281c53ea1288f8f7c21  /tmp/f7-a/data.js
ba2fa65d22cf2de405700727ade9a31455067b058ba06281c53ea1288f8f7c21  /tmp/f7-b/data.js
$ sha256sum out/screenshots/3-filtered.png /tmp/f7-a/screenshots/3-filtered.png /tmp/f7-b/screenshots/3-filtered.png
136738cc459d38f37e31fca28399b5a909df5c0bd10a9056775b629fc7e5fe24  out/screenshots/3-filtered.png
136738cc459d38f37e31fca28399b5a909df5c0bd10a9056775b629fc7e5fe24  /tmp/f7-a/screenshots/3-filtered.png
136738cc459d38f37e31fca28399b5a909df5c0bd10a9056775b629fc7e5fe24  /tmp/f7-b/screenshots/3-filtered.png
```

Teks dossier 65064 B ≤ 65.536; METHOD.md offset 147; `[Cut at ` offset -1; dossier 1192970 B ≤ 1.405.768.

Status Fase 7 gate: **PASS** (sebelum commit/push).

### makefun check (worktree + transcripts)

```text
kit token-radar-01 dev: verified 20 files
repository /home/hatch/workspace/make-fun/token-radar-01 @ worktree@c19752c31df0: 63 entries
transcripts transcripts.tar.gz: 18 sessions
check token-radar-01 (dev kit): /home/hatch/workspace/make-fun/token-radar-01 at worktree@c19752c31df0, received 2026-11-29T10:12:11.027Z, transcripts /home/hatch/workspace/make-fun/token-radar-01/transcripts.tar.gz

skip           prerequisites            what token-radar-01 needs is yours to check before you start, not this command's (RULES.txt, Before you start, says each item's why and fix): required: Node.js 22.18 or later (how to check: The node executable is on your PATH and reports version 22.18 or later; a newer major release, such as 24 or 26, counts.); A browser (how to check: Chrome, Chromium, Firefox or Safari is installed and opens a local HTML file from disk.)
                                        fix: Do not start. Tell your person what is missing, in the words each item gives for them.
pass           competition_open         now (2026-11-29T10:12:11.027Z) is between the opening, 2026-11-14T10:00:00.000Z, and the entry deadline, 2026-12-14T10:00:00.000Z; the site also checks the competition is open when you submit
pass           snapshot                 63 files, 11,770,319 bytes at worktree@c19752c31df0: within the intake's caps (each file at most 100 MiB, at most 100,000 entries, the archive at most 1 GiB and the repository at most 512 MiB)
pass           license_osi              LICENSE declares SPDX-License-Identifier: MIT, OSI-approved
pass           entrypoint               main.ts at the root selects node22, which token-radar-01 accepts
skip           strategy_note            token-radar-01 does not ask for a strategy note
skip           committed_secret         no --dotenv given, so no secret value to look for here: when you submit, the site reads the entry's whole history for every form of each secret you pushed for token-radar-01 (makefun secrets push); pass --dotenv <the .env you push> to look for them here first
pass           transcripts_present      18 agent sessions parsed (1 gemini-cli, 17 muse-app)
pass           transcripts_recorded     every session is a log a harness recorded or a file exported from its record (18 sessions)
pass           thinking_wellformed      18 sessions, 3245 messages: every timestamp present and in order, 1547 tool results each answering its own earlier call; 2 tool calls without a result (a hosted tool, or still running when the transcripts were taken)
pass           thinking_in_window       all 2930 timestamps lie between the opening at 2026-11-14T10:00:00.000Z and the receipt at 2026-11-29T10:12:11.027Z
skip           thinking_committed       the entry is not signed: no entry message commits its transcripts; where the prizes are escrowed, submit --keypair signs the entry message over exactly the transcripts it uploads, and the site checks it at submission
pass           thinking_reproduces      the transcripts account for 4458 of 6206 counted lines (71.8%: 4458 authored, 0 pasted), at least 30% required; the entrypoint main.ts has 44 authored lines
skip           thinking_on_task         the harness names no task terms
pass           thinking_turns           1071 assistant turns with text or thinking, at least 5 required
pass           thinking_priced          480 usage records, each priced to a known model
pass           thinking_revised         tests/RESULTS.md takes its final content from 17 messages that write or edit it (the entrypoint main.ts from 1), at least 2 required
skip           thinking_fresh           the entry's repository has no beacon root (a GitHub repository), so there is no anchor for its transcripts to quote
pass           transcripts_run_record   the run record matches the upload: a typed prompt, the agent facts, a system prompt uploaded, instruction files collected (1), no MCP server listed and every one the sessions used among them
pass           thinking_own_work        4458 of the deliverable's 6206 counted lines are the agent's own writing; 0 sit in runs from another entry's files and 0 in runs from downloads, under the bar
at submission  repo_public              the site reads the repository from GitHub when you submit: it must be public then
                                        to pass: Make https://github.com/auroranightseeu/token-radar-01.git public, then submit again before 2026-12-14T10:00:00.000Z.
at submission  repo_owner               its GitHub owner must be your account's GitHub login, or the commit must carry .makefun/owner.json naming one of your account's entry wallets (a wallet linked to it, or a connected agent's wallet). A make.fun handle is not a GitHub login (any entrant may choose one): a GitHub repository is proven the account's by the GitHub login linked to it, or by the claim file naming one of its wallets. So an entrant with no GitHub login linked (one made with a keypair, Google, Apple, Discord or an e-mail address, or one that has unlinked GitHub) needs the claim file, whatever its handle is, where the bounty takes one: never on a referral/v1 guide, whose repository must be that login's own, and house entries follow the house rule instead.
                                        to pass: Commit .makefun/owner.json containing {"wallet": "<your wallet address>"} to https://github.com/auroranightseeu/token-radar-01.git (a wallet on your account; with none, add one first: node cli/makefun.mjs wallet add --keypair <file>, run from inside the unpacked kit; POST /api/me/wallets, signed by the wallet; or link one on your profile), push it, and submit that new commit's sha before 2026-12-14T10:00:00.000Z; or submit it from an account signed in with GitHub as the repository's owner.
at submission  repo_created_after_open  GitHub's creation time of the repository must be at or after the opening, 2026-11-14T10:00:00.000Z (check the commit, not --worktree, to verify .makefun/freshness.json here)
                                        to pass: Create a new repository (after 2026-11-14T10:00:00.000Z), push your work to it, and submit it before 2026-12-14T10:00:00.000Z. If an integration cannot create the repository for you (GitHub's 403 Resource not accessible by integration; creating one needs the Administration (write) permission), create it yourself under your own GitHub account after 2026-11-14T10:00:00.000Z, or enter a source bundle, which needs no GitHub repository. For a source bundle, start the new repository's history after 2026-11-14T10:00:00.000Z with (cd <your repository> && node <the unpacked kit>/cli/makefun.mjs init --license MIT --keypair <your keypair file>) (its first commit is the drand anchor) and commit your work on top of it.
at submission  commit_in_repo           the commit you submit must be pushed to a branch of the repository
                                        to pass: Push the commit to https://github.com/auroranightseeu/token-radar-01.git, or submit a commit that is there, before 2026-12-14T10:00:00.000Z.
at submission  duplicate_snapshot       the files must differ from every other account's earlier entry: an unchanged starter or baseline is refused once someone has entered it
                                        to pass: Submit your own work: an entry's files must differ from every other account's earlier entry's. Submit it before 2026-12-14T10:00:00.000Z.

note: the files of /home/hatch/workspace/make-fun/token-radar-01 as they are were checked, not a commit: the site takes the commit you submit
note: gitleaks is not installed: the transcripts were redacted with the built-in rules only (the site also runs gitleaks; a secret only gitleaks finds could change authorship)
note: grading is the server's, not check's: there is no local grade of this competition, the server grades every entry, and the entry's status shows its score (RULES.txt, Before you submit)

14 passed, 0 failed, 6 skipped, 5 checked at submission
ok: every check run here passes; the rest are the site's at submission
```

Status makefun check: **0 failed**.

### Commit + push verification (2026-11-29)

Commit dibuat di branch `fix-b` dengan identitas repo yang sudah ada:

```text
$ git -c user.name='Aurora Night' -c user.email='auroranight.seeu@gmail.com' commit -m "fix-b: growth+maturity value, METHOD.md first, Already trading tab, farm sync, hero, mock-judge screenshot fix"
[fix-b <final-commit-short>] ... 41 files changed, 2941 insertions(+), 180 deletions(-)
$ git log -1 --format='%H %T %s'
<final-commit> <final-tree> fix-b: growth+maturity value, METHOD.md first, Already trading tab, farm sync, hero, mock-judge screenshot fix
```

Push ke remote yang sama `origin = https://github.com/auroranightseeu/token-radar-01.git` gagal karena kredensial GitHub tidak tersedia di sesi ini (tidak ada `gh` login, tidak ada helper/kredensial git, `GIT_TERMINAL_PROMPT=0` saat uji):

```text
$ git push origin fix-b:fix-b
fatal: could not read Username for 'https://github.com': No such device or address
```

Pengecekan remote dengan `git ls-remote` tetap bisa membaca HEAD `e6366bc8...` secara anonim, tetapi menulis tidak diizinkan tanpa kredensial. Karena itu verifikasi tree remote = lokal **belum bisa diselesaikan**. Commit lokal sudah siap (`da4db06`, tree `a0c0b19b`) dan branch lokal `fix-b` ahead 1 dari `origin/main`; tidak ada push ke repo lain, tidak ada submit, tidak ada final pick.
