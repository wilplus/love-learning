// willab-ai lesson 2: "Your model is worse than you think". The same model, tested two ways:
// on a shuffled 20, and on 20 messages from two people it never met. One action per screen.
(function () {
  'use strict';
  const L = window.WillabLab, D = window.WillabLeak;
  const KEY = 'willab-leak-1', SEED = 2, TEST = 20;
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const $ = (s) => document.querySelector(s);
  // A page next to this one, wherever the lesson is served (the stylesheet sits beside it).
  const sibling = (f) => { const l = document.querySelector('link[rel=stylesheet]'); return l ? l.href.replace(/[^/]*$/, f) : f; };

  const fresh = () => ({ i: 0, quiz: {}, shuffled: false, trainedA: false, apart: false, guess: null, trainedB: false });
  let S = fresh();
  try { const s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (s && typeof s.i === 'number') S = Object.assign(S, s); } catch (e) { /* fresh start */ }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* not kept */ } }

  // ---- the two tests. Every number on screen comes from here.
  const rows = D.rows, who = D.who, all = rows.map((r, i) => i), P = D.people;
  function shuffle(seed) {
    let s = seed >>> 0; const r = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
    const a = all.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; } return a;
  }
  function run(test) {
    const train = all.filter((i) => !test.includes(i)), m = L.fit('lr', rows, train), res = L.testOn(m, rows, test);
    return { test, train, m, res, right: res.filter((r) => r.ok).length };
  }
  let C = null;
  function calc() {
    if (C) return C;
    const a = shuffle(SEED).slice(0, TEST);
    const apart = all.filter((i) => D.newPeople.includes(who[i]));
    const A = run(a), B = run(apart);
    // Not a lucky draw: 30 shuffles against every pair of people kept apart.
    const many = []; for (let s = 1; s <= 30; s++) many.push(run(shuffle(s).slice(0, TEST)).right);
    const pairs = []; for (let x = 0; x < P.length; x++) for (let y = x + 1; y < P.length; y++) pairs.push(run(all.filter((i) => who[i] === x || who[i] === y)).right);
    const avg = (v) => Math.round(v.reduce((p, q) => p + q, 0) / v.length);
    C = { A, B, many: avg(many), pairs: avg(pairs), nPairs: pairs.length };
    return C;
  }
  const newNames = () => D.newPeople.map((k) => P[k].name).join(' and ');

  // ---- pieces (the same look as lesson 1)
  const CHAPTERS = ['Start', 'Shuffle', 'Apart', 'Why'];
  const btn = (label, act, v) => '<button class="pill on big" type="button" data-act="' + act + '"' + (v !== undefined ? ' data-v="' + v + '"' : '') + '>' + label + '</button>';
  const next = (label) => '<div class="go">' + btn(label || 'Next', 'next') + '</div>';
  const word = (w) => '<span class="newword">New word: <b>' + w + '</b></span>';
  function quiz(id, q, opts, right, ok, no, after) {
    const a = S.quiz[id] || { wrong: [], done: false };
    return '<p class="ask">' + q + '</p><div class="choices">' + opts.map((o, k) => {
      const cls = a.done && k === right ? ' right' : a.wrong.includes(k) ? ' wrong' : '';
      return '<button class="choice' + cls + '" type="button" data-act="quiz" data-q="' + id + '" data-k="' + k + '" data-r="' + right + '"' + (a.done || a.wrong.includes(k) ? ' disabled' : '') + '>' + o + '</button>';
    }).join('') + '</div>' +
      (a.done || a.wrong.length ? '<div class="fb ' + (a.done ? 'ok' : 'no') + '" role="status">' + (a.done ? ok : no + ' Try again.') + '</div>' : '') + (a.done ? next(after) : '');
  }
  const dots = (res) => '<div class="dots" aria-hidden="true">' + res.map((r) => '<i class="' + (r.ok ? 'ok' : 'bad') + '"></i>').join('') + '</div>';
  // 60 cards, one row per person; hidden ones orange.
  const grid = (hidden) => '<div class="people">' + P.map((p, k) => '<div><b>' + p.name + '</b><span class="cards">' +
    all.filter((i) => who[i] === k).map((i) => '<i class="' + (hidden && hidden.includes(i) ? 'hid' : '') + '"></i>').join('') + '</span></div>').join('') + '</div>';
  function tokens(text, contrib) {
    return text.split(/\s+/).filter(Boolean).map((t) => {
      const w = t.toLowerCase().replace(/[^a-z']/g, ''), v = contrib[w];
      return '<span class="tk ' + (v === undefined ? 'unseen' : v > 0.2 ? 'yes' : v < -0.2 ? 'no' : 'meh') + '">' + esc(t) + '</span>';
    }).join(' ');
  }
  const legend = '<p class="legend"><span class="tk yes">word</span> pushes to Yes <span class="tk no">word</span> pushes to No <span class="tk unseen">word</span> never seen</p>';
  const vs = (label, r, mine) => '<div class="vs' + (mine ? ' mine' : '') + '"><span>' + label + '</span><b>' + r + ' of ' + TEST + '</b></div>';

  // ---- the screens: [chapter, html]
  const SCREENS = [], add = (ch, f) => SCREENS.push([ch, f]);

  add(0, () => '<h1>Your model is worse than you think</h1><p class="lead">A model can score well on its test and still fail on the people it was built for. In this lesson you\'ll catch one doing it, and learn the check that stops it.</p>' + next('Start'));

  add(0, () => '<h1>Meet the customers</h1><p class="lead">A shop wants a model that answers one question: <b>' + esc(D.question) + '</b> You have 60 messages from 6 customers. Each writes in their own way, and most are usually happy or usually unhappy, like real people.</p>' +
    '<div class="who">' + P.map((p) => { const y = p.rows.filter((r) => r[1]).length; return '<div class="cmp-row"><p><b>' + p.name + '</b> <span class="muted">' + y + ' happy, ' + (p.rows.length - y) + ' unhappy</span></p><span>"' + esc(p.rows[0][0]) + '"</span></div>'; }).join('') + '</div>' + next());

  add(1, () => { const O = calc();
    return word('Random split') + '<h1>Way 1: shuffle, then hide 20</h1><p class="lead">The usual way: shuffle all 60 messages and hide 20 as the test. It learns from the other 40. This is a <b>random split</b>.</p>' + grid(S.shuffled ? O.A.test : null) +
      (S.shuffled ? '<p class="note" role="status">20 hidden (orange). They come from all 6 customers.</p>' + next() : '<div class="go">' + btn('Shuffle and hide 20', 'shuffle') + '</div>'); });

  add(1, () => { const O = calc();
    return S.trainedA ? '<h1>Right on ' + O.A.right + ' of ' + TEST + '</h1>' + dots(O.A.res) + '<p class="note">Black: right. Orange: wrong.</p><p class="lead">It never saw these 20 messages. Looks like a model you could use.</p>' + next('Can I trust it?')
      : '<h1>Train it and test it</h1><p class="lead">Same steps as lesson 1: it learns word weights from the 40, then answers the 20 hidden ones.</p><div class="go">' + btn('Train and test', 'trainA') + '</div>'; });

  add(1, () => { const O = calc(), byWho = P.map((p, k) => [p.name, O.A.test.filter((i) => who[i] === k).length, O.A.train.filter((i) => who[i] === k).length]);
    return '<h1>Who wrote the test?</h1><p class="lead">The shop will use this on messages from <b>new</b> customers. Look at who the hidden 20 came from:</p>' +
      '<div class="who">' + byWho.map(([n, t, l]) => '<div class="vs"><span>' + n + '</span><span>' + t + ' in the test, ' + l + ' it learned from</span></div>').join('') + '</div>' +
      quiz('trust', 'Does ' + O.A.right + ' of ' + TEST + ' tell you how it will do with new customers?', ['Yes, it never saw those 20 messages', 'Not really, it already knew every person in the test'], 1,
        'Right. It never saw those messages, but it knew every writer. New customers write in ways it has never seen.', 'It never saw the messages, true. But look at the list: did it know the people?', 'Test it fairly'); });

  add(2, () => { const O = calc();
    return word('Group split') + '<h1>Way 2: keep people apart</h1><p class="lead">Now hide every message from ' + newNames() + ': 20 messages from 2 people it never meets. It learns from the other 4 people. That\'s a <b>group split</b>: everything from one person stays on one side.</p>' + grid(S.apart ? O.B.test : null) +
      (S.apart ? '<p class="note" role="status">' + newNames() + ' hidden (orange). It learns from the other 40.</p>' + next() : '<div class="go">' + btn('Hide ' + newNames(), 'apart') + '</div>'); });

  add(2, () => '<h1>Guess first</h1><p class="lead">Same model, same 60 messages, same 40 to learn from and 20 to test. Only who is in the test changed. How many of 20 now?</p>' +
    '<div class="choices row4">' + [8, 12, 16, 20].map((o) => '<button class="choice' + (S.guess === o ? ' picked' : '') + '" type="button" data-act="guess" data-v="' + o + '">' + o + '</button>').join('') + '</div>' + (S.guess !== null ? next() : ''));

  add(2, () => { const O = calc();
    return S.trainedB ? '<h1>Right on ' + O.B.right + ' of ' + TEST + '</h1>' + dots(O.B.res) + vs('Shuffled test', O.A.right, false) + vs('New people in the test', O.B.right, true) +
      '<p class="lead">You guessed ' + S.guess + '. Same data, same model. Only the test changed, and ' + O.B.right + ' is the number that tells you what happens with new customers.</p>' + next('Why?')
      : '<h1>Train it and test it</h1><p class="lead">It learns from Maya, Tom, Priya and Dan, then answers ' + newNames() + '\'s 20 messages.</p><div class="go">' + btn('Train and test', 'trainB') + '</div>'; });

  // Who uses a word, among the people it learned from.
  function owners(w, train) { const k = new Set(train.filter((i) => L.tok(rows[i][0]).includes(w)).map((i) => who[i])); return [...k].map((x) => P[x].name); }
  add(3, () => { const O = calc(), t = L.topWords(O.A.m, 5);
    const list = (ws) => ws.map(([w]) => { const o = owners(w, O.A.train); return '<span class="nw"><span class="tk">' + esc(w) + '</span> <span class="muted">' + (o.length === 1 ? 'only ' + o[0] : o.length + ' people') + '</span></span>'; }).join(' ');
    return '<h1>What did it really learn?</h1><p class="lead">The words that pushed hardest in the first model, and who writes them:</p>' +
      '<div class="cmp-row"><p>Toward happy</p><span>' + list(t.pos) + '</span></div><div class="cmp-row"><p>Toward unhappy</p><span>' + list(t.neg) + '</span></div>' +
      quiz('learn', 'Will a new customer write these words?', ['Yes, they\'re ordinary words', 'Mostly not, they\'re one person\'s habits'], 1,
        'Right. It learned each person\'s own words, and since most people are usually happy or usually unhappy, that was enough to pass the shuffled test. It\'s no help with someone new.', 'Look at who writes each one.', 'Show me a new customer'); });

  add(3, () => { const O = calc(), miss = O.B.res.find((r) => !r.ok) || O.B.res[0], p = miss.p, txt = rows[miss.i][0];
    return word('Data leakage') + '<h1>A new customer, through its eyes</h1><div class="msg">' + tokens(txt, p.contrib) + '</div>' + legend +
      '<p class="answer" role="status"><b>' + (p.yes ? 'Happy' : 'Unhappy') + '</b> <span>The right answer: ' + (rows[miss.i][1] ? 'happy' : 'unhappy') + '</span></p>' +
      '<p class="lead">Many of these words it has never seen. In the shuffled test, the writers\' habits leaked from training into the test and made the score look better than it is. That\'s <b>data leakage</b>.</p>' + next(); });

  add(3, () => { const O = calc();
    return '<h1>Not a lucky draw</h1><p class="lead">Maybe ' + newNames() + ' are just hard? We tried it many ways:</p>' +
      vs('30 different shuffles, on average', O.many, false) + vs('Every pair of people kept apart (' + O.nPairs + '), on average', O.pairs, true) +
      '<p class="lead">We wrote these messages to make the gap easy to see. In real data it\'s often smaller, but it\'s there, and it always flatters the shuffled test.</p>' + next(); });

  add(3, () => quiz('voice', 'You\'re building a model that hears a shaky voice. 30 people recorded 20 clips each. How do you pick the test?',
    ['Shuffle all 600 clips and hide 120', 'Hide every clip from 6 of the people', 'Hide the 120 longest clips'], 1,
    'Right. Keep apart whatever the model will meet new: speakers, patients, machines, customers. Everything from one of them goes on one side.', 'Then the same voices are in training and in the test. It can learn the voice instead of the shake.', 'Finish'));

  add(3, () => '<h1>You caught it</h1><p class="lead">The words for what you just did:</p><div class="terms">' +
    [['Random split', 'shuffle, then hide some'], ['Group split', 'everything from one person stays on one side'], ['Data leakage', 'the test shares something real use won\'t'], ['Test', 'only fair if it looks like real use']]
      .map(([w, d]) => '<div><b>' + w + '</b><span>' + d + '</span></div>').join('') + '</div>' +
    '<p class="lead">Before you trust a score, ask: <b>who or what will the model meet that it has never seen?</b> Keep that out of training.</p>' +
    '<div class="go"><a class="pill big" href="' + sibling('index.html') + '">Back to lesson 1</a></div>');

  // ---- render and navigation: each screen is #step-N, so Back goes one step back.
  function render() {
    S.i = Math.max(0, Math.min(S.i, SCREENS.length - 1));
    const [ch, f] = SCREENS[S.i];
    $('#app').innerHTML = '<div class="lesson"><header><button class="back" type="button" data-act="back"' + (S.i === 0 ? ' hidden' : '') + '>← Back</button>' +
      '<nav class="seg" aria-label="Chapters">' + CHAPTERS.map((c, k) => '<span class="' + (k === ch ? 'now' : k < ch ? 'done' : '') + '"><i></i>' + c + '</span>').join('') + '</nav>' +
      '<div class="prog" role="progressbar" aria-label="Progress" aria-valuemin="1" aria-valuemax="' + SCREENS.length + '" aria-valuenow="' + (S.i + 1) + '"><i style="width:' + Math.round(100 * (S.i + 1) / SCREENS.length) + '%"></i></div></header>' +
      '<main>' + f() + '</main></div><footer><span>WillpowerLab 2026</span><span class="footlinks"><a href="https://willpowerlab.com/privacy" target="_blank" rel="noopener">Privacy</a><a href="https://willpowerlab.com/terms" target="_blank" rel="noopener">Terms</a></span></footer>';
    save();
  }
  let pushed = 0;
  const stepOf = () => { const m = /^#step-(\d+)$/.exec(location.hash); return m ? Number(m[1]) : null; };
  function focusTop() { window.scrollTo(0, 0); const t = $('h1') || $('.ask'); if (t) { t.tabIndex = -1; t.focus({ preventScroll: true }); } }
  function show(i, how) {
    S.i = i; render();
    const h = '#step-' + S.i;
    if (location.hash !== h) {
      if (how === 'push') { pushed++; location.hash = h; }
      else { try { history.replaceState(null, '', h); } catch (e) { /* frame without history */ } }
    }
    focusTop();
  }
  function back() { if (pushed > 0) { pushed--; history.back(); } else show(S.i - 1, 'replace'); }
  window.addEventListener('hashchange', () => { const s = stepOf(); if (s !== null && s !== S.i) { S.i = s; render(); focusTop(); } });

  document.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-act]'); if (!b || b.disabled) return;
    const a = b.dataset.act, v = b.dataset.v;
    if (a === 'next') show(S.i + 1, 'push');
    else if (a === 'back') back();
    else if (a === 'quiz') {
      const q = S.quiz[b.dataset.q] || { wrong: [], done: false }, k = Number(b.dataset.k);
      if (k === Number(b.dataset.r)) q.done = true; else if (!q.wrong.includes(k)) q.wrong.push(k);
      S.quiz[b.dataset.q] = q; render();
    }
    else if (a === 'shuffle') { S.shuffled = true; render(); }
    else if (a === 'trainA') { S.trainedA = true; render(); }
    else if (a === 'apart') { S.apart = true; render(); }
    else if (a === 'guess') { S.guess = Number(v); render(); }
    else if (a === 'trainB') { S.trainedB = true; render(); }
  });

  const start = stepOf();
  if (start !== null) S.i = start;
  show(S.i, 'replace');
})();
