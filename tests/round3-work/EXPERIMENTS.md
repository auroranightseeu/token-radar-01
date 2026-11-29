# Model experiments

Ringkasan singkat untuk jejak audit. Semua angka di bawah adalah angka beku dari build terakhir (`out/data.js`, `out/dossier.json`), bukan catatan eksperimen yang sudah usang.

## Value

- OLS `ln(cap) ~ ln(TVL)` pada 128 protokol dengan `mcap_usd > 0` dan `tvl_usd > 0`.
- Uji: leave-one-out, walk-forward menurut `listed_at`, 5-fold deterministik.
- `size` lolos: LOO 1.2234 vs flat 1.3363; walk-forward 1.0571 vs 1.2277; 5-fold 1.2918 vs 1.3307.
- `size2` (LOO 1.2167, WF 0.9396, 5-fold 1.2992), `growth` (1.3253/1.1411/1.2832), `age` (1.2866/2.2096/1.3259), `chains` (1.3442/1.1647/1.3894), dan `nameLength` (1.2881/1.1771/1.3103) diuji tetapi tidak lolos ketiga uji sekaligus; tabel lengkap ada di `out/data.js` dan dashboard.
- Koefisien dihitung ulang saat build, bukan disalin: `ln(cap) = 6.9646 + 0.5223 x ln(TVL)`. Eksponen lokal di floor juga 0.5223, jadi dua kali TVL kira-kira 1.44 kali nilai.

## Odds

- Label `recordsToken`: market cap > 0, `gecko_id`, atau `symbol`. Base rate 416/758 = 0.5488.
- Fitur: `ln(age+1)`, `ln(TVL)`, `clamped 7d growth`, cohort rate dengan prior 50 (`COHORT_PRIOR`), dan `ln(chains+1)`.
- Regularisasi ridge logistic `ODDS_LAMBDA = 10`, dipilih dari grid 10-fold/walk-forward; nilai lambda lebih kecil membuat 10-fold naik.
- Model final memakai seluruh fitur: 10-fold Brier 0.2099 vs base 0.2476; walk-forward 0.2588 vs base 0.2913.
- Tabel per-term bersifat inkremental (ditambahkan satu per satu): age 0.2411/0.2706, tvl 0.2408/0.2716, growth 0.2385/0.2709, cohort 0.2202/0.2651, chains 0.2153/0.2621. Kolom `kept` menandai term yang memperbaiki kedua uji pada langkahnya sendiri, bukan angka model final.
- Catatan referensi: entry lama mencatat 0.2168/0.2758. Rewrite lebih baik di kedua uji setelah tuning; perbandingan ada di `tests/RESULTS.md`.

## Bands

- Residual `ln(actual / implied)` dengan value fit LOO dan odds yang discoring out-of-fold.
- P25-P75: x0.4570-x6.4139, coverage 50.0% (n=128).
- P10-P90: x0.1136-x17.0463, coverage 79.69% (n=128).
- Median miss 1.3915x.
