// willab-ai learning core. Runs in the browser and in Node (for the tests).
// Every number the screens show comes from these functions; nothing is written in.
(function (root) {
  'use strict';

  const LR_STEP = 8;     // how far each nudge moves the weights
  const LR_EPOCHS = 2;   // passes over the data per round shown on screen
  const ROUNDS = 10;     // rounds shown on the Train screen

  function tok(text) { return (String(text).toLowerCase().match(/[a-z']+/g) || []); }
  function sig(z) { return 1 / (1 + Math.exp(-z)); }
  function sureOf(z) { const p = sig(z); return Math.floor(100 * Math.max(p, 1 - p) + 0.5); }

  // A seeded shuffle, so "hide a different 12" is repeatable.
  function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

  function testSize(n) { return Math.max(1, Math.round(n * 0.2)); }

  // data: array of [text, 0|1]. Returns indexes into data.
  function split(data, seed) {
    const r = rng(seed);
    const idx = data.map((_, i) => i);
    for (let i = idx.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const t = idx[i]; idx[i] = idx[j]; idx[j] = t; }
    const k = testSize(data.length);
    return { train: idx.slice(0, idx.length - k), test: idx.slice(idx.length - k) };
  }

  // ---- shared text features (TF-IDF, unit length)
  function idfOf(data, ids, hide) {
    const df = {};
    for (const i of ids) { for (const w of new Set(tok(data[i][0]))) if (w !== hide) df[w] = (df[w] || 0) + 1; }
    const idf = {};
    for (const w in df) idf[w] = Math.log((1 + ids.length) / (1 + df[w])) + 1;
    return idf;
  }
  function vec(text, idf, hide) {
    const c = {};
    for (const w of tok(text)) if (w !== hide && Object.prototype.hasOwnProperty.call(idf, w)) c[w] = (c[w] || 0) + 1;
    const x = {}; let n = 0;
    for (const w in c) { x[w] = c[w] * idf[w]; n += x[w] * x[w]; }
    n = Math.sqrt(n) || 1;
    for (const w in x) x[w] /= n;
    return x;
  }
  function linScore(weights, bias, x) { let z = bias; for (const w in x) z += (weights[w] || 0) * x[w]; return z; }

  // ---- Weigh the words: logistic regression, trained round by round
  function fitLR(data, ids, hide) {
    const idf = idfOf(data, ids, hide);
    const X = ids.map((i) => vec(data[i][0], idf, hide));
    const Y = ids.map((i) => data[i][1]);
    const weights = {}; let bias = 0; const curve = [];
    for (let r = 0; r < ROUNDS; r++) {
      for (let e = 0; e < LR_EPOCHS; e++) {
        const gw = {}; let gb = 0;
        X.forEach((x, k) => { const g = sig(linScore(weights, bias, x)) - Y[k]; gb += g; for (const w in x) gw[w] = (gw[w] || 0) + g * x[w]; });
        for (const w in gw) weights[w] = (weights[w] || 0) - LR_STEP * gw[w] / X.length;
        bias -= LR_STEP * gb / X.length;
      }
      curve.push(Math.round(100 * X.reduce((a, x, k) => { const p = sig(linScore(weights, bias, x)); return a + (Y[k] ? p : 1 - p); }, 0) / Math.max(X.length, 1)));
    }
    return { kind: 'lr', idf, weights, bias, curve };
  }

  // ---- Count the words: Naive Bayes, one look
  function fitNB(data, ids, hide) {
    const cnt = [{}, {}], tot = [0, 0], docs = [0, 0], vocab = {};
    for (const i of ids) {
      const y = data[i][1]; docs[y]++;
      for (const w of tok(data[i][0])) { if (w === hide) continue; vocab[w] = 1; cnt[y][w] = (cnt[y][w] || 0) + 1; tot[y]++; }
    }
    const V = Object.keys(vocab).length, weights = {};
    for (const t in vocab) weights[t] = Math.log(((cnt[1][t] || 0) + 1) / (tot[1] + V)) - Math.log(((cnt[0][t] || 0) + 1) / (tot[0] + V));
    const bias = Math.log((docs[1] + 1) / (docs[0] + 1));
    const m = { kind: 'nb', weights, bias, curve: [] };
    m.curve = [Math.round(100 * ids.reduce((a, i) => { const p = sig(score(m, data[i][0])); return a + (data[i][1] ? p : 1 - p); }, 0) / Math.max(ids.length, 1))];
    return m;
  }

  // ---- My own rule: a baseline that learns nothing
  function fitRule(word) { return { kind: 'rule', word: String(word || '').toLowerCase().trim(), curve: [] }; }

  // ---- Nearest neighbours: keeps the examples, copies the 3 most alike
  function fitKNN(data, ids) { return { kind: 'knn', idf: idfOf(data, ids, null), examples: ids.map((i) => [data[i][0], data[i][1]]), curve: [] }; }

  // ---- Decision tree: yes/no questions about words
  function gini(a, b) { const n = a + b; if (!n) return 0; const p = a / n; return 1 - p * p - (1 - p) * (1 - p); }
  function grow(data, ids, depth, maxDepth, sets) {
    const yes = ids.filter((i) => data[i][1]).length, n = ids.length;
    const leaf = { leaf: true, yes: yes * 2 >= n && n > 0, n, pure: Math.round(100 * Math.max(yes, n - yes) / Math.max(n, 1)) };
    if (depth >= maxDepth || yes === 0 || yes === n) return leaf;
    const cand = {}; for (const i of ids) for (const w of sets[i]) cand[w] = 1;
    let best = null, bestG = gini(yes, n - yes);
    for (const w of Object.keys(cand).sort()) {
      const a = ids.filter((i) => sets[i].has(w));
      if (a.length === n) continue;
      const ay = a.filter((i) => data[i][1]).length, by = yes - ay, bn = n - a.length;
      const g = (a.length * gini(ay, a.length - ay) + bn * gini(by, bn - by)) / n;
      if (g < bestG - 1e-9) { bestG = g; best = w; }
    }
    if (!best) return leaf;
    return { word: best, has: grow(data, ids.filter((i) => sets[i].has(best)), depth + 1, maxDepth, sets), not: grow(data, ids.filter((i) => !sets[i].has(best)), depth + 1, maxDepth, sets) };
  }
  function fitTree(data, ids, maxDepth) {
    const sets = {}; for (const i of ids) sets[i] = new Set(tok(data[i][0]));
    return { kind: 'tree', depth: maxDepth, root: grow(data, ids, 0, maxDepth, sets), curve: [] };
  }
  function treeRules(node, path, out) {
    out = out || []; path = path || [];
    if (node.leaf) { out.push({ path: path.length ? path.join(', ') : 'any message', yes: node.yes, n: node.n }); return out; }
    treeRules(node.has, path.concat(['has "' + node.word + '"']), out);
    treeRules(node.not, path.concat(['no "' + node.word + '"']), out);
    return out;
  }

  function fit(algo, data, ids, opt) {
    opt = opt || {};
    if (algo === 'lr') return fitLR(data, ids, opt.hide || null);
    if (algo === 'nb') return fitNB(data, ids, opt.hide || null);
    if (algo === 'rule') return fitRule(opt.word);
    if (algo === 'knn') return fitKNN(data, ids);
    return fitTree(data, ids, opt.depth || 3);
  }

  // ---- prediction. Works on a trained model and on the same model saved as JSON.
  function score(m, text) {
    if (m.kind === 'lr') return linScore(m.weights, m.bias, vec(text, m.idf, null));
    let z = m.bias; for (const t of tok(text)) if (Object.prototype.hasOwnProperty.call(m.weights, t)) z += m.weights[t];
    return z;
  }
  function predict(m, text) {
    const ws = tok(text), set = new Set(ws);
    if (m.kind === 'lr' || m.kind === 'nb') {
      const z = score(m, text), contrib = {};
      for (const t of ws) if (Object.prototype.hasOwnProperty.call(m.kind === 'lr' ? m.idf : m.weights, t)) contrib[t] = m.weights[t] || 0;
      return { yes: z >= 0, sure: sureOf(z), contrib };
    }
    if (m.kind === 'rule') {
      const hit = !!m.word && set.has(m.word);
      return { yes: hit, sure: 100, contrib: {}, why: hit ? 'It has "' + m.word + '", so the rule says Yes.' : 'No "' + m.word + '", so the rule says No.' };
    }
    if (m.kind === 'knn') {
      if (!m._vecs) Object.defineProperty(m, '_vecs', { value: m.examples.map((e) => vec(e[0], m.idf, null)) });
      const x = vec(text, m.idf, null);
      const sims = m.examples.map((e, k) => { let s = 0; for (const w in x) s += x[w] * (m._vecs[k][w] || 0); return { k, s }; });
      sims.sort((a, b) => (b.s - a.s) || (a.k - b.k));
      const near = sims.slice(0, 3).map((r) => m.examples[r.k]);
      const y = near.filter((e) => e[1]).length, n = near.length;
      return { yes: y * 2 > n, sure: Math.floor(100 * Math.max(y, n - y) / Math.max(n, 1) + 0.5), contrib: {}, near,
        why: 'Its ' + n + ' closest messages: ' + near.map((e) => '"' + e[0] + '" (' + (e[1] ? 'Yes' : 'No') + ')').join(', ') + '.' };
    }
    let node = m.root; const steps = [];
    while (!node.leaf) { const h = set.has(node.word); steps.push((h ? 'has' : 'no') + ' "' + node.word + '"'); node = h ? node.has : node.not; }
    return { yes: node.yes, sure: node.pure, contrib: {}, why: 'It followed: ' + (steps.length ? steps.join(' → ') : 'no questions') + ' → ' + (node.yes ? 'Yes' : 'No') + '.' };
  }

  function testOn(m, data, ids) { return ids.map((i) => { const p = predict(m, data[i][0]); return { i, p, ok: p.yes === !!data[i][1] }; }); }

  function topWords(m, n) {
    n = n || 4;
    const e = Object.entries(m.weights || {}).filter(([, v]) => Math.abs(v) > 0.01);
    return {
      pos: e.filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, n),
      neg: e.filter(([, v]) => v < 0).sort((a, b) => a[1] - b[1] || (a[0] < b[0] ? -1 : 1)).slice(0, n)
    };
  }

  // The file a person downloads, and the one POST /predict answers from.
  function exportModel(m, question) {
    const base = { format: 'willab-ai/1', question: question || '', kind: m.kind };
    if (m.kind === 'lr') return Object.assign(base, { idf: m.idf, weights: m.weights, bias: m.bias });
    if (m.kind === 'nb') return Object.assign(base, { weights: m.weights, bias: m.bias });
    if (m.kind === 'rule') return Object.assign(base, { word: m.word });
    if (m.kind === 'knn') return Object.assign(base, { idf: m.idf, examples: m.examples });
    return Object.assign(base, { depth: m.depth, root: m.root });
  }

  const api = { tok, sig, split, testSize, fit, predict, testOn, topWords, treeRules, exportModel, ROUNDS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.WillabLab = api;
})(typeof window !== 'undefined' ? window : globalThis);
