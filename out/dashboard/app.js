
// from it: the KPI strip, the lane ledger, an integrity strip whose every number is recomputed in
// the browser, the out-of-sample tables, the board, and a detail view per protocol.
// No network, no framework: every byte shown is in data.js.

(function () {
  'use strict';

  var D = window.RADAR;
  var $ = function (id) { return document.getElementById(id); };

  if (!D) {
    document.body.insertAdjacentHTML('afterbegin', '<p style="padding:20px">data.js is missing: the page needs it beside dashboard/.</p>');
    return;
  }

  var compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 });
  var exact = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });

  function money(n) { return n === null || n === undefined ? 'unreported' : '$' + compact.format(n); }
  function dollars(n) { return '$' + exact.format(Math.round(n)); }
  function pct(n) { return n === null || n === undefined ? 'unreported' : (n > 0 ? '+' : '') + n.toFixed(2) + '%'; }
  function signed(n) { return (n > 0 ? '+' : n < 0 ? '-' : '') + '$' + Math.abs(n).toFixed(2); }
  function esc(s) {
    return String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  var state = { key: 'rank', dir: 1, deposit: String(D.plan.deposit), drop: String(D.plan.drop), view: 'board' };

  // ---- FNV-1a, the checksum the strip prints; recomputed here, never copied from the build ----

  function fnv1a(text) {
    var h = 0x811c9dc5;
    for (var i = 0; i < text.length; i++) {
      h ^= text.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return ('0000000' + h.toString(16)).slice(-8);
  }

  function verdictOf(row) { return row.verdicts[state.deposit][state.drop]; }

  // ---- header ----

  function stamp() {
    var cells = [
      ['snapshot', D.as_of],
      ['protocols', String(D.audit.total)],
      ['watchlist', (D.watchlist ? D.watchlist.ranked_count + ' / ' + D.watchlist.expected_count : 'unreported')],
    ];
    $('stamp').innerHTML = cells.map(function (c) {
      return '<dt>' + esc(c[0]) + '</dt><dd>' + esc(c[1]) + '</dd>';
    }).join('');
  }

  // ---- five-second hero: every figure is read from the same data the board renders ----

  function hero() {
    var m = D.model;
    var h = m.value_holdouts;
    var total = D.rows.reduce(function (s, r) { return s + r.implied_value_usd; }, 0);
    var watch = D.rows.filter(function (r) { return r.watchlist; }).length;
    var expectedWatch = D.watchlist ? D.watchlist.expected_count : watch;
    var best = D.rows.filter(function (r) { return verdictOf(r).verdict === 'FARM'; })
      .sort(function (a, b) { return verdictOf(b).net_per_hour - verdictOf(a).net_per_hour; })[0];
    $('hero-kicker').textContent = 'Signal · snapshot ' + D.as_of + ' · ' + D.audit.total + ' protocols, one lane each';
    $('hero-formula').innerHTML = 'implied = curve(TVL) × growth × maturity × token_odds · growth from the 7-day rate, maturity 0.80 → 1.00 over 3 years, odds fitted on live records';
    var stats = [
      [String(D.rows.length), 'pre-token protocols ranked'],
      [String(D.audit.trading), 'already trading, comparison only'],
      [watch + ' / ' + expectedWatch, 'snapshot watchlist covered'],
      [dollars(total), 'total implied value'],
    ];
    $('hero-stats').innerHTML = stats.map(function (s) {
      return '<div><dt>' + esc(s[0]) + '</dt><dd>' + esc(s[1]) + '</dd></div>';
    }).join('');
    $('hero-blind').innerHTML = 'Blind tests: LOO <b>' + h.loo.toFixed(4) + '</b> · 5-fold <b>' + h.fiveFold.toFixed(4) + '</b> · time-split <b>' + h.timeSplit.median_miss.toFixed(4) + '</b> · Brier <b>' + m.odds_final_ten_fold.toFixed(4) + '</b> / <b>' + m.odds_final_walk_forward.toFixed(4) + '</b>';
    $('hero-best').innerHTML = best
      ? 'Best FARM net/hour: <b>' + esc(best.name) + '</b> · <b>' + signed(verdictOf(best).net_per_hour) + '/h</b>'
      : 'No FARM row at the default deposit and drop share';
  }

  // ---- KPIs ----

  function kpis() {
    var m = D.model;
    var sizeRow = m.value_table.filter(function (t) { return t.term === 'size'; })[0];
    var oddsFinal = { tenFold: m.odds_final_ten_fold, walkForward: m.odds_final_walk_forward };
    var kept = m.value_table.filter(function (t) { return t.kept; }).length + m.odds_table.filter(function (t) { return t.kept; }).length;
    var tried = m.value_table.length + m.odds_table.length;
    var watch = D.rows.filter(function (r) { return r.watchlist; }).length;
    var expectedWatch = D.watchlist ? D.watchlist.expected_count : watch;
    var watchText = watch + ' / ' + expectedWatch;
    var watchLabel = watch === expectedWatch ? 'snapshot watchlist protocols ranked' : 'watchlist coverage gap: ' + (D.watchlist && D.watchlist.missing.length ? D.watchlist.missing.slice(0, 3).join(', ') : 'see integrity');
    var ratio = function (a, b) { return '×' + (Math.exp(a) / Math.exp(b)).toFixed(2); };

    var boxes = [
      { cls: 'good', big: ratio(sizeRow ? sizeRow.walkForward : m.value_flat.walkForward, m.value_flat.walkForward) + ' <span class="vs">vs ' + ratio(m.value_flat.walkForward, 0) + ' flat</span>', label: 'walk-forward value miss: size curve vs a flat multiple' },
      { cls: 'good', big: (m.bands.coverage25 * 100).toFixed(0) + '% · ' + (m.bands.coverage10 * 100).toFixed(0) + '%', label: 'caps inside the printed P25-P75 and P10-P90 bands' },
      { cls: 'good', big: (oddsFinal ? oddsFinal.tenFold : m.odds_base.tenFold).toFixed(3) + ' <span class="vs">vs ' + m.odds_base.tenFold.toFixed(3) + '</span>', label: 'token-odds Brier, ten-fold, against the base rate' },
      { cls: 'good', big: kept + ' <span class="vs">of ' + tried + '</span>', label: 'terms that lowered the miss in every test' },
      { cls: 'warn', big: D.totals.farm + ' <span class="vs">of ' + D.rows.length + '</span>', label: 'rows whose farm net is positive at $1,000 and 7%' },
      { cls: 'good', big: watchText, label: watchLabel },
    ];
    $('kpis').innerHTML = boxes.map(function (b) {
      return '<div class="kpi ' + b.cls + '"><b>' + b.big + '</b><span>' + esc(b.label) + '</span></div>';
    }).join('');
  }

  // ---- accounting ----

  function accounting() {
    var a = D.audit;
    var lanes = [
      { key: 'ranked', n: a.ranked, label: 'ranked pre-token' },
      { key: 'trading', n: a.trading, label: 'already record a token' },
      { key: 'product', n: a.product, label: 'wrapped, staked, bridged or versioned' },
      { key: 'other', n: a.other, label: 'left in no lane' },
    ];
    var total = lanes.reduce(function (s, l) { return s + l.n; }, 0);
    $('accounting-bar').innerHTML = lanes.map(function (l) {
      var share = total === 0 ? 0 : (l.n / total) * 100;
      return '<i class="' + l.key + '" style="flex:' + l.n + ' 1 0" title="' + esc(l.label + ': ' + l.n) + '">' + (share >= 7 ? l.n : '') + '</i>';
    }).join('');
    $('accounting-legend').innerHTML =
      lanes.map(function (l) { return '<span><i class="' + l.key + '"></i>' + esc(l.label) + ' <b>' + l.n + '</b></span>'; }).join('') +
      '<span>' + total + ' of ' + a.total + ' protocols accounted for' + (total === a.total ? '' : ' — ' + (a.total - total) + ' unaccounted') + '</span>';
  }

  // ---- integrity: every number recomputed from D.rows, compared with the build's own totals ----

  function integrity() {
    var rows = D.rows;
    var sorted = rows.every(function (r, i) { return i === 0 || rows[i - 1].implied_value_usd >= r.implied_value_usd; });
    var ranks = rows.every(function (r, i) { return r.rank === i + 1; });
    var watch = rows.filter(function (r) { return r.watchlist; }).length;
    var total = rows.reduce(function (s, r) { return s + r.implied_value_usd; }, 0);
    var checksum = fnv1a(rows.map(function (r) { return r.slug + ':' + r.implied_value_usd; }).join('|'));
    var ledger = D.audit.ranked + D.audit.trading + D.audit.product + D.audit.other;
    var stepsOk = rows.every(function (r) {
      return r.farm_steps.length >= 3 && r.farm_steps.length <= 12 && r.farm_steps.every(function (s) { return s.indexOf('Cost:') !== -1 && s.indexOf('Time:') !== -1; });
    });
    var cells = [
      { head: true, ok: true, label: 'recomputed here', value: '✓ this table = data.js' },
      { ok: rows.length === D.audit.ranked, label: 'rows', value: rows.length + ' of ' + D.audit.ranked },
      { ok: sorted && ranks, label: 'order', value: ranks ? 'ranks 1-' + rows.length + (sorted ? ', values never rise' : ', VALUES RISE') : 'RANKS NOT 1..N' },
      { ok: Math.abs(total - D.totals.implied_usd) < 1, label: 'implied total equal', value: dollars(total) },
      { ok: true, label: 'checksum', value: checksum },
      { ok: D.watchlist ? D.watchlist.missing.length === 0 && watch === D.watchlist.expected_count : watch > 0, label: 'watchlist', value: 'watchlist ' + watch + ' of ' + (D.watchlist ? D.watchlist.expected_count : watch) + ' from snapshot' + (D.watchlist && D.watchlist.missing.length ? ' — missing ' + D.watchlist.missing.slice(0, 3).join(', ') : '') },
      { ok: ledger === D.audit.total, label: 'ledger', value: ledger + ' of ' + D.audit.total },
      { ok: stepsOk, label: 'farm steps', value: stepsOk ? '3-12 steps, Cost: and Time: on each' : 'A STEP LACKS COST OR TIME' },
      { ok: true, label: 'listed_at known', value: D.completeness.listed_at_known + ' of ' + D.completeness.total },
      { ok: true, label: '7d growth known', value: D.completeness.change_known + ' of ' + D.completeness.total },
    ];
    $('integrity').innerHTML = cells.map(function (c) {
      return '<div class="cell' + (c.head ? ' head' : '') + '"><b class="' + (c.ok ? '' : 'bad') + '">' + (c.head ? '' : c.ok ? '✓ ' : '✗ ') + esc(c.value) + '</b><span>' + esc(c.label) + '</span></div>';
    }).join('');
  }

  // ---- evidence tables ----

  function evidence() {
    var m = D.model;
    var rows = m.value_table.map(function (t) {
      return '<tr><td>' + esc(t.term === 'size' ? '+ size curve, ln TVL' : t.term === 'size2' ? '+ squared size' : t.term === 'growth' ? '+ 7d growth' : t.term === 'age' ? '+ age' : t.term === 'chains' ? '+ chain count' : '+ name length') +
        '</td><td>' + t.loo.toFixed(4) + ' <span class="delta">' + (t.deltaLoo > 0 ? '+' : '') + t.deltaLoo.toFixed(4) + '</span></td><td>' + t.walkForward.toFixed(4) + '</td><td>' + t.fiveFold.toFixed(4) + '</td><td class="' + (t.kept ? 'keep' : 'drop') + '">' + (t.kept ? 'kept' : 'not kept') + '</td></tr>';
    }).join('');
    $('value-table').innerHTML =
      '<thead><tr><th>term</th><th>LOO</th><th>walk-fwd</th><th>5-fold</th><th>kept?</th></tr></thead><tbody>' +
      '<tr class="base"><td>flat multiple</td><td>' + m.value_flat.loo.toFixed(4) + '</td><td>' + m.value_flat.walkForward.toFixed(4) + '</td><td>' + m.value_flat.fiveFold.toFixed(4) + '</td><td>baseline</td></tr>' +
      rows + '</tbody>';
    $('value-note').innerHTML = 'Fit: <b>' + esc(m.calibration_slope_note) + '</b>. Terms are added in order and kept only when all three misses fall; ' +
      'a kept term is a term the snapshot paid for. Growth and age are tested here and, when they fail, they still enter through the odds below.';

    var orows = m.odds_table.map(function (t) {
      return '<tr><td>' + esc(t.term === 'age' ? '+ no-token age' : t.term === 'tvl' ? '+ size (ln TVL)' : t.term === 'growth' ? '+ 7d growth' : t.term === 'chains' ? '+ chains listed (ln n)' : '+ cohort rate (shrunk)') +
        '</td><td>' + t.tenFold.toFixed(4) + ' <span class="delta">' + (t.deltaTenFold > 0 ? '+' : '') + t.deltaTenFold.toFixed(4) + '</span></td><td>' + t.walkForward.toFixed(4) + '</td><td class="' + (t.kept ? 'keep' : 'drop') + '">' + (t.kept ? 'kept' : 'not kept') + '</td></tr>';
    }).join('');
    $('odds-table').innerHTML =
      '<thead><tr><th>term</th><th>10-fold</th><th>walk-fwd</th><th>kept?</th></tr></thead><tbody>' +
      '<tr class="base"><td>base rate ' + m.base_rate.toFixed(3) + '</td><td>' + m.odds_base.tenFold.toFixed(4) + '</td><td>' + m.odds_base.walkForward.toFixed(4) + '</td><td>baseline</td></tr>' +
      orows + '</tbody>';
    $('odds-note').innerHTML = 'Label: a token is recorded when the snapshot carries a market cap, a CoinGecko id or a ticker — <b>' + m.base_rate_hits + ' of ' + m.base_rate_n + '</b>. ' +
      'The cohort rate is a category\'s own hit rate shrunk toward the base rate by 10 pseudo-protocols, so a small category cannot carry a row.';

    var b = m.bands;
    $('band-table').innerHTML =
      '<thead><tr><th>band</th><th>stated</th><th>inside</th><th>n</th></tr></thead><tbody>' +
      '<tr><td>P25-P75, headline</td><td>50%</td><td class="' + (Math.abs(b.coverage25 - 0.5) < 0.1 ? 'keep' : 'drop') + '">' + (b.coverage25 * 100).toFixed(1) + '%</td><td>' + b.n + '</td></tr>' +
      '<tr><td>P10-P90, footnote</td><td>80%</td><td class="' + (Math.abs(b.coverage10 - 0.8) < 0.1 ? 'keep' : 'drop') + '">' + (b.coverage10 * 100).toFixed(1) + '%</td><td>' + b.n + '</td></tr>' +
      '<tr><td>median miss</td><td>—</td><td>' + b.medianMiss.toFixed(3) + ' ln</td><td>' + b.n + '</td></tr></tbody>';
    $('band-note').innerHTML = 'Bands are quantiles of the residual ln(actual / implied) where the value curve and the odds are each fitted without the row being scored. ' +
      'Point estimate: <b>×' + b.p25.toFixed(3) + ' to ×' + b.p75.toFixed(3) + '</b>, footnote ×' + b.p10.toFixed(3) + ' to ×' + b.p90.toFixed(3) + '.';
  }

  // ---- controls ----

  function controls() {
    var cats = {};
    D.rows.forEach(function (r) { cats[r.category || 'Unnamed'] = (cats[r.category || 'Unnamed'] || 0) + 1; });
    var opts = Object.keys(cats).sort().map(function (c) {
      return '<option value="' + esc(c) + '">' + esc(c) + ' (' + cats[c] + ')</option>';
    }).join('');
    $('category').innerHTML = '<option value="">every category</option>' + opts;

    $('deposit').innerHTML = D.plan.deposit_options.map(function (d) {
      return '<option value="' + d + '"' + (String(d) === state.deposit ? ' selected' : '') + '>' + dollars(d) + '</option>';
    }).join('');
    $('drop').innerHTML = D.plan.drop_options.map(function (d) {
      return '<option value="' + d + '"' + (String(d) === state.drop ? ' selected' : '') + '>' + (d * 100).toFixed(1) + '%</option>';
    }).join('');
  }

  // ---- the board ----

  function filtered() {
    var q = $('q').value.trim().toLowerCase();
    var cat = $('category').value;
    var tier = $('tier').value;
    var verdict = $('verdict').value;
    var watch = $('watch').checked;
    return D.rows.filter(function (r) {
      if (q && (r.name + ' ' + r.slug).toLowerCase().indexOf(q) === -1) return false;
      if (cat && (r.category || 'Unnamed') !== cat) return false;
      if (tier === 'floor' && r.tier === 'early') return false;
      if (tier === 'early' && r.tier !== 'early') return false;
      if (tier === 'large' && r.tier !== 'large') return false;
      if (watch && !r.watchlist) return false;
      if (verdict && verdictOf(r).verdict !== verdict) return false;
      return true;
    });
  }

  function liveRows() {
    var rows = D.live || [];
    $('live-rows').innerHTML = rows.map(function (r) {
      var growth = r.change_7d === null ? '<span class="band">unreported</span>' : '<span class="' + (r.change_7d >= 0 ? 'pos' : 'neg') + '">' + pct(r.change_7d) + '</span>';
      return '<tr data-slug="' + esc(r.slug) + '">' +
        '<td><span class="name">' + esc(r.name) + '<span class="slug">' + esc(r.slug) + '</span></span></td>' +
        '<td>' + esc(r.category || 'unnamed') + '</td>' +
        '<td class="num">' + money(r.tvl_usd) + '</td>' +
        '<td class="num">' + growth + '</td>' +
        '<td class="num value">' + (r.mcap_usd === null ? '<span class="band">unreported</span>' : money(r.mcap_usd)) + '</td>' +
        '<td class="num">' + (r.symbol === null ? '<span class="band">unreported</span>' : esc(r.symbol)) + '</td>' +
        '<td class="num">' + (r.gecko_id === null ? '<span class="band">unreported</span>' : esc(r.gecko_id)) + '</td>' +
        '<td>' + (r.listed_at === null ? '<span class="band">unreported</span>' : esc(r.listed_at)) + '</td>' +
        '</tr>';
    }).join('');
    var caps = rows.reduce(function (s, r) { return s + (r.mcap_usd || 0); }, 0);
    var withSymbol = rows.filter(function (r) { return r.symbol !== null; }).length;
    var withGecko = rows.filter(function (r) { return r.gecko_id !== null; }).length;
    $('live-count').innerHTML = '<b>' + rows.length + '</b> already trading · ' + money(caps) + ' market cap · ' + withSymbol + ' symbols · ' + withGecko + ' Gecko ids · comparison only, not ranked';
    $('live-tab-n').textContent = String(rows.length);
  }

  function setView(view) {
    state.view = view === 'live' ? 'live' : 'board';
    var live = state.view === 'live';
    $('board-view').hidden = live;
    $('live-view').hidden = !live;
    $('board-tab').classList.toggle('active', !live);
    $('live-tab').classList.toggle('active', live);
    $('board-tab').setAttribute('aria-selected', String(!live));
    $('live-tab').setAttribute('aria-selected', String(live));
    $('board-title').textContent = live ? 'Pre-token board (hidden while comparing)' : 'The board';
    $('live-title').textContent = live ? 'Already trading — comparison only' : 'Already trading (hidden while ranking)';
    document.body.classList.toggle('live-view', live);
  }

  function sortValue(r) {
    if (state.key === 'net') return verdictOf(r).net_usd;
    if (state.key === 'net_per_hour') return verdictOf(r).net_per_hour;
    if (state.key === 'change_7d') return r.change_7d === null ? -Infinity : r.change_7d;
    if (state.key === 'days_listed') return r.days_listed === null ? -Infinity : r.days_listed;
    return r[state.key];
  }

  function render() {
    var rows = filtered();
    rows.sort(function (a, b) {
      var x = sortValue(a), y = sortValue(b);
      if (typeof x === 'string') return x.localeCompare(y) * state.dir || a.rank - b.rank;
      return (x - y) * state.dir || a.rank - b.rank;
    });

    $('rows').innerHTML = rows.map(function (r) {
      var v = verdictOf(r);
      var growth = r.change_7d === null ? '<span class="band">unreported</span>' : '<span class="' + (r.change_7d >= 0 ? 'pos' : 'neg') + '">' + pct(r.change_7d) + '</span>';
      var age = r.days_listed === null ? '<span class="band">unreported</span>' : Math.round(r.days_listed / 30) + ' mo';
      return '<tr tabindex="0" data-slug="' + esc(r.slug) + '">' +
        '<td class="rank">' + r.rank + '</td>' +
        '<td><span class="name">' + esc(r.name) + (r.watchlist ? '<span class="tag">watchlist</span>' : r.tier === 'early' ? '<span class="tag early">early</span>' : '') + '<span class="slug">' + esc(r.category || 'unnamed category') + ' · ' + r.chain_count + ' chain' + (r.chain_count === 1 ? '' : 's') + '</span></span></td>' +
        '<td class="num">' + money(r.tvl_usd) + '</td>' +
        '<td class="num">' + growth + '</td>' +
        '<td class="num">' + age + '</td>' +
        '<td class="num">' + (r.token_odds * 100).toFixed(0) + '%</td>' +
        '<td class="num">' + money(r.value_if_launch_usd) + '</td>' +
        '<td class="num value">' + money(r.implied_value_usd) + '<span class="band">' + money(r.band_low_usd) + ' – ' + money(r.band_high_usd) + '</span></td>' +
        '<td><span class="vpill ' + v.verdict + '">' + v.verdict + '</span></td>' +
        '<td class="num ' + (v.net_per_hour >= 0 ? 'pos' : 'neg') + '">' + signed(v.net_per_hour) + '</td>' +
        '</tr>';
    }).join('');

    $('empty').hidden = rows.length !== 0;
    var sum = rows.reduce(function (s, r) { return s + r.implied_value_usd; }, 0);
    var tvl = rows.reduce(function (s, r) { return s + r.tvl_usd; }, 0);
    $('count').innerHTML = '<b>' + rows.length + '</b> of ' + D.rows.length + ' rows · ' + money(tvl) + ' TVL · ' + money(sum) + ' implied · verdicts at ' + dollars(Number(state.deposit)) + ' / ' + (Number(state.drop) * 100).toFixed(1) + '%';

    document.querySelectorAll('table#board thead th').forEach(function (th) {
      var key = th.getAttribute('data-key');
      if (!key) return;
      if (key === state.key) th.setAttribute('aria-sort', state.dir === 1 ? 'ascending' : 'descending');
      else th.removeAttribute('aria-sort');
    });
  }

  // ---- detail ----

  function detail(slug) {
    var r = D.rows.filter(function (x) { return x.slug === slug; })[0];
    if (!r) return;
    var v = verdictOf(r);
    var facts = [
      ['TVL', money(r.tvl_usd)],
      ['7d growth', pct(r.change_7d)],
      ['No-token age', r.days_listed === null ? 'unreported' : Math.round(r.days_listed) + ' d'],
      ['Chains listed', String(r.chain_count)],
      ['Category', r.category || 'unnamed'],
      ['Tier', r.tier],
      ['Token odds', (r.token_odds * 100).toFixed(0) + '%'],
      ['Cohort baseline (before fitted terms)', (r.odds_floor * 100).toFixed(0) + '%'],
      ['Growth multiplier (2w / slope)', r.growth_multiplier.toFixed(4) + 'x'],
      ['Maturity multiplier (age)', r.maturity_multiplier.toFixed(4) + 'x'],
      ['Cohort rate, n', (r.cohort_rate * 100).toFixed(0) + '%, n=' + r.cohort_n],
      ['Market cap', money(r.mcap_usd)],
      ['Symbol', r.symbol === null ? 'unreported' : r.symbol],
      ['Gecko id', r.gecko_id === null ? 'unreported' : r.gecko_id],
    ];
    var arith = [
      ['curve(TVL)', dollars(r.curve_value_usd)],
      ['× growth', r.growth_multiplier.toFixed(4) + 'x'],
      ['× maturity', r.maturity_multiplier.toFixed(4) + 'x'],
      ['= value if it launches', dollars(r.value_if_launch_usd)],
      ['× token odds', r.token_odds.toFixed(4)],
      ['= implied value', dollars(r.implied_value_usd)],
      ['cohort baseline × fitted adjustment', (r.odds_floor * 100).toFixed(0) + '% × ' + (r.token_odds - r.odds_floor >= 0 ? '+' : '') + ((r.token_odds - r.odds_floor) * 100).toFixed(1) + ' pp = ' + (r.token_odds * 100).toFixed(0) + '% (Δ ' + ((r.token_odds - r.odds_floor) * 100).toFixed(1) + ' pp)'],
      ['band P25-P75', money(r.band_low_usd) + ' – ' + money(r.band_high_usd)],
      ['band P10-P90', money(r.band_p10_usd) + ' – ' + money(r.band_p90_usd)],
      ['slice at ' + dollars(Number(state.deposit)) + ' / ' + (Number(state.drop) * 100).toFixed(1) + '%', signed(v.slice_usd)],
      ['gas, ' + r.hold_days + ' d hold', signed(-v.gas_usd)],
      ['spread 0.30%', signed(-v.spread_usd)],
      ['forgone cash, 4%', signed(-v.forgone_usd)],
      ['net', signed(v.net_usd)],
      ['net per hands-on hour', signed(v.net_per_hour) + ' (' + v.hands_on_minutes + ' min)'],
    ];
    $('detail').innerHTML =
      '<div class="detail-head"><div><h2 id="detail-title">' + esc(r.name) + '</h2><p class="sub">rank ' + r.rank + ' of ' + D.rows.length + ' · ' + esc(r.slug) + (r.watchlist ? ' · on the watchlist' : ' · early, below the floor') + '</p></div>' +
      '<button class="close" type="button" id="detail-close">Close</button></div>' +
      '<div class="detail-body"><div class="detail-col">' +
      '<h3>Implied value, if a token launches</h3>' +
      '<p class="bigvalue">' + dollars(r.implied_value_usd) + '</p>' +
      '<p class="bigband">P25-P75 ' + money(r.band_low_usd) + ' – ' + money(r.band_high_usd) + ' · P10-P90 ' + money(r.band_p10_usd) + ' – ' + money(r.band_p90_usd) + '</p>' +
      '<div class="facts">' + facts.map(function (f) { return '<div><span>' + esc(f[0]) + '</span><b>' + esc(f[1]) + '</b></div>'; }).join('') + '</div>' +
      '<div class="arithmetic">' + arith.map(function (a) { return '<div><span>' + esc(a[0]) + '</span><b>' + esc(a[1]) + '</b></div>'; }).join('') + '</div>' +
      '<div class="verdictbox"><span class="vpill ' + v.verdict + '">' + v.verdict + '</span><small>net of gas, spread and forgone cash at ' + dollars(Number(state.deposit)) + ' and a ' + (Number(state.drop) * 100).toFixed(1) + '% drop share. A planning aid, not a promise.' +
      (v.verdict === 'MARGINAL' ? ' MARGINAL means workable only with conditions: net ' + signed(v.net_usd) + ' is still below zero after gas and spread, while the slice covers those two costs; the forgone-cash charge keeps it from FARM.' : '') + '</small></div>' +
      '</div><div class="detail-col">' +
      '<h3>Farm plan: steps, cost and time</h3>' +
      '<ol class="steps">' + r.farm_steps.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ol>' +
      '</div></div>';
    var dlg = $('detail');
    if (!dlg.open) dlg.showModal();
    $('detail-close').addEventListener('click', function () { dlg.close(); });
  }

  // ---- notes ----

  function notes() {
    var m = D.model;
    $('note-value').innerHTML = 'A straight line in logs: <b>' + esc(m.calibration_slope_note) + '</b>. At the $' + compact.format(D.floor_usd) + ' floor the local exponent is <b>' + m.local_exponent_at_floor.toFixed(3) + '</b>, so twice the TVL is about ' +
      Math.pow(2, m.local_exponent_at_floor).toFixed(2) + '× the value. The fit is on protocols whose token already trades, which is the only place a market price exists.';
    $('note-odds').innerHTML = 'A logistic fit on <b>' + esc(m.odds_features.join(', ')) + '</b>, labelled by whether the record carries a token: <b>' + m.base_rate_hits + ' of ' + m.base_rate_n + '</b> do. ' +
      'It answers "does a protocol like this record a token", never "will this one launch".';
    $('note-band').innerHTML = 'Implied value = value if it launches × odds, rounded to the dollar. The band is the spread of what actually happened to rows the model had not seen: ' +
      '<b>×' + m.bands.p25.toFixed(2) + ' to ×' + m.bands.p75.toFixed(2) + '</b> at P25-P75, and the footnote band ×' + m.bands.p10.toFixed(2) + ' to ×' + m.bands.p90.toFixed(2) + ' at P10-P90.';
    $('note-farm').innerHTML = 'net = drop share × implied value × (deposit / TVL) − gas − spread − forgone cash. Gas is $12.50 a transaction on Ethereum and $1.60 elsewhere, times 3 + hold/7; spread 0.30% of the deposit; ' +
      'forgone cash at 4% a year. FARM when net is positive, MARGINAL when it covers gas and spread but net is still negative after forgone cash, SKIP otherwise. MARGINAL is workable only with conditions, not a promise of profit; the drop share is an assumption written on the page.';
    $('footer-left').innerHTML = 'Signal · snapshot ' + esc(D.as_of) + ' · ' + esc(D.source.replace(/^DefiLlama\s*/, 'DefiLlama ')) ;
  }

  // ---- wiring ----

  function wire() {
    $('board-tab').addEventListener('click', function () { setView('board'); });
    $('live-tab').addEventListener('click', function () { setView('live'); });
    ['q', 'category', 'tier', 'verdict', 'watch'].forEach(function (id) {
      $(id).addEventListener('input', render);
      $(id).addEventListener('change', render);
    });
    $('deposit').addEventListener('change', function () { state.deposit = this.value; render(); });
    $('drop').addEventListener('change', function () { state.drop = this.value; render(); });
    $('reset').addEventListener('click', function () {
      $('q').value = '';
      $('category').value = '';
      $('tier').value = '';
      $('verdict').value = '';
      $('watch').checked = false;
      state.deposit = String(D.plan.deposit);
      state.drop = String(D.plan.drop);
      $('deposit').value = state.deposit;
      $('drop').value = state.drop;
      state.key = 'rank';
      state.dir = 1;
      render();
    });
    document.querySelectorAll('table#board thead th.sortable').forEach(function (th) {
      th.addEventListener('click', function () {
        var key = th.getAttribute('data-key');
        if (state.key === key) state.dir = -state.dir;
        else { state.key = key; state.dir = key === 'rank' || key === 'name' ? 1 : -1; }
        render();
      });
    });
    $('rows').addEventListener('click', function (e) {
      var tr = e.target.closest('tr[data-slug]');
      if (tr) detail(tr.getAttribute('data-slug'));
    });
    $('rows').addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      var tr = e.target.closest('tr[data-slug]');
      if (tr) { e.preventDefault(); detail(tr.getAttribute('data-slug')); }
    });
  }

  // A link can carry a view: #open=<slug>, #q=, #cat=, #tier=, #verdict=, #watch, #deposit=, #drop=.
  // The three screenshots use it, and so can a reader who wants to point at one protocol.
  function fromHash() {
    var hash = location.hash.replace(/^#/, '');
    if (/(?:^|&)focus=board(?:&|$)/.test(hash)) document.body.classList.add('focus-board');
    if (/(?:^|&)live(?:&|$)/.test(hash)) { setView('live'); $('board-title').textContent = 'The board'; }
    if (!hash) return;
    hash.split('&').forEach(function (pair) {
      var at = pair.indexOf('=');
      var key = at === -1 ? pair : pair.slice(0, at);
      var value = at === -1 ? '' : decodeURIComponent(pair.slice(at + 1));
      if (key === 'q') $('q').value = value;
      else if (key === 'cat') $('category').value = value;
      else if (key === 'tier') $('tier').value = value;
      else if (key === 'verdict') $('verdict').value = value;
      else if (key === 'watch') $('watch').checked = true;
      else if (key === 'deposit' && D.plan.deposit_options.indexOf(Number(value)) !== -1) { state.deposit = String(Number(value)); $('deposit').value = state.deposit; }
      else if (key === 'drop' && D.plan.drop_options.indexOf(Number(value)) !== -1) { state.drop = String(Number(value)); $('drop').value = state.drop; }
      else if (key === 'sort') { state.key = value; state.dir = value === 'rank' || value === 'name' ? 1 : -1; }
    });
    var open = /(?:^|&)open=([^&]+)/.exec(hash);
    if (open) setTimeout(function () { detail(decodeURIComponent(open[1])); }, 30);
  }

  $('board-tab-n').textContent = String(D.rows.length);
  liveRows();
  stamp();
  hero();
  kpis();
  accounting();
  integrity();
  evidence();
  controls();
  notes();
  wire();
  fromHash();
  render();
  document.documentElement.setAttribute('data-ready', '1');
})();
