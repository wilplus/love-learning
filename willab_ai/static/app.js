// willab-ai: a lesson. One idea and one thing to do per screen.
(function () {
  'use strict';
  const L = window.WillabLab, TOPICS = window.WillabScenarios, testSplit = window.WillabTestSplit;
  const KEY = 'willab-lesson-2';
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const $ = (s) => document.querySelector(s);
  // A page next to this one, wherever the lesson is served (the stylesheet sits beside it).
  const sibling = (f) => { const l = document.querySelector('link[rel=stylesheet]'); return l ? l.href.replace(/[^/]*$/, f) : f; };
  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

  // The refund topic's 8: 4 Yes and 4 No from the messages the sample leaves open.
  (function () {
    const t = TOPICS.find((x) => x.id === 'refunds'), R = t.rows;
    const open = R.map((r, i) => i).filter((i) => (i >= 20 && i < 28) || i >= 40);
    const y = open.filter((i) => R[i][1] === 1).slice(0, 4), n = open.filter((i) => R[i][1] === 0).slice(0, 4);
    t.teach = [y[0], n[0], y[1], n[1], n[2], y[2], n[3], y[3]];
  })();

  const fresh = (band) => ({ i: band ? 1 : 0, band: band || null, topic: null, labels: {}, quiz: {}, guess: null, hidden: false, rounds: 0, word: null, text: '', algo: null });
  let S = fresh();
  try { const s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (s && typeof s.i === 'number') S = Object.assign(S, s); } catch (e) { /* fresh start */ }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* not kept */ } }

  const T = () => TOPICS.find((x) => x.id === S.topic) || TOPICS[0];
  const kid = () => S.band === 'kid';
  const K = (forKid, forOthers) => (kid() ? forKid : forOthers);

  // ---- the model. It trains on the learner's 8 answers plus ours for the rest, and is
  // tested on 12 it never saw, scored against the right answers.
  let M = null;
  function model() {
    const t = T(), key = t.id + JSON.stringify(S.labels);
    if (M && M.key === key) return M;
    const truth = t.rows.map((r) => [r[0], r[1]]);
    const yours = t.rows.map(([x, y], i) => [x, has(S.labels, i) ? S.labels[i] : y]);
    const sp = testSplit(L, t.rows, t.teach, t.seed);
    const m = L.fit('lr', yours, sp.train), ours = L.fit('lr', truth, sp.train);
    const res = L.testOn(m, truth, sp.test), resOurs = L.testOn(ours, truth, sp.test);
    M = { key, truth, yours, sp, m, ours, res, right: res.filter((r) => r.ok).length, rightOurs: resOurs.filter((r) => r.ok).length, n: sp.test.length,
      full: L.fit('lr', yours, yours.map((_, i) => i)) };
    return M;
  }
  async function sendToServer() {
    const meta = document.querySelector('meta[name="willab-token"]');
    if (!meta || !location.protocol.startsWith('http')) return;
    const h = { 'Content-Type': 'application/json', 'X-Willab-Token': meta.content }, O = model(), t = T();
    try {
      await fetch('/api/state', { method: 'PUT', headers: h, body: JSON.stringify({ project: { name: t.title, question: t.question }, examples: O.yours.map(([text, label]) => ({ text, label })) }) });
      await fetch('/api/models', { method: 'POST', headers: h, body: JSON.stringify({ model: L.exportModel(O.full, t.question), test_right: O.right, test_total: O.n }) });
    } catch (e) { /* the lesson works without the server */ }
  }

  // ---- pieces
  const CHAPTERS = ['Start', 'Teach', 'Test', 'Use'];
  const btn = (label, act, v) => '<button class="pill on big" type="button" data-act="' + act + '"' + (v ? ' data-v="' + v + '"' : '') + '>' + label + '</button>';
  const next = (label) => '<div class="go">' + btn(label || 'Next', 'next') + '</div>';
  const word = (w) => '<span class="newword">New word: <b>' + w + '</b></span>';
  // A question with one right answer. A wrong pick says why and lets them try again.
  function quiz(id, q, opts, right, ok, no, after) {
    const a = S.quiz[id] || { wrong: [], done: false };
    const answered = a.done || a.wrong.length > 0;
    return '<p class="ask">' + q + '</p><div class="choices">' + opts.map((o, k) => {
      const cls = a.done && k === right ? ' right' : a.wrong.includes(k) ? ' wrong' : '';
      return '<button class="choice' + cls + '" type="button" data-act="quiz" data-q="' + id + '" data-k="' + k + '" data-r="' + right + '"' + (a.done || a.wrong.includes(k) ? ' disabled' : '') + '>' + o + '</button>';
    }).join('') + '</div>' +
      (answered ? '<div class="fb ' + (a.done ? 'ok' : 'no') + '" role="status">' + (a.done ? ok : no + ' Try again.') + '</div>' : '') + (a.done ? next(after) : '');
  }
  const dots = (res) => '<div class="dots" aria-hidden="true">' + res.map((r) => '<i class="' + (r.ok ? 'ok' : 'bad') + '"></i>').join('') + '</div>';
  function tokens(text, contrib, pick) {
    return text.split(/\s+/).filter(Boolean).map((t) => {
      const w = t.toLowerCase().replace(/[^a-z']/g, ''), v = contrib[w];
      const cls = v === undefined ? 'unseen' : v > 0.2 ? 'yes' : v < -0.2 ? 'no' : 'meh';
      return pick ? '<button type="button" class="tk ' + cls + '" data-act="word" data-v="' + esc(w) + '">' + esc(t) + '</button>' : '<span class="tk ' + cls + '">' + esc(t) + '</span>';
    }).join(' ');
  }
  const legend = () => '<p class="legend"><span class="tk yes">word</span> pushes to Yes <span class="tk no">word</span> pushes to No <span class="tk unseen">word</span> never seen</p>';
  const SMALL = ['the', 'do', 'is', 'how', 'can', 'i', 'my', 'a', 'to', 'on', 'it', 'you', 'me', 'of', 'there', 'when', 'what', 'where', 'this', 'for', 'in', 'at', 'and', 'so', 'with', 'was', 'all'];
  const NEG = ['no', 'not', 'never', 'nothing', 'without'];

  // ---- the screens, in order: [chapter, html]
  const SCREENS = [];
  const add = (ch, f) => SCREENS.push([ch, f]);

  add(0, () => '<h1>Let\'s teach a computer something</h1><p class="lead">First, who\'s learning today? We\'ll pick examples that fit you.</p><div class="choices">' +
    [['kid', 'A kid', '8 to 12'], ['teen', 'A teenager', '13 to 17'], ['adult', 'An adult', '18 and up']].map(([v, a, b]) =>
      '<button class="choice' + (S.band === v ? ' picked' : '') + '" type="button" data-act="band" data-v="' + v + '"><b>' + a + '</b> <span class="muted">' + b + '</span></button>').join('') + '</div>' +
    '<p class="note">We only use this to choose examples.</p>');

  add(0, () => {
    const mine = TOPICS.filter((t) => t.band === S.band), rest = TOPICS.filter((t) => t.band !== S.band);
    const card = (t) => '<button class="choice' + (S.topic === t.id ? ' picked' : '') + '" type="button" data-act="topic" data-v="' + t.id + '"><b>' + t.title + '</b><br><span class="muted">' + t.blurb + '</span></button>';
    return '<h1>' + K('What do you like?', 'Pick a topic') + '</h1><p class="lead">' + K('You\'ll teach the computer something about it.', 'You\'ll train a real model on it.') + '</p>' +
      '<div class="choices">' + mine.map(card).join('') + '</div>' + (rest.length ? '<p class="note">Or try another:</p><div class="choices">' + rest.map(card).join('') + '</div>' : '');
  });

  add(0, () => '<h1>' + K('Teach a computer to ', 'Train a model to ') + esc(T().goal.split(',')[0]) + '</h1><p class="lead">' +
    K('Computers can learn from examples, just like you. In about 10 minutes you\'ll teach one, test it, and find out where it goes wrong.',
      'Computers can learn from examples. In about 10 minutes you\'ll build a small model, test it fairly, and see exactly where and why it fails.') + '</p>' + next('Let\'s start'));

  add(0, () => word('Model') + '<h1>' + K('A model learns from examples', 'A model learns from examples, not rules') + '</h1><p class="lead">' +
    K('Nobody tells it the rules. You show it examples, and it finds the pattern by itself.', 'Nobody writes its rules. You give it labelled examples, and it finds the pattern itself.') + '</p>' +
    quiz('model', 'Which one is a model?', ['A calculator: it always adds the same way', 'A spam filter that learned from thousands of emails'], 1,
      'Right! The spam filter learned from examples. The calculator just follows rules someone wrote.', 'Not quite: a calculator follows rules someone wrote.'));

  add(0, () => word('Classifier') + '<h1>It answers one question</h1><p class="lead">Ours: <b>' + esc(T().question) + '</b> It can only say Yes or No. A model that sorts things into groups is called a <b>classifier</b>.</p>' +
    quiz('question', 'Which question could a small model learn?', ['Is this message angry? Yes or No', 'What should I reply to this message?'], 0,
      'Yes! Two answers, two groups to sort into.', 'That one is too open: there are endless possible replies, so there are no groups to sort into.'));

  add(1, () => word('Label') + '<h1>You are the teacher</h1><p class="lead">You\'ll read 8 ' + T().nouns + ' and answer Yes or No. Your answer is called a <b>label</b>. ' +
    K('The computer learns from your answers, so think before you tap.', 'The model learns from your labels, mistakes included, so label carefully.') + '</p>' + next('Show me the first one'));

  const LABEL0 = SCREENS.length;
  for (let k = 0; k < 8; k++) add(1, () => {
    const t = T(), idx = t.teach[k];
    return '<p class="count">' + t.noun.charAt(0).toUpperCase() + t.noun.slice(1) + ' ' + (k + 1) + ' of 8</p><div class="msg">' + esc(t.rows[idx][0]) + '</div><p class="ask">' + esc(t.question) + '</p>' +
      '<div class="yn"><button type="button" class="big-yes' + (S.labels[idx] === 1 ? ' picked' : '') + '" data-act="label" data-v="1">Yes</button><button type="button" class="big-no' + (S.labels[idx] === 0 ? ' picked' : '') + '" data-act="label" data-v="0">No</button></div><p class="hint">Keys: Y or N</p>';
  });

  add(1, () => {
    const t = T(), d = model().yours, yes = d.filter((r) => r[1]).length;
    return word('Data set') + '<h1>' + K('Great teaching!', 'Nicely labelled') + '</h1><p class="lead">Labelling takes time, so we labelled the other ' + (t.rows.length - 8) + ' for you. All ' + t.rows.length + ' examples together are your <b>data set</b>.</p>' +
      '<div class="bar"><div class="by" style="flex:' + yes + '">' + yes + ' Yes</div><div class="bn" style="flex:' + (d.length - yes) + '">' + (d.length - yes) + ' No</div></div>' +
      quiz('both', 'Why does it need No examples too?', ['To learn what a Yes is not', 'It doesn\'t, Yes examples are enough'], 0,
        'Exactly. With only Yes examples, saying Yes to everything would always look right.', 'If it only saw Yes, saying Yes to everything would always look right.');
  });

  add(2, () => {
    const O = model();
    return word('Test') + '<h1>First, hide some ' + T().nouns + '</h1><p class="lead">We hide ' + O.n + ' before it learns. It never sees them. Afterwards they\'re its <b>test</b>, like exam questions you didn\'t practise. Your 8 stay out of the test, so it\'s marked with the right answers.</p>' +
      '<div class="cards">' + O.truth.map((_, i) => '<i class="' + (S.hidden && O.sp.test.includes(i) ? 'hid' : '') + '"></i>').join('') + '</div>' +
      (S.hidden ? '<p class="note" role="status">' + O.n + ' hidden (orange). It learns from the other ' + O.sp.train.length + '.</p>' + next() : '<div class="go">' + btn('Hide ' + O.n, 'hide') + '</div>');
  });

  add(2, () => {
    const n = model().n, opts = [Math.round(n / 2), Math.round(2 * n / 3), Math.round(5 * n / 6), n];
    return '<h1>Guess first</h1><p class="lead">How many of the ' + n + ' hidden ' + T().nouns + ' will it get right? Guessing first makes the answer stick. There\'s no wrong guess.</p>' +
      '<div class="choices row4">' + opts.map((o) => '<button class="choice' + (S.guess === o ? ' picked' : '') + '" type="button" data-act="guess" data-v="' + o + '">' + o + '</button>').join('') + '</div>' + (S.guess !== null ? next() : '');
  });

  add(2, () => {
    const O = model(), c = O.m.curve, R = c.length, r = Math.min(S.rounds, R);
    return word('Training') + '<h1>Now it learns</h1><p class="lead">' + K('It reads the ' + O.sp.train.length + ' examples again and again. Each round it changes how much each word counts, so its answers get closer to the labels. That\'s <b>training</b>.',
      'It goes over the ' + O.sp.train.length + ' training examples in rounds. Each round it adjusts how much each word counts, to match the labels. That\'s <b>training</b>.') + '</p>' +
      '<div class="grow" aria-hidden="true">' + c.map((v, i) => '<div><span>' + (i < r ? v + '%' : '') + '</span><i style="height:' + (i < r ? Math.max(6, (v - 50) * 3) : 0) + 'px"' + (i === r - 1 ? ' class="now"' : '') + '></i></div>').join('') + '</div>' +
      (r === 0 ? '<div class="go">' + btn('Train it', 'train') + '</div>' : r < R ? '<p class="note" role="status">Round ' + r + ' of ' + R + ': ' + c[r - 1] + '% sure on average</p>' : '<p class="note" role="status">Done! It went from ' + c[0] + '% to ' + c[R - 1] + '% sure about the examples it learned from.</p>' + next('Show the test'));
  });

  add(2, () => {
    const O = model(), d = O.right - (S.guess || 0);
    return '<h1>Right on ' + O.right + ' of ' + O.n + '</h1>' + dots(O.res) + '<p class="note">Black: right. Orange: wrong.</p>' +
      '<p class="lead">You guessed ' + S.guess + '. ' + (d === 0 ? 'Spot on!' : d > 0 ? 'It did better than you thought.' : 'It did worse than you thought.') + ' It had never seen these ' + T().nouns + ', so this is a fair score.</p>' + next('Try another way to learn');
  });

  // Another algorithm, trained on the same examples and tested on the same hidden ones.
  const ALGOS = [
    ['rule', 'One simple rule', 'a hand-written rule', 'Learns nothing. Says Yes whenever the text has the word "TRAP". This is how people did it before machine learning.'],
    ['knn', 'Copy the closest', 'nearest neighbours', 'Learns nothing up front. For a new text it finds the 3 most similar examples and copies their answer.'],
    ['tree', 'Ask yes/no questions', 'decision tree', 'Asks questions like "does it contain this word?", one after another, until it can decide.']
  ];
  function other() {
    const O = model(), key = O.key + S.algo + T().trap;
    if (O.alt && O.alt.key === key) return O.alt;
    const m = L.fit(S.algo, O.yours, O.sp.train, { depth: 3, word: T().trap }), res = L.testOn(m, O.truth, O.sp.test);
    O.alt = { key, res, right: res.filter((r) => r.ok).length };
    return O.alt;
  }
  add(2, () => word('Algorithm') + '<h1>There\'s more than one way to learn</h1><p class="lead">' +
    K('Your computer learned by weighing words. There are other ways too. Each way is called an <b>algorithm</b>: a recipe for learning.',
      'Yours learned by weighing words (its real name: logistic regression). The recipe a model learns with is called an <b>algorithm</b>, and there are many.') +
    '</p><p class="ask">Pick one to try on the same examples:</p><div class="choices">' +
    ALGOS.map(([id, name, real, how]) => '<button class="choice' + (S.algo === id ? ' picked' : '') + '" type="button" data-act="algo" data-v="' + id + '"><b>' + name + '</b>' + (kid() ? '' : ' <span class="muted">(' + real + ')</span>') + '<br><span class="muted">' + how.replace('TRAP', esc(T().trap)) + '</span></button>').join('') + '</div>');

  add(2, () => {
    const O = model(), A = other(), name = ALGOS.find((a) => a[0] === S.algo)[1];
    const row = (label, r, mine) => '<div class="vs' + (mine ? ' mine' : '') + '"><span>' + label + '</span><b>' + r + ' of ' + O.n + '</b></div>';
    const d = A.right - O.right;
    const dis = O.sp.test.map((i, k) => [i, O.res[k], A.res[k]]).find(([, a, b]) => a.ok !== b.ok);
    let ex = '';
    if (dis) {
      const [i, a, b] = dis, right = O.truth[i][1] ? 'Yes' : 'No';
      ex = '<div class="cmp-row"><p>"' + esc(O.truth[i][0]) + '"</p><span>Weigh the words said <b>' + (a.p.yes ? 'Yes' : 'No') + '</b>. ' + name + ' said <b>' + (b.p.yes ? 'Yes' : 'No') + '</b>. The right answer is <b>' + right + '</b>.' +
        (b.p.why ? ' ' + esc(b.p.why) : '') + '</span></div>';
    }
    return '<h1>' + (d > 0 ? name + ' won' : d < 0 ? 'Weigh the words won' : 'A draw') + '</h1>' +
      row('Weigh the words', O.right, false) + row(name, A.right, true) +
      (dis ? '<p class="lead">Same examples, same test, different mistakes. Here\'s one where they disagree:</p>' + ex : '<p class="lead">They got exactly the same ones right. That happens, but usually different algorithms make different mistakes.</p>') +
      '<p class="lead">' + K('No recipe wins every time. People who build AI try a few and test them all on the same hidden examples.',
        'No algorithm is best everywhere. Professionals try several and compare them on the same hidden test, which is exactly what you just did.') + '</p>' + next('Did it copy me?');
  });

  add(2, () => {
    const t = T(), O = model(), diff = t.teach.filter((i) => S.labels[i] !== undefined && S.labels[i] !== t.rows[i][1]);
    if (!diff.length) return '<h1>Did it copy you?</h1><p class="lead">You answered all 8 the way we would. So it learned what you taught it, and that matched ours.</p>' + next();
    const show = diff.slice(0, 3).map((i) => {
      const ws = L.tok(t.rows[i][0]).filter((w) => has(O.m.weights, w) && has(O.ours.weights, w));
      ws.sort((a, b) => Math.abs(O.m.weights[b] - O.ours.weights[b]) - Math.abs(O.m.weights[a] - O.ours.weights[a]));
      const w = ws[0];
      return '<div class="cmp-row"><p>"' + esc(t.rows[i][0]) + '"</p><span>You said <b>' + (S.labels[i] ? 'Yes' : 'No') + '</b>, we\'d say <b>' + (t.rows[i][1] ? 'Yes' : 'No') + '</b>.' +
        (w ? ' Because of you, <b>"' + esc(w) + '"</b> now counts ' + (O.m.weights[w] > O.ours.weights[w] ? 'more towards Yes' : 'more towards No') + '.' : '') + '</span></div>';
    }).join('');
    const ch = O.right - O.rightOurs;
    return '<h1>Did it copy you?</h1><p class="lead">Yes. You answered ' + diff.length + ' differently from us, and it learned from your answers:</p>' + show +
      '<p class="lead">Trained on your answers it got <b>' + O.right + ' of ' + O.n + '</b>. Trained on ours it would get <b>' + O.rightOurs + ' of ' + O.n + '</b>. ' +
      (ch < 0 ? 'Your different answers cost it points.' : ch > 0 ? 'Your answers happened to help this time.' : 'Same score this time: ' + diff.length + ' different answers out of ' + t.rows.length + ' get lost in the crowd. With thousands of careless labels, they add up.') + '</p>' + next();
  });

  add(2, () => {
    const t = T(), O = model(), wrong = O.res.filter((r) => !r.ok);
    const bad = wrong.find((r) => O.truth[r.i][1] === 0 && L.tok(O.truth[r.i][0]).includes(t.trap)) || wrong.find((r) => L.tok(O.truth[r.i][0]).includes(t.trap)) || wrong[0];
    if (!bad) return '<h1>No mistakes this time</h1><p class="lead">Lucky? With only ' + O.n + ' test ' + t.nouns + ', a few easy ones can make it look perfect. Real models get tested on thousands.</p>' + next();
    const text = O.truth[bad.i][0], said = bad.p.yes ? 'Yes' : 'No';
    const push = Object.entries(bad.p.contrib).filter(([, v]) => (bad.p.yes ? v > 0 : v < 0)).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]));
    const top = push.length ? push[0][0] : null;
    return '<h1>A mistake</h1><div class="msg">' + tokens(text, bad.p.contrib, !S.word) + '</div><p class="lead">It said <b>' + said + '</b>. The right answer is <b>' + (said === 'Yes' ? 'No' : 'Yes') + '</b>. ' +
      (S.word ? '' : 'Tap the word you think fooled it.') + '</p>' +
      (S.word ? '<div class="fb no" role="status">' + (S.word === top ? 'You found it! ' : '') + (top ? 'The word that pushed it hardest to ' + said + ' was <b>"' + esc(top) + '"</b>. ' : 'No single word did it: none of these words pushed hard, so it fell back on the side it saw more often while learning. ') +
        K('It doesn\'t understand sentences. It only remembers which words showed up more in Yes or in No.', 'It doesn\'t read meaning. It only knows which words showed up more in Yes or in No examples: a shortcut, not understanding.') + '</div>' + legend() + next() : '');
  });

  add(2, () => {
    const tw = L.topWords(model().full), max = Math.max(...tw.pos.concat(tw.neg).map((x) => Math.abs(x[1])), 0.01);
    const bars = (list, cls) => list.map(([w, v]) => '<div class="wbar"><span>' + esc(w) + '</span><i class="' + cls + '" style="width:' + Math.round(100 * Math.abs(v) / max) + '%"></i></div>').join('');
    const odd = tw.pos.concat(tw.neg).map((x) => x[0]).filter((x) => SMALL.includes(x)).slice(0, 2);
    return '<h1>Look inside its head</h1><p class="lead">This is everything it learned: a list of words, and how hard each one pushes.</p>' +
      '<div class="two"><div><p class="lbl yes">Push to Yes</p>' + bars(tw.pos, 'y') + '</div><div><p class="lbl">Push to No</p>' + bars(tw.neg, 'n') + '</div></div>' +
      '<p class="lead">' + (odd.length ? 'Do all these make sense? <b>"' + odd.map(esc).join('"</b> and <b>"') + '"</b> say nothing about the question. It picked ' + (odd.length > 1 ? 'them' : 'it') + ' up only because ' + (odd.length > 1 ? 'they' : 'it') + ' happened to show up more on one side. That\'s why a model needs lots of good examples.'
        : 'Every word here has something to do with the question. A good sign: it found real clues, not accidents.') + '</p>' + next();
  });

  add(3, () => word('Prediction') + '<h1>Try it yourself</h1><p class="lead">Type anything. Its answer is called a <b>prediction</b>.' + K(' Can you trick it?', ' Try to fool it.') + '</p>' +
    '<label class="visually-hidden" for="try">Your text</label><input id="try" class="field" value="' + esc(S.text || T().tryText) + '" autocomplete="off"><div id="out">' + tryOut() + '</div>' + next('I tried it'));

  add(3, () => '<h1>Sure is not the same as right</h1><p class="lead">If you type just <b>' + esc(T().sure) + '</b>, it says Yes, very sure. But ' + esc(T().sureWhy) + '.</p>' +
    quiz('sure', 'It says "Yes, 95% sure". What does that mean?', ['It\'s almost certainly right', 'The words it knows pushed strongly to Yes'], 1,
      'Right. Sure only means the words added up strongly. It can still be wrong, so always check its mistakes.', 'Careful: it can be very sure and still wrong.'));

  add(3, () => {
    const n = Object.keys(model().full.weights).length;
    return word('Large language model') + '<h1>' + K('Chatbots are a giant version of this', 'ChatGPT is a huge version of this idea') + '</h1><p class="lead">' +
      K('Your model learned from ' + T().rows.length + ' examples. Chatbots like ChatGPT or Claude learned from more text than you could read in thousands of lifetimes. Instead of Yes or No, they guess the next word, again and again.',
        'Your model learned about ' + n + ' word weights from ' + T().rows.length + ' examples. A large language model like ChatGPT or Claude learns billions of weights from a huge amount of text. Instead of Yes or No, it predicts the next word, adds it, and predicts again. Then people train it further to be helpful.') + '</p>' +
      quiz('llm', 'What does a chatbot like ChatGPT predict?', ['Yes or No', 'The next word'], 1,
        'Right. Same idea as yours, learn from examples and then predict, only much, much bigger.', 'That\'s what your model does. A chatbot predicts something else.', 'Finish');
  });

  add(3, () => {
    const others = TOPICS.filter((t) => t.id !== S.topic);
    return '<h1>You built a model!</h1><p class="lead">And you learned the words people who build AI use every day:</p><div class="terms">' +
      [['Model', 'learns from examples'], ['Classifier', 'sorts into groups'], ['Label', 'your answer for one example'], ['Data set', 'all the examples'], ['Test', 'hidden examples it never saw'], ['Training', 'finding the pattern'], ['Prediction', 'its answer for something new'], ['Algorithm', 'a recipe for learning'], ['Large language model', 'predicts the next word']]
        .map(([w, d]) => '<div><b>' + w + '</b><span>' + d + '</span></div>').join('') + '</div>' +
      '<h2>Next lesson: your model is worse than you think</h2><p class="lead">A score can look great and still fail on new people. Catch one doing it.</p><div class="go"><a class="pill on big" href="' + sibling('leak.html') + '">Start lesson 2</a></div>' +
      '<h2>Or the same lesson, a new topic</h2><p class="lead">Same steps, different examples, different traps. Pick one:</p><div class="choices">' +
      others.map((t) => '<button class="choice" type="button" data-act="again" data-v="' + t.id + '"><b>' + t.title + '</b><br><span class="muted">' + t.blurb + '</span></button>').join('') + '</div>' +
      '<div id="fb">' + feedback() + '</div>';
  });

  function tryOut() {
    const t = (S.text || T().tryText).trim();
    if (!t) return '<p class="note">Type something above.</p>';
    const p = L.predict(model().full, t), neg = L.tok(t).find((w) => NEG.includes(w) || w.endsWith("n't"));
    return '<div class="msg small">' + tokens(t, p.contrib, false) + '</div>' + legend() + '<p class="answer" role="status"><b>' + (p.yes ? 'Yes' : 'No') + '</b> <span>' + p.sure + '% sure</span></p>' +
      (neg ? '<div class="fb no">It can\'t understand <b>"' + esc(neg) + '"</b>. It still adds up the other words the same way, so it can be confidently wrong here. That\'s not a bug: word counting is a shortcut, not understanding.</div>'
        : '<p class="note">' + K('Remember: it only counts words. It can\'t read the meaning.', 'Remember: it only adds up word weights. It doesn\'t read meaning.') + '</p>');
  }

  // ---- feedback at the end: a link to the founder's form, shown once there is one.
  const FEEDBACK_URL = '';
  function feedback() {
    if (!/^https:\/\//.test(FEEDBACK_URL)) return '';
    return '<h2>How was it?</h2><p class="lead">' + K('Tell us what was fun and what was hard.', 'Two minutes: what worked, what didn\'t, and what you\'d want to teach a computer.') + '</p>' +
      '<div class="go"><a class="pill big" href="' + esc(FEEDBACK_URL) + '" target="_blank" rel="noopener">Tell us what you think</a></div>';
  }

  // ---- render and navigation. Each screen is #step-N, so Back (ours or the browser's) goes one step back.
  if (S.rounds > 0 && S.rounds < model().m.curve.length) S.rounds = 0;
  function render() {
    S.i = Math.max(0, Math.min(S.i, SCREENS.length - 1));
    if (S.i > 0 && !S.band) S.i = 0;
    if (S.i > 1 && !S.topic) S.i = 1;
    const [ch, f] = SCREENS[S.i];
    $('#app').innerHTML = '<div class="lesson' + (kid() ? ' kid' : '') + '"><header><button class="back" type="button" data-act="back"' + (S.i === 0 ? ' hidden' : '') + '>← Back</button>' +
      '<nav class="seg" aria-label="Chapters">' + CHAPTERS.map((c, k) => '<span class="' + (k === ch ? 'now' : k < ch ? 'done' : '') + '"><i></i>' + c + '</span>').join('') + '</nav>' +
      '<div class="prog" role="progressbar" aria-label="Progress" aria-valuemin="1" aria-valuemax="' + SCREENS.length + '" aria-valuenow="' + (S.i + 1) + '"><i style="width:' + Math.round(100 * (S.i + 1) / SCREENS.length) + '%"></i></div></header>' +
      '<main>' + f() + '</main></div><footer><span>WillpowerLab 2026</span><span class="footlinks"><a href="https://willpowerlab.com/privacy" target="_blank" rel="noopener">Privacy</a><a href="https://willpowerlab.com/terms" target="_blank" rel="noopener">Terms</a></span></footer>';
    save();
  }
  let pushed = 0, timer = null;
  const stepOf = () => { const m = /^#step-(\d+)$/.exec(location.hash); return m ? Number(m[1]) : null; };
  function focusTop() { window.scrollTo(0, 0); const t = $('h1') || $('.msg'); if (t) { t.tabIndex = -1; t.focus({ preventScroll: true }); } }
  function show(i, how) {
    clearTimeout(timer);
    S.i = i; render();
    const h = '#step-' + S.i;
    if (location.hash !== h) {
      if (how === 'push') { pushed++; location.hash = h; }
      else { try { history.replaceState(null, '', h); } catch (e) { /* frame without history */ } }
    }
    focusTop();
  }
  const forward = () => show(S.i + 1, 'push');
  function back() { if (pushed > 0) { pushed--; history.back(); } else show(S.i - 1, 'replace'); }
  window.addEventListener('hashchange', () => { const s = stepOf(); if (s !== null && s !== S.i) { clearTimeout(timer); S.i = s; render(); focusTop(); } });
  function tick() {
    const R = model().m.curve.length;
    if (S.rounds < R) timer = setTimeout(() => { S.rounds++; render(); if (S.rounds >= R) sendToServer(); else tick(); }, 220);
  }
  function newTopic(id) { const band = S.band; S = fresh(band); S.topic = id; M = null; }

  document.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-act]'); if (!b || b.disabled) return;
    const a = b.dataset.act, v = b.dataset.v;
    if (a === 'next') forward();
    else if (a === 'back') back();
    else if (a === 'band') { if (S.band !== v) { S = fresh(v); M = null; } forward(); }
    else if (a === 'topic') { if (S.topic !== v) newTopic(v); forward(); }
    else if (a === 'again') { newTopic(v); show(2, 'push'); }
    else if (a === 'quiz') {
      const q = S.quiz[b.dataset.q] || { wrong: [], done: false }, k = Number(b.dataset.k);
      if (k === Number(b.dataset.r)) q.done = true; else if (!q.wrong.includes(k)) q.wrong.push(k);
      S.quiz[b.dataset.q] = q; render();
    }
    else if (a === 'label') { const idx = T().teach[S.i - LABEL0]; if (S.labels[idx] !== Number(v)) { S.labels[idx] = Number(v); S.rounds = 0; S.word = null; } forward(); }
    else if (a === 'hide') { S.hidden = true; render(); }
    else if (a === 'guess') { S.guess = Number(v); render(); }
    else if (a === 'train') { S.rounds = 1; render(); tick(); }
    else if (a === 'word') { S.word = v; render(); }
    else if (a === 'algo') { S.algo = v; forward(); }
  });
  document.addEventListener('input', (ev) => {
    if (ev.target.id === 'try') { S.text = ev.target.value || ' '; $('#out').innerHTML = tryOut(); save(); }
  });
  document.addEventListener('keydown', (ev) => {
    if (ev.metaKey || ev.ctrlKey || ev.altKey || /^(INPUT|TEXTAREA)$/.test(ev.target.tagName)) return;
    const k = ev.key.toLowerCase(), b = (k === 'y' && $('.big-yes')) || (k === 'n' && $('.big-no'));
    if (b) b.click();
  });

  const start = stepOf();
  if (start !== null) S.i = start;
  show(S.i, 'replace');
})();
