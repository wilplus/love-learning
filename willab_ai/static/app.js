// willab-ai: a lesson. One idea and one thing to do per screen.
(function () {
  'use strict';
  const L = window.WillabLab;
  const ROWS = window.WillabSampleRows;
  const KEY = 'willab-lesson';
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const $ = (s) => document.querySelector(s);

  // The 8 messages the learner labels: 4 Yes and 4 No from the ones the sample leaves open.
  const OPEN = ROWS.map((r, i) => i).filter((i) => (i >= 20 && i < 28) || i >= 40);
  const PICK = (() => { const y = OPEN.filter((i) => ROWS[i][1] === 1).slice(0, 4), n = OPEN.filter((i) => ROWS[i][1] === 0).slice(0, 4); return [y[0], n[0], y[1], n[1], n[2], y[2], n[3], y[3]]; })();

  let S = { i: 0, labels: {}, quiz: {}, guess: null, hidden: false, rounds: 0, word: null, text: 'I want my money back' };
  try { const s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (s && typeof s.i === 'number') S = Object.assign(S, s); } catch (e) { /* fresh start */ }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* not kept */ } }

  // ---- the model, trained from the learner's own labels plus the sample's for the rest
  const data = () => ROWS.map(([t, y], i) => [t, Object.prototype.hasOwnProperty.call(S.labels, i) ? S.labels[i] : y]);
  let M = null;
  function model() {
    const key = JSON.stringify(S.labels);
    if (M && M.key === key) return M;
    const d = data(), sp = L.split(d, 1), m = L.fit('lr', d, sp.train), res = L.testOn(m, d, sp.test);
    const full = L.fit('lr', d, d.map((_, i) => i));
    M = { key, d, sp, m, res, right: res.filter((r) => r.ok).length, n: sp.test.length, full };
    return M;
  }
  async function sendToServer() {
    const meta = document.querySelector('meta[name="willab-token"]');
    if (!meta || !location.protocol.startsWith('http')) return;
    const h = { 'Content-Type': 'application/json', 'X-Willab-Token': meta.content }, O = model();
    try {
      await fetch('/api/state', { method: 'PUT', headers: h, body: JSON.stringify({ project: { name: 'Refund request?', question: 'Is this message asking for money back?' }, examples: O.d.map(([text, label]) => ({ text, label })) }) });
      await fetch('/api/models', { method: 'POST', headers: h, body: JSON.stringify({ model: L.exportModel(O.full, 'Is this message asking for money back?'), test_right: O.right, test_total: O.n }) });
    } catch (e) { /* the lesson works without the server */ }
  }

  // ---- pieces
  const CHAPTERS = ['Learn', 'Teach', 'Test', 'Use'];
  const btn = (label, act, extra) => '<button class="pill on big" type="button" data-act="' + act + '"' + (extra || '') + '>' + label + '</button>';
  const next = (label) => '<div class="go">' + btn(label || 'Next', 'next') + '</div>';
  const word = (w) => '<span class="newword">New word: <b>' + w + '</b></span>';
  function quiz(id, q, opts, right, ok, no, after) {
    const a = S.quiz[id];
    return '<p class="ask">' + q + '</p><div class="choices">' + opts.map((o, k) =>
      '<button class="choice' + (a === undefined ? '' : k === right ? ' right' : a === k ? ' wrong' : '') + '" type="button" data-act="quiz" data-q="' + id + '" data-k="' + k + '"' + (a !== undefined ? ' disabled' : '') + '>' + o + '</button>').join('') + '</div>' +
      (a === undefined ? '' : '<div class="fb ' + (a === right ? 'ok' : 'no') + '" role="status">' + (a === right ? ok : no) + '</div>' + next(after));
  }
  function dots(res) { return '<div class="dots" aria-hidden="true">' + res.map((r) => '<i class="' + (r.ok ? 'ok' : 'bad') + '"></i>').join('') + '</div>'; }
  function tokens(text, contrib, pick) {
    return text.split(/\s+/).filter(Boolean).map((t) => {
      const w = t.toLowerCase().replace(/[^a-z']/g, ''), v = contrib[w];
      const cls = v === undefined ? 'unseen' : v > 0.2 ? 'yes' : v < -0.2 ? 'no' : 'meh';
      return pick ? '<button type="button" class="tk ' + cls + '" data-act="word" data-v="' + esc(w) + '">' + esc(t) + '</button>' : '<span class="tk ' + cls + '">' + esc(t) + '</span>';
    }).join(' ');
  }

  // ---- the screens: [chapter, html]
  const SCREENS = [];
  const add = (ch, f) => SCREENS.push([ch, f]);

  add(0, () => '<h1>Teach a computer to spot something</h1><p class="lead">Computers can learn from examples, just like you do. In the next 10 minutes you\'ll teach one to spot messages from people who want their money back.</p>' + next('Let\'s start'));

  add(0, () => word('Model') + '<h1>A model learns from examples</h1><p class="lead">Nobody writes its rules. You show it examples, and it finds the pattern by itself.</p>' +
    quiz('model', 'Which one is a model?', ['A calculator: it always adds the same way', 'A spam filter that learned from thousands of emails'], 1,
      'Right! The spam filter learned from examples. The calculator just follows rules someone wrote.', 'Not quite. A calculator follows rules someone wrote. The spam filter learned from examples: that makes it a model.'));

  add(0, () => word('Classifier') + '<h1>It answers one question</h1><p class="lead">Ours: <b>Is this message asking for money back?</b> It can only say Yes or No. A model that sorts things into groups is called a classifier.</p>' +
    quiz('question', 'Which question could a small model learn?', ['Is this message angry? Yes or No', 'What should I reply to this message?'], 0,
      'Yes! Two answers, two groups to sort into.', 'Too open: there are endless possible replies, so there are no groups to sort into.'));

  add(1, () => word('Label') + '<h1>You are the teacher</h1><p class="lead">You\'ll read 8 messages and answer Yes or No for each. Your answer is called a <b>label</b>. The model will copy you, so answer carefully.</p>' + next('Show me the first one'));

  PICK.forEach((idx, k) => add(1, () => {
    const done = Object.prototype.hasOwnProperty.call(S.labels, idx);
    return '<p class="count">Message ' + (k + 1) + ' of 8</p><div class="msg">' + esc(ROWS[idx][0]) + '</div><p class="ask">Is this person asking for money back?</p>' +
      '<div class="yn"><button type="button" class="big-yes' + (done && S.labels[idx] === 1 ? ' picked' : '') + '" data-act="label" data-v="1">Yes</button><button type="button" class="big-no' + (done && S.labels[idx] === 0 ? ' picked' : '') + '" data-act="label" data-v="0">No</button></div><p class="hint">Keys: Y or N</p>';
  }));

  add(1, () => {
    const d = data(), yes = d.filter((r) => r[1]).length;
    return word('Data set') + '<h1>Great teaching!</h1><p class="lead">Labelling takes time, so we already labelled the other ' + (ROWS.length - 8) + ' for you. All ' + ROWS.length + ' examples together are your <b>data set</b>.</p>' +
      '<div class="bar"><div class="by" style="flex:' + yes + '">' + yes + ' Yes</div><div class="bn" style="flex:' + (d.length - yes) + '">' + (d.length - yes) + ' No</div></div>' +
      quiz('both', 'Why does it need No examples too?', ['To see what a Yes is not', 'It doesn\'t, Yes examples are enough'], 0,
        'Exactly. With only Yes examples, saying Yes to everything would always look right.', 'If it only saw Yes, saying Yes to everything would always look right. It needs No examples to learn the difference.');
  });

  add(2, () => {
    const O = model();
    return word('Test') + '<h1>First, hide some messages</h1><p class="lead">We hide ' + O.n + ' messages before it learns. It never sees them. Afterwards they\'re its <b>test</b>, like exam questions you didn\'t practise.</p>' +
      '<div class="cards">' + O.d.map((_, i) => '<i class="' + (S.hidden && O.sp.test.includes(i) ? 'hid' : '') + '"></i>').join('') + '</div>' +
      (S.hidden ? '<p class="note" role="status">' + O.n + ' hidden (orange). It learns from the other ' + O.sp.train.length + '.</p>' + next() : '<div class="go">' + btn('Hide ' + O.n + ' messages', 'hide') + '</div>');
  });

  add(2, () => {
    const n = model().n, opts = [Math.round(n / 2), Math.round(2 * n / 3), Math.round(5 * n / 6), n];
    return '<h1>Guess first</h1><p class="lead">How many of the ' + n + ' hidden messages will it get right? Guessing first makes the answer stick. There\'s no wrong guess.</p>' +
      '<div class="choices row4">' + opts.map((o) => '<button class="choice' + (S.guess === o ? ' picked' : '') + '" type="button" data-act="guess" data-v="' + o + '">' + o + '</button>').join('') + '</div>' + (S.guess !== null ? next() : '');
  });

  add(2, () => {
    const c = model().m.curve, R = c.length, r = Math.min(S.rounds, R);
    return word('Training') + '<h1>Now it learns</h1><p class="lead">It reads the ' + model().sp.train.length + ' messages again and again. Each round it changes how much each word counts, to match your labels. That\'s <b>training</b>.</p>' +
      '<div class="grow" aria-hidden="true">' + c.map((v, i) => '<div><span>' + (i < r ? v + '%' : '') + '</span><i style="height:' + (i < r ? Math.max(6, (v - 50) * 3) : 0) + 'px"' + (i === r - 1 ? ' class="now"' : '') + '></i></div>').join('') + '</div>' +
      (r === 0 ? '<div class="go">' + btn('Train it', 'train') + '</div>' : r < R ? '<p class="note" role="status">Round ' + r + ' of ' + R + ': ' + c[r - 1] + '% sure on average</p>' : '<p class="note" role="status">Done! It went from ' + c[0] + '% to ' + c[R - 1] + '% sure about the messages it learned from.</p>' + next('Show the test'));
  });

  add(2, () => {
    const O = model(), d = O.right - (S.guess || 0);
    return '<h1>Right on ' + O.right + ' of ' + O.n + '</h1>' + dots(O.res) + '<p class="note">Black: right. Orange: wrong.</p>' +
      '<p class="lead">You guessed ' + S.guess + '. ' + (d === 0 ? 'Spot on!' : d > 0 ? 'It did better than you thought.' : 'It did worse than you thought.') + ' These were messages it had never seen, so this is a fair score.</p>' + next(O.right < O.n ? 'Why did it get some wrong?' : 'Next');
  });

  add(2, () => {
    const O = model(), bad = O.res.find((r) => !r.ok);
    if (!bad) return '<h1>No mistakes this time</h1><p class="lead">Lucky? With only ' + O.n + ' test messages, a few easy ones can make it look perfect. Real models get tested on thousands.</p>' + next();
    const text = O.d[bad.i][0], said = bad.p.yes ? 'Yes' : 'No';
    const push = Object.entries(bad.p.contrib).filter(([, v]) => (bad.p.yes ? v > 0 : v < 0)).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]));
    const top = push.length ? push[0][0] : null;
    return '<h1>A mistake</h1><div class="msg">' + tokens(text, bad.p.contrib, !S.word) + '</div><p class="lead">It said <b>' + said + '</b>. You\'d say <b>' + (said === 'Yes' ? 'No' : 'Yes') + '</b>. ' +
      (S.word ? '' : 'Tap the word you think fooled it.') + '</p>' +
      (S.word ? '<div class="fb no" role="status">' + (top ? 'The word that pushed it hardest to ' + said + ' was <b>"' + esc(top) + '"</b>. ' : '') + 'It doesn\'t understand sentences. It only knows which words showed up more in Yes or in No messages.</div>' + legend() + next() : '');
  });

  add(2, () => {
    const tw = L.topWords(model().full), max = Math.max(...tw.pos.concat(tw.neg).map((x) => Math.abs(x[1])), 0.01);
    const bars = (list, cls) => list.map(([w, v]) => '<div class="wbar"><span>' + esc(w) + '</span><i class="' + cls + '" style="width:' + Math.round(100 * Math.abs(v) / max) + '%"></i></div>').join('');
    return '<h1>Look inside its head</h1><p class="lead">This is everything it learned: a list of words, and how hard each one pushes.</p>' +
      '<div class="two"><div><p class="lbl yes">Push to Yes</p>' + bars(tw.pos, 'y') + '</div><div><p class="lbl">Push to No</p>' + bars(tw.neg, 'n') + '</div></div>' +
      odd(tw) + next();
  });

  add(3, () => word('Prediction') + '<h1>Try it yourself</h1><p class="lead">Type any message. Its answer is called a <b>prediction</b>.</p>' +
    '<label class="visually-hidden" for="try">Your message</label><input id="try" class="field" value="' + esc(S.text) + '" autocomplete="off"><div id="out">' + tryOut() + '</div>' + next('I tried it'));

  add(3, () => '<h1>Sure is not the same as right</h1><p class="lead">If you type just the word <b>refund</b>, it says Yes, very sure. But someone writing only "refund" might be asking a question, or saying they don\'t want one.</p>' +
    quiz('sure', 'It says "Yes, 95% sure". What does that mean?', ['It\'s almost certainly right', 'The words it knows pushed strongly to Yes'], 1,
      'Right. Sure only means the words added up strongly. It can still be wrong, so always check its mistakes.', 'Careful: sure only means the words it knows added up strongly. It can be very sure and still wrong.', 'Finish'));

  add(3, () => '<h1>You built a model!</h1><p class="lead">And you learned the words that people who build AI use every day:</p><div class="terms">' +
    [['Model', 'learns from examples'], ['Classifier', 'sorts into groups'], ['Label', 'your answer for one example'], ['Data set', 'all your examples'], ['Training', 'finding the pattern'], ['Test', 'hidden messages it never saw'], ['Prediction', 'its answer for something new']]
      .map(([w, d]) => '<div><b>' + w + '</b><span>' + d + '</span></div>').join('') + '</div><div class="go">' + btn('Start again', 'restart') + '</div>');

  const SMALL = ['the', 'do', 'is', 'how', 'can', 'i', 'my', 'a', 'to', 'on', 'it', 'you', 'me', 'of', 'there', 'when', 'what', 'where', 'this'];
  function odd(tw) {
    const w = tw.pos.concat(tw.neg).map((x) => x[0]).filter((x) => SMALL.includes(x)).slice(0, 2);
    if (!w.length) return '<p class="lead">Every word here has something to do with money back. That\'s a good sign: it found real clues, not accidents.</p>';
    return '<p class="lead">Do all these words make sense? <b>"' + w.map(esc).join('"</b> and <b>"') + '"</b> say nothing about money back. It picked ' + (w.length > 1 ? 'them' : 'it') + ' up only because ' + (w.length > 1 ? 'they' : 'it') + ' happened to show up more on one side of your examples. That\'s a shortcut, not understanding, and it\'s why a model needs lots of good examples.</p>';
  }
  function legend() { return '<p class="legend"><span class="tk yes">word</span> pushes to Yes <span class="tk no">word</span> pushes to No <span class="tk unseen">word</span> never seen</p>'; }
  function tryOut() {
    const t = S.text.trim();
    if (!t) return '<p class="note">Type something above.</p>';
    const p = L.predict(model().full, t);
    return '<div class="msg small">' + tokens(t, p.contrib, false) + '</div>' + legend() + '<p class="answer" role="status"><b>' + (p.yes ? 'Yes' : 'No') + '</b> <span>' + p.sure + '% sure</span></p>';
  }

  // A training run cut off by a reload starts again.
  if (S.rounds > 0 && S.rounds < model().m.curve.length) S.rounds = 0;

  // ---- render and events
  function render() {
    S.i = Math.max(0, Math.min(S.i, SCREENS.length - 1));
    const [ch, f] = SCREENS[S.i];
    $('#app').innerHTML = '<div class="lesson"><header><button class="back" type="button" data-act="back"' + (S.i === 0 ? ' hidden' : '') + '>← Back</button>' +
      '<nav class="seg" aria-label="Chapters">' + CHAPTERS.map((c, k) => '<span class="' + (k === ch ? 'now' : k < ch ? 'done' : '') + '"><i></i>' + c + '</span>').join('') + '</nav>' +
      '<div class="prog" role="progressbar" aria-valuemin="1" aria-valuemax="' + SCREENS.length + '" aria-valuenow="' + (S.i + 1) + '"><i style="width:' + Math.round(100 * (S.i + 1) / SCREENS.length) + '%"></i></div></header>' +
      '<main>' + f() + '</main></div><footer><span>WillpowerLab 2026</span><span class="footlinks"><a href="https://willpowerlab.com/privacy" target="_blank" rel="noopener">Privacy</a><a href="https://willpowerlab.com/terms" target="_blank" rel="noopener">Terms</a></span></footer>';
    save();
  }
  function go(d) { S.i += d; render(); window.scrollTo(0, 0); const h = $('h1') || $('.msg'); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); } }
  let timer = null;
  function tick() {
    const R = model().m.curve.length;
    if (S.rounds < R) { timer = setTimeout(() => { S.rounds++; render(); if (S.rounds >= R) sendToServer(); else tick(); }, 220); }
  }

  document.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-act]'); if (!b) return;
    const a = b.dataset.act;
    if (a === 'next') go(1);
    else if (a === 'back') { clearTimeout(timer); go(-1); }
    else if (a === 'quiz') { S.quiz[b.dataset.q] = Number(b.dataset.k); render(); }
    else if (a === 'label') { S.labels[PICK[S.i - 4]] = Number(b.dataset.v); S.rounds = 0; S.word = null; go(1); }
    else if (a === 'hide') { S.hidden = true; render(); }
    else if (a === 'guess') { S.guess = Number(b.dataset.v); render(); }
    else if (a === 'train') { S.rounds = 1; render(); tick(); }
    else if (a === 'word') { S.word = b.dataset.v; render(); }
    else if (a === 'restart') { clearTimeout(timer); S = { i: 0, labels: {}, quiz: {}, guess: null, hidden: false, rounds: 0, word: null, text: 'I want my money back' }; M = null; render(); }
  });
  document.addEventListener('input', (ev) => { if (ev.target.id === 'try') { S.text = ev.target.value; $('#out').innerHTML = tryOut(); save(); } });
  document.addEventListener('keydown', (ev) => {
    if (ev.metaKey || ev.ctrlKey || ev.altKey || /^(INPUT|TEXTAREA)$/.test(ev.target.tagName)) return;
    const k = ev.key.toLowerCase(), b = (k === 'y' && $('.big-yes')) || (k === 'n' && $('.big-no'));
    if (b) b.click();
  });
  render();
})();
