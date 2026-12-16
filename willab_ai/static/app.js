// willab-ai: the screens. Plain JavaScript, no build step.
(function () {
  'use strict';
  const L = window.WillabLab;
  const SAMPLE = window.WillabSample;

  // ---------------------------------------------------------------- state
  // S is saved (to dataset.sqlite through the local server, or to this browser).
  // U is only for this visit: quiz answers, training progress, the message being tried.
  let S = { project: null, examples: [], model: null, visited: {} };
  const U = { quiz: {}, train: {}, label: { session: [], last: [] }, use: { text: 'I was charged twice, please refund', th: 70, tab: 'py', agree: 0 } };
  const conn = { mode: 'browser', token: '' };
  const KEY = 'willab-ai';

  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const $ = (sel) => document.querySelector(sel);

  async function api(method, path, body) {
    const r = await fetch(path, { method, headers: { 'Content-Type': 'application/json', 'X-Willab-Token': conn.token }, body: body === undefined ? undefined : JSON.stringify(body) });
    if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || r.statusText);
    return r.json();
  }

  async function load() {
    const meta = document.querySelector('meta[name="willab-token"]');
    conn.token = meta ? meta.content : '';
    if (conn.token && location.protocol.startsWith('http')) {
      try {
        const st = await api('GET', '/api/state');
        conn.mode = 'server';
        const extra = JSON.parse(localStorage.getItem(KEY + ':visited') || '{}');
        S = { project: st.project, examples: st.examples.map((e) => ({ text: e.text, label: e.label, skip: !!e.skip, group: e.group || '' })), model: st.model, visited: extra };
        return;
      } catch (e) { conn.mode = 'browser'; }
    }
    try { const saved = JSON.parse(localStorage.getItem(KEY) || 'null'); if (saved) S = Object.assign(S, saved); } catch (e) { /* start fresh */ }
  }

  let saveTimer = null;
  function save() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(async () => {
      if (conn.mode === 'server') {
        localStorage.setItem(KEY + ':visited', JSON.stringify(S.visited));
        try { await api('PUT', '/api/state', { project: S.project, examples: S.examples }); } catch (e) { toast('Could not save to dataset.sqlite: ' + e.message); }
      } else {
        try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { toast('This browser is out of space for your work. Save it to a file.'); }
      }
    }, 300);
  }
  async function saveModel(exported, right, total) {
    S.model = exported;
    if (conn.mode === 'server') { try { await api('POST', '/api/models', { model: exported, test_right: right, test_total: total }); } catch (e) { toast('Could not save the model: ' + e.message); } }
    save();
  }
  function toast(msg) { const t = $('#toast'); if (t) { t.textContent = msg; t.hidden = false; } }

  // ---------------------------------------------------------------- data helpers
  const labelled = () => S.examples.filter((e) => (e.label === 0 || e.label === 1) && !e.skip);
  const queue = () => S.examples.map((e, i) => i).filter((i) => S.examples[i].label == null && !S.examples[i].skip);
  const counts = () => { const yes = S.examples.filter((e) => e.label === 1 && !e.skip).length, no = S.examples.filter((e) => e.label === 0 && !e.skip).length; return { yes, no, open: queue().length, skipped: S.examples.filter((e) => e.skip).length, all: S.examples.length }; };
  const data = () => labelled().map((e) => [e.text, e.label]);
  const groupsOn = () => S.project && S.project.sameSender && labelled().some((e) => e.group);
  function splitFor(seed) {
    const d = data();
    if (!groupsOn()) return L.split(d, seed);
    // Keep each sender's messages on one side, so the test can't recognise the person.
    const ex = labelled(), keys = Array.from(new Set(ex.map((e, i) => e.group || '#' + i)));
    const order = L.split(keys.map((k) => [k, 0]), seed).train.concat(L.split(keys.map((k) => [k, 0]), seed).test);
    const want = L.testSize(d.length), test = [], train = [];
    for (let g = order.length - 1; g >= 0; g--) {
      const k = keys[order[g]], ids = ex.map((e, i) => i).filter((i) => (ex[i].group || '#' + i) === k);
      (test.length < want ? test : train).push(...ids);
    }
    return { train, test };
  }
  const ready = () => { const c = counts(); return c.yes >= 5 && c.no >= 5; };
  function slug(s) { return (String(s || 'model').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'model'); }
  const projectName = () => (S.project && (S.project.name || S.project.question)) || 'Untitled model';

  // ---------------------------------------------------------------- layout pieces
  const ICON_MODELS = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M12 3 3 8l9 5 9-5-9-5Z"/><path d="m3 13 9 5 9-5"/></svg>';
  const ICON_LEARN = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6.5C5.5 5 8.5 5 12 7c3.5-2 6.5-2 9-.5V19c-2.5-1.5-5.5-1.5-9 .5-3.5-2-6.5-2-9-.5Z"/><path d="M12 7v12.5"/></svg>';
  const STEPS = [['ask', 'Ask'], ['collect', 'Collect'], ['label', 'Label'], ['train', 'Train'], ['use', 'Use']];
  const TERMS = [
    ['Model', 'A tiny program that learned from examples instead of being written by hand.', 'models', 'Your models'],
    ['Classifier', 'A model that sorts things into groups, like Yes and No.', 'ask', 'Step 1 · Ask'],
    ['Data set', 'All your examples together. It can only learn what is in it.', 'collect', 'Step 2 · Collect'],
    ['Label', 'Your answer for one example. The model copies you.', 'label', 'Step 3 · Label'],
    ['Training and test', 'Learn from most examples, then take a test on hidden ones.', 'train', 'Step 4 · Train'],
    ['Prediction', 'Its answer for something new. Sure is not the same as right.', 'use', 'Step 5 · Use']
  ];
  const CONCEPTS = ['Classifier', 'Data set', 'Label', 'Training and test', 'Prediction'];

  function stepState() {
    const c = counts();
    const done = { ask: !!(S.project && S.project.question), collect: c.all > 0, label: c.all > 0 && c.open === 0, train: !!S.model, use: !!S.model && !!S.visited.use };
    const cur = !done.ask ? 'ask' : !done.collect ? 'collect' : (c.open > 0 && !ready()) ? 'label' : !done.train ? (ready() ? 'train' : 'label') : 'use';
    return { done, cur, c };
  }
  function seg(now) {
    const n = STEPS.findIndex((s) => s[0] === now) + 1;
    return '<nav class="seg" aria-label="Steps">' + STEPS.map(([id, w], k) => {
      const i = k + 1, cls = i === n ? 'now' : i < n ? 'done' : '';
      return '<a class="' + cls + '" href="#/' + id + '"' + (i === n ? ' aria-current="step"' : '') + '><i></i>' + i + ' · ' + w + '</a>';
    }).join('') + '</nav>';
  }
  function head(back, now, h1, sub) {
    return '<a class="back" href="#/' + back + '">← Back</a>' + seg(now) + '<div style="display: flex; flex-direction: column; gap: 10px"><h1>' + h1 + '</h1><p class="sub">' + sub + '</p></div>';
  }
  function know(n) {
    return '<div class="card" style="gap: 10px; padding: 20px"><span class="eyebrow" style="color: #6f6a64">Ideas in this model</span><div class="know">' +
      CONCEPTS.map((c, k) => '<span class="' + (k + 1 === n ? 'now' : k + 1 < n ? 'got' : '') + '"><b></b>' + c + '</span>').join('') + '</div></div>';
  }
  const QUIZ = {
    ask: ['Which question can a small model learn?', ['Is this message about a refund?', 'What does this customer want?'], 0, 'Right. One yes-or-no question means two groups to sort into.', 'Too open: there are endless answers, so there are no two groups to sort into.'],
    collect: ['You have 50 Yes messages and 3 No. What happens?', ['It learns well: 53 is plenty', 'It learns to say Yes to everything'], 1, 'Right. Saying Yes every time is already right 50 times out of 53, so it never has to learn anything.', 'Not quite. Saying Yes every time is right 50 times out of 53, so it never has to learn the difference.'],
    label: ['Why can\'t you see the model\'s guess while you label?', ['So my answers stay my own', 'Because the model is too slow'], 0, 'Right. If you saw its guess, you might just agree with it, and it would end up learning from itself.', 'Not that. If you saw its guess, you might just agree with it, and it would learn from itself instead of you.'],
    train: ['Why test on messages it never saw?', ['To check it learned, not memorised', 'To make training faster'], 0, 'Right. Anyone can repeat answers they have seen. The test shows if it can handle new ones.', 'No, it doesn\'t speed anything up. It checks it can handle new messages, not just repeat ones it has seen.'],
    use: ['It says "Yes, 95% sure". Is it right?', ['Yes, 95% is almost certain', 'Not always: sure is not the same as right'], 1, 'Right. Sure only means the words it knows added up strongly. Type just "refund": very sure, but is that a refund request?', 'Careful: it can be very sure and still wrong. Sure only means the words it knows added up strongly.']
  };
  function quiz(id) {
    const [q, opts, right, ok, no] = QUIZ[id], a = U.quiz[id];
    return '<div class="quiz"><span class="eyebrow" style="color: #6f6a64">Check yourself</span><div style="font-size: 18px; font-weight: 600; line-height: 1.4">' + esc(q) + '</div>' +
      opts.map((o, k) => '<button class="pill' + (a === k ? ' on' : '') + '" type="button" data-act="quiz" data-q="' + id + '" data-k="' + k + '" aria-pressed="' + (a === k) + '">' + esc(o) + '</button>').join('') +
      (a === undefined ? '' : '<div class="fb ' + (a === right ? 'ok' : 'no') + '" role="status">' + esc(a === right ? ok : no) + '</div>') + '</div>';
  }
  function side(n, id, title, html) {
    return '<aside class="side"><div class="coach"><span class="eyebrow">Idea ' + n + ' of 5</span><h3>' + title + '</h3>' + html + '</div>' + quiz(id) + know(n) + '</aside>';
  }
  function shell(route, inner) {
    const cur = route === 'learn' ? 'learn' : 'models';
    const banner = conn.mode === 'browser' ? '<div class="banner">Running without the local server: your work is kept in this browser only. Run <code>willab-ai start</code> to keep it in a file on your computer.</div>' : '';
    return '<div class="shell"><nav class="rail" aria-label="Main">' +
      '<a href="#/"' + (cur === 'models' ? ' class="cur" aria-current="page"' : '') + '>' + ICON_MODELS + 'Models</a>' +
      '<a href="#/learn"' + (cur === 'learn' ? ' class="cur" aria-current="page"' : '') + '>' + ICON_LEARN + 'Learn</a></nav>' +
      '<main><div class="wrap">' + banner + '<div id="toast" class="fb no" role="alert" hidden></div>' + inner + '</div></main></div>' +
      '<footer><span>WillpowerLab 2026</span><span class="footlinks" style="display: flex; gap: 28px"><a href="https://willpowerlab.com/privacy" target="_blank" rel="noopener">Privacy</a><a href="https://willpowerlab.com/terms" target="_blank" rel="noopener">Terms</a></span></footer>';
  }
  const pills = (items) => '<div class="pills">' + items.map((it) => '<button class="pill' + (it.on ? ' on' : '') + '" type="button" data-act="' + it.act + '" data-v="' + esc(it.v) + '" aria-pressed="' + !!it.on + '">' + esc(it.label) + '</button>').join('') + '</div>';

  // ---------------------------------------------------------------- Your models
  function pageModels() {
    S.visited.models = true;
    if (!S.project) {
      return '<div style="display: flex; justify-content: space-between; align-items: center; gap: 16px; flex-wrap: wrap"><h1>Your models</h1></div>' +
        '<p class="sub" style="max-width: 62ch">Teach a computer one small thing. You give it examples, it finds the pattern, and you see exactly where it goes wrong.</p>' +
        '<div class="cols"><div class="work"><div class="card"><h2>Start your first model</h2><p class="small" style="margin: 0">Begin with the sample of 60 customer messages, or ask your own question.</p>' +
        '<div class="pills"><button class="pill on big" type="button" data-act="useSample">Start with the sample</button><button class="pill big" type="button" data-act="newModel">New model</button></div></div>' +
        '<div class="pills"><button class="pill" type="button" data-act="openFile">Open a file</button></div></div>' + howItWorks() + '</div>';
    }
    const { done, cur, c } = stepState();
    const status = {
      ask: esc(S.project.question || 'Not asked yet'),
      collect: c.all + ' message' + (c.all === 1 ? '' : 's'),
      label: c.all === 0 ? 'After collecting' : c.open ? c.open + ' left' : 'All labelled',
      train: S.model ? 'Trained' : ready() ? 'Ready to train' : 'After labelling',
      use: S.model ? 'Ready' : 'After training'
    };
    const go = { ask: 'Continue: ask', collect: 'Continue: collect', label: 'Continue labelling', train: 'Continue: train', use: 'Use your model' };
    const rows = STEPS.map(([id, w], k) => id === cur
      ? '<a class="row" href="#/' + id + '" style="background: #fbeee6"><span><b>' + (k + 1) + ' · ' + w + '</b></span><span style="color: #7a3b1c">' + status[id] + ' · you are here</span></a>'
      : '<a class="row" href="#/' + id + '"><span>' + (k + 1) + ' · ' + w + '</span><span class="muted">' + status[id] + '</span></a>').join('');
    return '<div style="display: flex; justify-content: space-between; align-items: center; gap: 16px; flex-wrap: wrap"><h1>Your models</h1><button class="pill on" type="button" data-act="newModel">New model</button></div>' +
      '<p class="sub" style="max-width: 62ch">Teach a computer one small thing. You give it examples, it finds the pattern, and you see exactly where it goes wrong. ' + (conn.mode === 'server' ? 'Everything stays in this folder on your computer.' : 'Everything stays in this browser.') + '</p>' +
      '<div class="cols"><div class="work"><div class="card"><div style="display: flex; justify-content: space-between; align-items: flex-start; gap: 12px"><div><div style="font-size: 26px; font-weight: 600">' + esc(projectName()) + '</div><div class="muted" style="font-size: 17px; margin-top: 4px">Sorts messages into Yes and No</div></div>' + (S.project.sample ? '<span class="chip yes">Sample</span>' : '') + '</div>' +
      seg(cur) + rows + '<div><a class="pill on big" href="#/' + cur + '">' + go[cur] + '</a></div></div>' +
      '<div class="pills"><button class="pill" type="button" data-act="openFile">Open a file</button><button class="pill" type="button" data-act="saveFile">Save to a file</button></div></div>' + howItWorks() + '</div>';
  }
  function howItWorks() {
    const learned = TERMS.filter((t) => S.visited[t[2]]).length;
    return '<aside class="side"><div class="coach"><span class="eyebrow">How this works</span><h3>You learn by building</h3><p>Each step teaches one idea, right when you need it. No theory first: you see it happen, then you get the word for it.</p>' +
      '<div class="know" style="margin-top: 4px">' + ['Ask a yes-or-no question', 'Collect real examples', 'Label them yourself', 'Train it and test it fairly', 'Use it and see where it fails'].map((t) => '<span><b style="background: #d4572a"></b>' + t + '</span>').join('') + '</div></div>' +
      '<a class="row" href="#/learn"><span>Terminology you\'ve learned</span><span class="muted" style="white-space: nowrap">' + learned + ' of ' + TERMS.length + '</span></a></aside>';
  }

  // ---------------------------------------------------------------- 1 Ask
  function askChecks(q) {
    const t = String(q || '').trim().toLowerCase();
    const yn = /^(is|are|does|do|did|can|could|will|would|was|were|has|have|should)\b/.test(t) && t.endsWith('?');
    const one = t.length > 0 && !/\b(and|or)\b/.test(t);
    return [[yn, 'Yes or no'], [one, 'One thing'], [t.length > 0, 'You can tell from the message alone']];
  }
  function checksHtml(q) { return askChecks(q).map(([ok, w]) => '<span class="chip"' + (ok ? '' : ' style="background: #fff; border: 1px solid #dcd8d3; color: #6f6a64"') + '>' + (ok ? '✓ ' : '○ ') + w + '</span>').join(''); }
  function pageAsk() {
    const p = S.project || {};
    return head('', 'ask', 'What should your model answer?', 'One yes-or-no question. Small models learn one small thing really well.') +
      '<div class="cols"><div class="work">' +
      '<div class="card"><label for="q" style="font-size: 20px; font-weight: 600">Your question</label><input id="q" class="field" data-in="question" value="' + esc(p.question || '') + '" placeholder="Is this message asking for a refund?" autocomplete="off">' +
      '<div class="pills" id="checks" style="gap: 8px">' + checksHtml(p.question) + '</div>' +
      '<label for="n" class="small">Short name, shown on Your models</label><input id="n" class="field" data-in="name" value="' + esc(p.name || '') + '" placeholder="Refund request?" autocomplete="off" style="min-height: 48px; font-size: 17px"></div>' +
      '<div class="card"><h2>What will you give it?</h2><div class="pills"><button class="pill on" type="button" aria-pressed="true">Messages</button><button class="pill" type="button" disabled>Recordings · coming later</button></div></div>' +
      '<div class="card"><h2>How should it learn?</h2><div class="g1" style="display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px">' +
      '<div style="border: 2px solid #1a1a1a; border-radius: 16px; padding: 16px; display: flex; flex-direction: column; gap: 6px"><b style="font-size: 18px">Fast</b><span class="small" style="color: #4a4540">Counts words like "refund". Ready instantly, and you can see why it decides.</span></div>' +
      '<div style="border: 1px solid #e6e2dd; border-radius: 16px; padding: 16px; display: flex; flex-direction: column; gap: 6px; color: #736e67"><b style="font-size: 18px">Smart · later</b><span class="small" style="color: #736e67">Knows "money back" means "refund".</span></div>' +
      '<div style="border: 1px solid #e6e2dd; border-radius: 16px; padding: 16px; display: flex; flex-direction: column; gap: 6px; color: #736e67"><b style="font-size: 18px">Sound · later</b><span class="small" style="color: #736e67">Measures a voice: how high, how shaky.</span></div></div></div>' +
      '<div class="card"><h2>Can one person send more than one message?</h2>' + pills([{ act: 'same', v: '0', label: 'No', on: !p.sameSender }, { act: 'same', v: '1', label: 'Yes', on: !!p.sameSender }]) +
      '<p class="small" style="margin: 0">' + (p.sameSender ? 'Then we keep each person\'s messages together when we test. Otherwise it could learn to recognise the person instead of the question, and look smarter than it is. Add who sent each message as a third column in your .csv.' : 'Good: every message stands alone, so any message can go to learning or to the test.') + '</p></div>' +
      '<div><a class="pill on big" href="#/collect">Next: collect examples</a></div></div>' +
      side(1, 'ask', 'Classifier', '<p>A model that sorts things into groups. Yours sorts every message into one of two: <b>Yes</b> or <b>No</b>.</p><p>Spam filters, face unlock and "is this a cat?" are all classifiers.</p>') + '</div>';
  }

  // ---------------------------------------------------------------- 2 Collect
  function pageCollect() {
    const c = counts(), tot = Math.max(c.all, 1);
    const tip = c.yes >= 20 && c.no >= 20 ? 'A good balance. More examples still make the test more trustworthy.' : c.all === 0 ? 'Aim for at least 20 of each, so the test can tell learning from luck.' : 'Good start. Aim for at least 20 of each, so the test can tell learning from luck.';
    const bar = c.all === 0 ? '<div style="height: 44px; border-radius: 12px; background: #f2f0ed; display: flex; align-items: center; padding: 0 14px; color: #6f6a64">No messages yet</div>' :
      '<div style="display: flex; height: 44px; border-radius: 12px; overflow: hidden; font-size: 16px; font-weight: 600">' +
      (c.yes ? '<div style="flex: ' + c.yes + '; background: #d4572a; color: #fff; display: flex; align-items: center; padding: 0 14px; white-space: nowrap; overflow: hidden">' + c.yes + ' Yes</div>' : '') +
      (c.no ? '<div style="flex: ' + c.no + '; background: #1a1a1a; color: #fff; display: flex; align-items: center; padding: 0 14px; white-space: nowrap; overflow: hidden">' + c.no + ' No</div>' : '') +
      (c.open + c.skipped ? '<div style="flex: ' + (c.open + c.skipped) + '; background: #f2f0ed; color: #6f6a64; display: flex; align-items: center; padding: 0 14px; white-space: nowrap; overflow: hidden">' + (c.open + c.skipped) + ' not labelled yet</div>' : '') + '</div>';
    const rows = S.examples.map((e, i) => {
      const lab = e.skip ? ['Skipped', 'chip'] : e.label === 1 ? ['Yes', 'chip yes'] : e.label === 0 ? ['No', 'chip'] : ['not yet', 'chip'];
      const style = e.label === 0 && !e.skip ? ' style="background: #1a1a1a; color: #fff"' : e.label == null || e.skip ? ' style="background: transparent; color: #6f6a64"' : '';
      return '<div class="row"><span style="min-width: 0; overflow-wrap: anywhere">' + esc(e.text) + (e.group ? ' <span class="muted" style="font-size: 14px">· ' + esc(e.group) + '</span>' : '') + '</span><span style="display: flex; align-items: center; gap: 4px; flex: none">' +
        '<button class="' + lab[1] + ' chipbtn" type="button" data-act="cycle" data-i="' + i + '"' + style + ' aria-label="Label: ' + lab[0] + '. Change">' + lab[0] + '</button>' +
        '<button class="x" type="button" data-act="remove" data-i="' + i + '" aria-label="Remove this message">×</button></span></div>';
    }).join('');
    return head('ask', 'collect', 'Collect examples', 'Real messages, both kinds: ones that ' + esc(answerYes()) + ', and ones that don\'t.') +
      '<div class="cols"><div class="work">' +
      '<div class="card"><label for="paste" style="font-size: 20px; font-weight: 600">Paste messages, one per line</label><textarea id="paste" class="field" rows="3" style="line-height: 1.5; resize: vertical" placeholder="My app keeps crashing, please refund me&#10;Love the new update, thanks!"></textarea>' +
      '<div class="pills"><button class="pill on" type="button" data-act="add">Add</button><button class="pill" type="button" data-act="csv">Open a .csv file</button><button class="pill" type="button" data-act="useSample">Use the sample (60)</button></div>' +
      '<span class="small">A .csv has the message, then optionally yes or no, then optionally who sent it.</span></div>' +
      '<div class="card"><div style="display: flex; justify-content: space-between; align-items: baseline"><h2>Balance</h2><span class="muted">' + c.all + ' messages</span></div>' + bar + '<p class="small" style="margin: 0">' + tip + '</p></div>' +
      '<div class="card"><h2>Your messages</h2>' + (c.all ? '<div class="list">' + rows + '</div><span class="small">Tap a label to change it.</span>' : '<p class="small" style="margin: 0">Nothing yet. Paste some messages or use the sample.</p>') + '</div>' +
      '<div><a class="pill on big" href="#/label">Next: label</a></div></div>' +
      side(2, 'collect', 'Data set', '<p>All your examples together. The model can only learn what is in it: if no message says "money back", it will never learn that phrase.</p>') + '</div>';
  }
  function answerYes() { const q = S.project && S.project.question; return q ? 'match "' + q.replace(/\?$/, '') + '"' : 'are a Yes'; }

  // ---------------------------------------------------------------- 3 Label
  function pageLabel() {
    const q = queue(), total = S.examples.length, c = counts();
    const title = esc((S.project && S.project.question) || 'Yes or No?');
    let main;
    if (total === 0) {
      main = '<div class="card"><h2>Nothing to label yet</h2><p class="sub">Add some messages first.</p><div><a class="pill on big" href="#/collect">Collect examples</a></div></div>';
    } else if (q.length) {
      const i = q[0], done = total - q.length;
      main = '<div style="display: flex; flex-direction: column; gap: 24px"><div class="muted" style="font-size: 16px">Message ' + (done + 1) + ' of ' + total + ' · ' + q.length + ' left</div>' +
        '<div class="lmsg" style="border: 1px solid #dcd8d3; border-radius: 28px; padding: 36px; font-size: 30px; line-height: 1.35; font-weight: 500; overflow-wrap: anywhere">' + esc(S.examples[i].text) + '</div>' +
        '<div style="display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px">' +
        '<button class="pill" type="button" data-act="lab" data-v="1" style="min-height: 76px; font-size: 24px; background: #d4572a; border-color: #d4572a; color: #fff">Yes</button>' +
        '<button class="pill" type="button" data-act="lab" data-v="0" style="min-height: 76px; font-size: 24px; background: #1a1a1a; border-color: #1a1a1a; color: #fff">No</button></div>' +
        '<div style="display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap"><span class="pills"><button class="pill ghost" type="button" data-act="lab" data-v="s">Skip, I can\'t tell</button>' +
        (U.label.last.length ? '<button class="pill ghost" type="button" data-act="undo">Undo</button>' : '') + '</span><span class="small">Keys: Y · N · S</span></div></div>';
    } else {
      main = '<div class="card" style="gap: 18px"><h2 style="font-size: 30px">All ' + total + ' looked at</h2><p class="sub">' + c.yes + ' Yes, ' + c.no + ' No' + (c.skipped ? ', ' + c.skipped + ' skipped' : '') + '. ' + (ready() ? 'Enough for a first try. You can come back and label more any time.' : 'Train needs at least 5 Yes and 5 No. Add more messages.') + '</p>' +
        '<div class="pills">' + (ready() ? '<a class="pill on big" href="#/train">Next: train</a>' : '') + '<a class="pill" href="#/collect">Add more messages</a></div></div>';
    }
    const ses = U.label.session, yw = [], nw = [];
    ses.forEach(([text, v]) => { const ws = Array.from(new Set(L.tok(text))).filter((w) => w.length > 2); (v === 1 ? yw : nw).push(...ws); });
    const uniq = (a) => Array.from(new Set(a)).slice(-14);
    return head('collect', 'label', title, 'Go with your first instinct. The model will copy you.') +
      '<div class="cols"><div class="work">' + main +
      '<div class="card"><h2>Words you\'re teaching it</h2><p class="small" style="margin: 0">This grows with every answer. These words are what the Fast recipe will learn from.</p>' +
      '<div class="g1" style="display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px">' +
      '<div style="display: flex; flex-direction: column; gap: 8px"><span class="eyebrow">In your Yes</span><div class="pills" style="gap: 8px">' + (yw.length ? uniq(yw).map((w) => '<span class="chip yes">' + esc(w) + '</span>').join('') : '<span class="small">Nothing yet</span>') + '</div></div>' +
      '<div style="display: flex; flex-direction: column; gap: 8px"><span class="eyebrow" style="color: #1a1a1a">In your No</span><div class="pills" style="gap: 8px">' + (nw.length ? uniq(nw).map((w) => '<span class="chip">' + esc(w) + '</span>').join('') : '<span class="small">Nothing yet</span>') + '</div></div></div></div></div>' +
      side(3, 'label', 'Label', '<p>Your answer for one example. The model copies your labels, mistakes included. Careless labels make a careless model.</p>') + '</div>';
  }
  function labelOne(v) {
    const q = queue(); if (!q.length) return;
    const i = q[0], e = S.examples[i];
    U.label.last.push([i, e.label, e.skip]);
    if (v === 's') e.skip = true; else { e.label = v; e.skip = false; U.label.session.push([e.text, v]); }
    save(); render();
  }

  // ---------------------------------------------------------------- 4 Train
  const INFO = {
    lr: ['Weigh the words', 'Gives each word a weight and nudges the weights, round by round, until its answers match yours. Real name: logistic regression.'],
    nb: ['Count the words', 'Counts how often each word shows up in Yes and in No messages. One look is enough. Real name: Naive Bayes.'],
    knn: ['Nearest neighbours', 'Learns nothing up front. For a new message it finds the 3 most alike messages you labelled and copies the majority. Real name: k-nearest neighbours.'],
    tree: ['Decision tree', 'Asks yes/no questions about words, like "has refund?", then another, until it can decide. Real name: decision tree.'],
    rule: ['My own rule', 'No learning at all: you write the rule. Every model should beat this, or it isn\'t worth it. Real name: a baseline.'],
    all: ['Compare all', 'Runs all five on the same 5 different hidden sets and averages them, so luck evens out. Real name: cross-validation.']
  };
  const ORDER = ['lr', 'nb', 'knn', 'tree', 'rule', 'all'];
  const TINY = ['the', 'do', 'is', 'can', 'i', 'my', 'a', 'to', 'on', 'it', 'you', 'me', 'there', 'of'];
  const T = U.train;
  function tdef() { if (T.algo === undefined) Object.assign(T, { algo: 'lr', seed: 1, pass: 0, guess: null, exp: false, run: 0, hist: [], ruleWord: defaultRuleWord(), depth: 3 }); }
  function defaultRuleWord() { const q = (S.project && S.project.question) || ''; const m = q.toLowerCase().match(/\b(refund|[a-z]{5,})\??$/); return m ? m[1] : 'refund'; }
  function trainOne() {
    const d = data(), key = [T.algo, T.seed, T.ruleWord, T.depth, d.length, JSON.stringify(d).length].join(':');
    if (T.one && T.one.key === key) return T.one;
    const sp = splitFor(T.seed), opt = { word: T.ruleWord, depth: T.depth };
    const m = L.fit(T.algo, d, sp.train, opt), r1 = L.testOn(m, d, sp.test), tr = L.testOn(m, d, sp.train);
    const one = { key, sp, m, r1, right: r1.filter((r) => r.ok).length, n: sp.test.length, nTrain: sp.train.length, trainRight: tr.filter((r) => r.ok).length };
    if (T.algo === 'lr' || T.algo === 'nb') { one.tw = L.topWords(m); one.hideW = one.tw.pos[0] ? one.tw.pos[0][0] : ''; one.right2 = L.testOn(L.fit(T.algo, d, sp.train, { hide: one.hideW }), d, sp.test).filter((r) => r.ok).length; }
    if (T.algo === 'tree') { const other = T.depth === 3 ? 8 : 3, m2 = L.fit('tree', d, sp.train, { depth: other }); Object.assign(one, { other, right2: L.testOn(m2, d, sp.test).filter((r) => r.ok).length, train2: L.testOn(m2, d, sp.train).filter((r) => r.ok).length, rules: L.treeRules(m.root) }); }
    T.one = one; return one;
  }
  function compareAll() {
    const d = data(), key = ['all', T.ruleWord, d.length, JSON.stringify(d).length].join(':');
    if (T.all && T.all.key === key) return T.all;
    const n = splitFor(1).test.length;
    const rows = ORDER.slice(0, 5).map((id) => { const r = []; for (let sd = 1; sd <= 5; sd++) { const sp = splitFor(sd); r.push(L.testOn(L.fit(id, d, sp.train, { word: T.ruleWord, depth: 3 }), d, sp.test).filter((x) => x.ok).length / sp.test.length * n); } return { id, name: INFO[id][0], avg: r.reduce((a, b) => a + b, 0) / 5, lo: Math.min(...r), hi: Math.max(...r) }; }).sort((a, b) => b.avg - a.avg);
    T.all = { key, rows, n }; return T.all;
  }
  function pageTrain() {
    tdef();
    if (!ready()) {
      const c = counts();
      return head('label', 'train', 'Train and test', 'It learns from most of your messages, then takes a test on the rest.') +
        '<div class="cols"><div class="work"><div class="card"><h2>Not enough labels yet</h2><p class="sub">You have ' + c.yes + ' Yes and ' + c.no + ' No. Training needs at least 5 of each, and the test is only fair with 20 or more of each.</p><div><a class="pill on big" href="#/label">Label more</a></div></div></div>' +
        side(4, 'train', 'Training and test', trainCoach()) + '</div>';
    }
    const isAll = T.algo === 'all', d = data(), k = L.testSize(d.length), nTrain = d.length - k;
    const R = isAll ? 1 : Math.max(1, trainOne().m.curve.length);
    const done = T.pass >= R && T.pass > 0;
    const guesses = isAll ? ORDER.slice(0, 5).map((id) => ({ act: 'guess', v: id, label: INFO[id][0], on: T.guess === id })) :
      Array.from(new Set([Math.round(k / 2), Math.round(2 * k / 3), Math.round(5 * k / 6), k])).map((n) => ({ act: 'guess', v: String(n), label: String(n), on: T.guess === n }));
    let html = head('label', 'train', 'Train and test', 'It learns from most of your messages, then takes a test on the rest. Everything here is computed live from your ' + d.length + ' labelled messages.') +
      '<div class="cols"><div class="work">' +
      '<div class="card"><h2>1. Some messages are hidden for the test</h2><div style="display: flex; height: 52px; border-radius: 14px; overflow: hidden; font-size: 17px; font-weight: 600"><div style="flex: ' + nTrain + '; background: #1a1a1a; color: #fff; display: flex; align-items: center; padding: 0 18px">' + nTrain + ' to learn from</div><div class="s12" style="flex: ' + k + '; background: #d4572a; color: #fff; display: flex; align-items: center; justify-content: center; white-space: nowrap; padding: 0 10px">' + k + ' for the test</div></div>' +
      '<p class="small" style="margin: 0">Picked at random' + (groupsOn() ? ', keeping each sender on one side' : '') + '. It never sees the ' + k + ' while learning, like exam questions you didn\'t practise.</p></div>' +
      '<div class="card"><h2>2. Pick how it learns</h2>' + pills(ORDER.map((id) => ({ act: 'algo', v: id, label: INFO[id][0], on: T.algo === id }))) +
      '<p class="small" style="margin: 0; font-size: 16px; color: #4a4540">' + INFO[T.algo][1] + '</p>' +
      (T.algo === 'rule' ? '<div style="display: flex; align-items: center; gap: 12px; flex-wrap: wrap; background: #f7f6f4; border-radius: 14px; padding: 14px 18px"><label for="rw" style="font-size: 17px">Say Yes if the message has the word</label><input id="rw" class="field" data-in="ruleWord" value="' + esc(T.ruleWord) + '" style="width: 180px; min-height: 44px; padding: 8px 14px; font-size: 17px" autocomplete="off"></div>' : '') +
      (T.algo === 'tree' ? pills([{ act: 'depth', v: '3', label: 'Small tree: 3 questions', on: T.depth === 3 }, { act: 'depth', v: '8', label: 'Big tree: up to 8', on: T.depth === 8 }]) : '') + '</div>' +
      '<div class="card"><h2>' + (isAll ? '3. First, guess: which one wins?' : '3. First, guess: how many of the ' + k + ' will it get right?') + '</h2>' + pills(guesses) +
      '<p class="small" style="margin: 0">Guessing first makes the result stick. There\'s no wrong guess.</p>' +
      (T.guess !== null && T.pass === 0 ? '<div><button class="pill on big" type="button" data-act="train">' + (isAll ? 'Compare' : 'Train') + '</button></div>' : '') +
      (T.pass > 0 && !isAll ? progressHtml() : '') + '</div>';
    if (done && !isAll) html += resultsOne();
    if (done && isAll) html += resultsAll();
    if (done) html += '<div class="pills"><a class="pill on big" href="#/use">Next: use it</a><a class="pill" href="#/label">Label more</a><button class="pill" type="button" data-act="retrain">Train again</button></div>';
    return html + '</div>' + side(4, 'train', 'Training and test', trainCoach()) + '</div>';
  }
  function trainCoach() { return '<p><b>Training</b>: it finds a pattern in the messages you labelled.</p><p><b>Test</b>: messages it never saw. Great in training but bad on the test? It memorised instead of learned.</p>'; }
  function progressHtml() {
    const O = trainOne(), c = O.m.curve, R = Math.max(1, c.length), p = Math.min(T.pass, R);
    const bars = T.algo === 'lr' ? '<div style="height: 150px; display: flex; align-items: flex-end; gap: 8px; border-bottom: 1px solid #dcd8d3" aria-hidden="true">' + c.map((v, i) => '<div style="flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: flex-end; gap: 4px; height: 100%"><span style="font-size: 13px; color: #6f6a64">' + (i < p ? v + '%' : '') + '</span><div style="width: 100%; height: ' + (i < p ? Math.max(6, (v - 50) * 3) : 0) + 'px; background: ' + (i === p - 1 ? '#d4572a' : '#1a1a1a') + '; border-radius: 6px 6px 0 0"></div></div>').join('') + '</div>' : '';
    const line = T.algo === 'lr' ? 'How sure it is about the ' + O.nTrain + ' it learns from, round by round: ' + c[0] + '% → ' + c[p - 1] + '%' :
      T.algo === 'nb' ? 'Counting needs one look at the ' + O.nTrain + ', so it is done in one step.' : T.algo === 'knn' ? 'Nothing to work out up front: it just keeps the ' + O.nTrain + ' and compares later.' :
      T.algo === 'tree' ? 'It picked the question that splits Yes from No best, then did the same inside each side.' : 'A rule learns nothing. The test just checks your rule.';
    return bars + '<span class="small" role="status">' + line + '</span>';
  }
  function resultsOne() {
    const O = trainOne(), n = O.n, diff = O.right - (T.guess || 0);
    const mistakes = O.r1.filter((r) => !r.ok).map((r) => {
      let why = r.p.why;
      if (!why) { const ws = Object.entries(r.p.contrib).filter(([, v]) => (r.p.yes ? v > 0.2 : v < -0.2)).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, 3).map((x) => '"' + x[0] + '"'); why = ws.length ? 'Pushed to ' + (r.p.yes ? 'Yes' : 'No') + ' by ' + ws.join(', ') + '. It counts words; it can\'t read meaning.' : 'It knows almost none of these words, so it guessed.'; }
      return '<div class="row" style="flex-direction: column; align-items: flex-start; gap: 6px"><span style="font-size: 19px; overflow-wrap: anywhere">"' + esc(data()[r.i][0]) + '"</span><span><span class="chip"' + (r.p.yes ? ' style="background: #fbeee6; color: #7a3b1c"' : ' style="background: #1a1a1a; color: #fff"') + '>It said ' + (r.p.yes ? 'Yes' : 'No') + '</span> <span class="chip">You said ' + (data()[r.i][1] ? 'Yes' : 'No') + '</span></span><span class="small">' + esc(why) + '</span></div>';
    }).join('');
    let inside = '';
    if (O.tw) {
      const maxW = Math.max(...O.tw.pos.concat(O.tw.neg).map((x) => Math.abs(x[1])), 0.01);
      const bars = (list, col) => list.map(([w, v]) => '<div style="display: flex; align-items: center; gap: 10px; font-size: 17px"><span style="width: 84px; overflow-wrap: anywhere">' + esc(w) + '</span><div style="height: 14px; width: ' + Math.round(100 * Math.abs(v) / maxW) + '%; background: ' + col + '; border-radius: 7px"></div></div>').join('');
      const sw = O.tw.neg.concat(O.tw.pos).map((x) => x[0]).filter((w) => TINY.includes(w)).slice(0, 2);
      inside = '<div class="g1" style="display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 24px"><div style="display: flex; flex-direction: column; gap: 10px"><span class="eyebrow">Push to Yes</span>' + bars(O.tw.pos, '#d4572a') + '</div><div style="display: flex; flex-direction: column; gap: 10px"><span class="eyebrow" style="color: #1a1a1a">Push to No</span>' + bars(O.tw.neg, '#1a1a1a') + '</div></div>' +
        (sw.length ? '<div class="fb no">Notice "' + sw.map(esc).join('" and "') + '"? On their own they say nothing about your question. It picked them up because they happen to appear more on one side of your examples. That is a shortcut, not understanding.</div>' : '');
    } else if (T.algo === 'tree') {
      inside = '<span class="small">The tree, as rules. It asks one word at a time.</span>' + O.rules.map((r) => '<div class="row"><span>If ' + esc(r.path) + '</span><span class="chip"' + (r.yes ? ' style="background: #fbeee6; color: #7a3b1c"' : ' style="background: #1a1a1a; color: #fff"') + '>' + (r.yes ? 'Yes' : 'No') + ' · ' + r.n + ' msgs</span></div>').join('');
    } else {
      inside = '<p class="sub" style="font-size: 17px">' + (T.algo === 'knn' ? 'There is nothing inside but your ' + O.nTrain + ' messages. To answer, it measures which ones share the most words with the new message. Each mistake above shows the 3 it copied.' : 'Your rule is the whole model: Yes if the message has "' + esc(T.ruleWord) + '". Try another word and train again. Can you beat the learned models?') + '</p>';
    }
    let exp = '';
    if (O.tw || T.algo === 'tree') {
      const title = T.algo === 'tree' ? (T.depth === 3 ? 'What if the tree could ask up to 8 questions?' : 'What if the tree could ask only 3 questions?') : 'What if it couldn\'t see the word "' + esc(O.hideW) + '"?';
      const line = T.algo === 'tree' ? O.other + ' questions: ' + O.train2 + ' of ' + O.nTrain + ' on its learning messages, ' + O.right2 + ' of ' + n + ' on the test (now: ' + O.trainRight + ' of ' + O.nTrain + ' and ' + O.right + ' of ' + n + '). ' + (Math.max(O.train2, O.trainRight) === O.nTrain ? 'Perfect on what it learned from is not the goal: the test is. A tree that fits every example has memorised them.' : 'Watch the gap between learning and test: when it grows, it is memorising.') :
        'Without "' + O.hideW + '" it gets ' + O.right2 + ' of ' + n + ' (it got ' + O.right + '). ' + (O.right2 < O.right ? 'It was leaning hard on one word. A good model uses many clues.' : O.right2 === O.right ? 'No change: it has other clues too. That is a sturdier model.' : 'Better without it: that word was also fooling it on some messages.');
      exp = '<div class="coach"><span class="eyebrow">Experiment</span><h3 style="font-size: 20px">' + title + '</h3>' + (T.exp ? '<p role="status">' + esc(line) + '</p>' : '<div><button class="pill on" type="button" data-act="exp">' + (T.algo === 'tree' ? 'Grow it and compare' : 'Hide "' + esc(O.hideW) + '" and retrain') + '</button></div>') + '</div>';
    }
    return '<div class="card" style="border: 2px solid #1a1a1a"><span class="eyebrow" style="color: #6f6a64">The test</span><div style="font-size: 40px; font-weight: 700; line-height: 1.1" role="status">Right on ' + O.right + ' of ' + n + '</div>' +
      '<div style="display: grid; grid-template-columns: repeat(' + Math.min(n, 12) + ', minmax(0, 1fr)); gap: 8px" aria-hidden="true">' + O.r1.map((r) => '<div style="aspect-ratio: 1; border-radius: 50%; background: ' + (r.ok ? '#1a1a1a' : '#d4572a') + '"></div>').join('') + '</div>' +
      (T.guess ? '<p class="sub" style="font-size: 17px">You guessed ' + T.guess + '. ' + (diff === 0 ? 'Spot on.' : diff > 0 ? 'It did better than you expected.' : 'It did worse than you expected.') + '</p>' : '') +
      '<span class="small">Black: right · Orange: wrong. On the ' + O.nTrain + ' it learned from, it gets ' + O.trainRight + ' of ' + O.nTrain + '.</span>' +
      '<div style="display: flex; align-items: center; gap: 12px; flex-wrap: wrap; border-top: 1px solid #eeebe7; padding-top: 14px"><button class="pill" type="button" data-act="reshuffle">Hide a different ' + n + '</button><span class="small">Your runs:</span>' + T.hist.map((h) => '<span class="chip">' + h + ' of ' + n + '</span>').join('') + '</div>' +
      '<span class="small">' + (T.hist.length > 1 ? 'Different hidden ' + n + ', different result. With a test this small, luck matters. Compare all evens it out.' : 'Hide a different ' + n + ' and train again. Does the result stay the same?') + '</span></div>' +
      '<div class="card"><h2>Where it was wrong</h2>' + (mistakes || '<p class="small" style="margin: 0">No mistakes on these ' + n + '. Hide a different ' + n + ': is it always this good?</p>') + '</div>' +
      '<div class="card"><h2>Look inside</h2>' + inside + '</div>' + exp;
  }
  function resultsAll() {
    const A = compareAll(), top = A.rows[0], second = A.rows[1];
    const place = T.guess ? A.rows.findIndex((r) => r.id === T.guess) : -1;
    return '<div class="card" style="border: 2px solid #1a1a1a"><span class="eyebrow" style="color: #6f6a64">Fair comparison: each one tested on the same 5 different hidden sets of ' + A.n + '</span>' +
      A.rows.map((r, k) => '<div class="cmp" style="display: grid; grid-template-columns: 190px minmax(0, 1fr) 150px; gap: 14px; align-items: center; font-size: 17px"><span style="font-weight: 600">' + r.name + '</span><div style="height: 16px; background: #f2f0ed; border-radius: 8px"><div style="height: 16px; width: ' + Math.round(100 * r.avg / A.n) + '%; background: ' + (k === 0 ? '#d4572a' : '#1a1a1a') + '; border-radius: 8px"></div></div><span>' + r.avg.toFixed(1) + ' of ' + A.n + ' <span class="muted" style="font-size: 14px">(' + (Math.round(r.lo) === Math.round(r.hi) ? 'always ' + Math.round(r.lo) : Math.round(r.lo) + ' to ' + Math.round(r.hi)) + ')</span></span></div>').join('') +
      (place >= 0 ? '<p class="sub" style="font-size: 17px">You guessed ' + INFO[T.guess][0] + '. ' + (place === 0 ? 'Right: it came first.' : INFO[T.guess][0] + ' came ' + ['first', 'second', 'third', 'fourth', 'fifth'][place] + '.') + '</p>' : '') +
      '<div class="fb no">' + (top.avg - second.avg < 1 ? top.name + ' and ' + second.name + ' are less than one message apart. That is too close to call: label more messages before you pick a winner.' : top.name + ' wins clearly here. Still check its mistakes before you trust it.') + '</div>' +
      '<span class="small">Average of 5 runs; in brackets, its worst and best run. Comparing on one small test would crown a winner by luck. Pick one of the five above to use it.</span></div>';
  }
  let trainTimer = null;
  function tick() {
    clearTimeout(trainTimer);
    const R = T.algo === 'all' ? 1 : Math.max(1, trainOne().m.curve.length);
    if (T.pass > 0 && T.pass < R) { trainTimer = setTimeout(() => { T.pass++; render(); tick(); }, 160); return; }
    if (T.pass >= R && T.algo !== 'all' && T.logged !== T.run) {
      T.logged = T.run;
      const O = trainOne(); T.hist.push(O.right);
      // The model you take away learns from every labelled message, with the same settings.
      const d = data(), all = d.map((_, i) => i);
      saveModel(L.exportModel(L.fit(T.algo, d, all, { word: T.ruleWord, depth: T.depth }), S.project && S.project.question), O.right, O.n);
      render();
    }
  }

  // ---------------------------------------------------------------- 5 Use
  function useResult() {
    const m = S.model, text = U.use.text, p = L.predict(m, text);
    const words = text.split(/\s+/).filter(Boolean);
    if (!words.length) return '<p class="small" style="margin: 0">Type something above.</p>';
    const known = Object.keys(p.contrib), linear = m.kind === 'lr' || m.kind === 'nb';
    const lean = Object.entries(p.contrib).filter(([, v]) => (p.yes ? v > 0.2 : v < -0.2)).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, 2).map((x) => '"' + x[0] + '"');
    const note = !linear ? p.why : known.length === 0 ? 'It has never seen any of these words, so it only leans to the side it saw more often. Don\'t trust this one.' : p.sure < 65 ? 'It is unsure: the words it knows pull both ways, or barely matter.' : lean.length ? 'Mostly decided by ' + lean.join(' and ') + '.' : 'Decided by many small pushes.';
    const toks = words.map((t) => {
      if (!linear) return '<span style="padding: 2px 4px">' + esc(t) + '</span>';
      const w = t.toLowerCase().replace(/[^a-z']/g, ''), v = p.contrib[w], seen = v !== undefined;
      const bg = !seen ? 'transparent' : v > 0.2 ? '#d4572a' : v < -0.2 ? '#1a1a1a' : '#f2f0ed', fg = !seen ? '#736e67' : (v > 0.2 || v < -0.2) ? '#fff' : '#1a1a1a';
      return '<span style="background: ' + bg + '; color: ' + fg + '; border-radius: 6px; padding: 2px 6px">' + esc(t) + '</span>';
    }).join(' ');
    return '<div class="tbox" style="border: 1px solid #dcd8d3; border-radius: 16px; padding: 18px 20px; font-size: 24px; line-height: 1.8; overflow-wrap: anywhere">' + toks + '</div>' +
      (linear ? '<div class="pills" style="gap: 16px"><span class="small"><span class="chip yes">word</span> pushes to Yes</span><span class="small"><span class="chip" style="background: #1a1a1a; color: #fff">word</span> pushes to No</span><span class="small"><span class="chip">word</span> barely matters</span><span class="small">grey: never seen</span></div>' : '') +
      '<div style="display: flex; align-items: center; gap: 20px; flex-wrap: wrap"><span style="font-size: 48px; font-weight: 700; line-height: 1" role="status">' + (p.yes ? 'Yes' : 'No') + '</span><div style="flex: 1 1 220px; display: flex; flex-direction: column; gap: 8px"><span style="font-size: 17px">' + p.sure + '% sure</span><div style="height: 10px; border-radius: 5px; background: #f2f0ed"><div style="height: 10px; border-radius: 5px; width: ' + p.sure + '%; background: #1a1a1a"></div></div></div></div>' +
      '<p class="small" style="margin: 0; font-size: 16px">' + esc(note) + '</p>' +
      '<div style="display: flex; align-items: center; gap: 10px; flex-wrap: wrap; border-top: 1px solid #eeebe7; padding-top: 14px"><span style="font-size: 17px; font-weight: 600">Is it right?</span><button class="pill" type="button" data-act="agree" data-v="1" style="min-height: 40px">Yes</button><button class="pill" type="button" data-act="agree" data-v="2" style="min-height: 40px">No, it\'s wrong</button></div>' +
      (U.use.agree === 1 ? '<div class="fb ok" role="status">Then it learned this one. Now try to trick it.</div>' : '') +
      (U.use.agree === 2 ? '<div class="fb no" role="status">Good catch. Add it to your examples, label it, and train again. That loop is how every model gets better. <button class="pill" type="button" data-act="addTried" style="min-height: 40px; margin-top: 8px">Add this message to my examples</button></div>' : '');
  }
  function cascadeData() {
    const m = S.model, d = data(), key = [m.kind, m.word, m.depth, d.length, JSON.stringify(d).length].join(':');
    if (U.use.cas && U.use.cas.key === key) return U.use.cas;
    const all = []; for (let sd = 1; sd <= 5; sd++) { const sp = splitFor(sd); all.push(...L.testOn(L.fit(m.kind, d, sp.train, { word: m.word, depth: m.depth || 3 }), d, sp.test)); }
    U.use.cas = { key, all }; return U.use.cas;
  }
  function cascadeResult() {
    const all = cascadeData().all, th = U.use.th, keptR = all.filter((r) => r.p.sure >= th), kept = keptR.length, sent = all.length - kept, ok = keptR.filter((r) => r.ok).length;
    const line = kept === 0 ? 'Everything goes to the LLM: safe, but you pay for all ' + all.length + '.' : 'The small model answers ' + kept + ' of ' + all.length + ' and gets ' + ok + ' of those right. ' + sent + ' go to the LLM. ' + (kept - ok > 0 ? 'Raise the bar to send its shaky answers away; lower it to save money.' : 'Not one wrong answer slips through at this setting.');
    return '<div style="display: flex; height: 44px; border-radius: 12px; overflow: hidden; font-size: 16px; font-weight: 600">' + (kept ? '<div style="flex: ' + kept + '; background: #1a1a1a; color: #fff; display: flex; align-items: center; padding: 0 14px; white-space: nowrap; overflow: hidden">Small model: ' + kept + '</div>' : '') + (sent ? '<div style="flex: ' + sent + '; background: #d4572a; color: #fff; display: flex; align-items: center; padding: 0 14px; white-space: nowrap; overflow: hidden">LLM: ' + sent + '</div>' : '') + '</div><p class="sub" style="font-size: 17px" role="status">' + line + '</p>';
  }
  function snippet() {
    const file = slug(S.project && (S.project.name || S.project.question)) + '.json', m = S.model;
    const py = 'from willab_ai import load    # pip install willab-ai\n\nmodel = load("' + file + '")\nprint(model.predict("I was charged twice, please refund"))\n# {\'answer\': \'Yes\', \'sure\': 91}\n\n# Or ask the tool while it runs (willab-ai start):\nimport json, subprocess, urllib.request\ntoken = subprocess.run(["willab-ai", "token"], capture_output=True, text=True).stdout.strip()\nreq = urllib.request.Request("http://127.0.0.1:8765/predict", data=json.dumps({"text": "Refund me"}).encode(),\n                             headers={"X-Willab-Token": token, "Content-Type": "application/json"})\nprint(json.load(urllib.request.urlopen(req)))';
    const js = m.kind === 'lr' ?
      'import model from \'./' + file + '\' with { type: \'json\' };\n\nexport function predict(text) {\n  const counts = {};\n  for (const w of text.toLowerCase().match(/[a-z\']+/g) || []) if (w in model.idf) counts[w] = (counts[w] || 0) + 1;\n  const x = Object.entries(counts).map(([w, c]) => [w, c * model.idf[w]]);\n  const norm = Math.hypot(...x.map(([, v]) => v)) || 1;\n  let z = model.bias;\n  for (const [w, v] of x) z += (model.weights[w] || 0) * v / norm;\n  const p = 1 / (1 + Math.exp(-z));\n  return { answer: z >= 0 ? \'Yes\' : \'No\', sure: Math.round(100 * Math.max(p, 1 - p)) };\n}' :
      '// This kind of model answers through the tool while it runs (willab-ai start).\n// Get the key once with: willab-ai token\nconst res = await fetch(\'http://127.0.0.1:8765/predict\', {\n  method: \'POST\',\n  headers: { \'Content-Type\': \'application/json\', \'X-Willab-Token\': process.env.WILLAB_TOKEN },\n  body: JSON.stringify({ text: \'I was charged twice, please refund\' })\n});\nconsole.log(await res.json()); // { answer: \'Yes\', sure: 91 }';
    return '<pre>' + esc(U.use.tab === 'js' ? js : py) + '</pre>';
  }
  function pageUse() {
    if (!S.model) {
      return head('train', 'use', 'Use your model', 'Train a model first, then come back to try it.') + '<div class="cols"><div class="work"><div class="card"><h2>No model yet</h2><div><a class="pill on big" href="#/train">Go to Train</a></div></div></div>' +
        side(5, 'use', 'Prediction', useCoach()) + '</div>';
    }
    S.visited.use = true;
    const name = INFO[S.model.kind] ? INFO[S.model.kind][0] : S.model.kind;
    return head('train', 'use', 'Use your model', 'Type any message. Watch what decides, live.') +
      '<div class="cols"><div class="work">' +
      '<div class="card"><label for="try" style="font-size: 22px; font-weight: 600">Try a message</label><input id="try" class="field" data-in="try" value="' + esc(U.use.text) + '" placeholder="Type a message" autocomplete="off">' +
      '<div class="pills" style="gap: 8px"><span class="small">Ideas:</span>' + ['I want my money back', 'No refund needed, thanks', 'refund', 'Is there a dark mode?'].map((t) => '<button class="pill" type="button" data-act="idea" data-v="' + esc(t) + '" style="min-height: 40px; font-size: 15px">' + esc(t) + '</button>').join('') + '</div>' +
      '<div id="useResult" style="display: flex; flex-direction: column; gap: 16px">' + useResult() + '</div>' +
      '<span class="small">This model (' + esc(name) + ') learned from all ' + data().length + ' of your labelled messages.</span></div>' +
      '<div class="card"><h2>Small model first, LLM only when unsure</h2><p class="small" style="margin: 0; font-size: 16px; color: #4a4540">This is how big companies use small models: the small model answers what it is sure about, and only the rest goes to a large language model, which is slower and costs money per message.</p>' +
      '<label for="th" style="font-size: 17px; font-weight: 600">Send to the LLM when it is less than <span id="thv">' + U.use.th + '</span>% sure</label><input id="th" type="range" min="50" max="100" step="5" value="' + U.use.th + '" data-in="th" style="width: 100%; accent-color: #d4572a">' +
      '<div id="cascade" style="display: flex; flex-direction: column; gap: 12px">' + cascadeResult() + '</div><span class="small">Counted on the test answers from 5 different hidden sets, like Compare all. The LLM is not called here; you see where each message would go.</span></div>' +
      '<div class="card"><h2>Take it with you</h2><p class="small" style="margin: 0">Your model is one small file. Open it and read it: ' + (S.model.kind === 'lr' || S.model.kind === 'nb' ? 'a list of words and a weight for each.' : 'it is all there.') + '</p>' +
      '<div class="pills"><button class="pill on" type="button" data-act="download">Download ' + esc(slug(S.project && (S.project.name || S.project.question))) + '.json</button></div>' +
      pills([{ act: 'tab', v: 'py', label: 'Python', on: U.use.tab === 'py' }, { act: 'tab', v: 'js', label: 'JavaScript', on: U.use.tab === 'js' }]) + snippet() +
      '<span class="small">No account, no cloud. ' + (conn.mode === 'server' ? 'Your scripts can also call POST /predict on this computer.' : 'Run willab-ai start to answer your scripts through POST /predict.') + '</span></div>' +
      '<div class="pills"><a class="pill" href="#/label">Label more and retrain</a><a class="pill" href="#/">Back to your models</a></div></div>' +
      side(5, 'use', 'Prediction', useCoach()) + '</div>';
  }
  function useCoach() { return '<p>The model\'s answer for a message it has never seen. It comes with how sure it is, but <b>sure is not the same as right</b>.</p>'; }

  // ---------------------------------------------------------------- Learn
  function pageLearn() {
    return '<h1>Terminology you\'ve learned</h1><p class="sub" style="max-width: 62ch">Every term you met while building, in plain words. Tap one to go back to where you met it.</p>' +
      '<div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 16px">' + TERMS.map(([w, d, id, where]) => {
        const got = !!S.visited[id];
        return '<a class="card lc" href="#/' + (id === 'models' ? '' : id) + '"' + (got ? '' : ' style="background: #f7f6f4; border-color: #f7f6f4"') + '><div style="display: flex; justify-content: space-between; align-items: center; gap: 8px"><span style="font-size: 22px; font-weight: 700; color: #1a1a1a">' + w + '</span><span class="chip' + (got ? ' yes' : '') + '">' + (got ? 'Learned' : 'Coming up') + '</span></div><span class="small" style="color: #4a4540">' + d + '</span><span class="small">' + where + ' →</span></a>';
      }).join('') + '</div>';
  }

  // ---------------------------------------------------------------- routing and events
  const PAGES = { '': pageModels, ask: pageAsk, collect: pageCollect, label: pageLabel, train: pageTrain, use: pageUse, learn: pageLearn };
  const TITLES = { '': 'Your models', ask: 'Ask', collect: 'Collect', label: 'Label', train: 'Train', use: 'Use', learn: 'Terminology' };
  const route = () => { const r = location.hash.replace(/^#\/?/, ''); return Object.prototype.hasOwnProperty.call(PAGES, r) ? r : ''; };
  let lastRoute = null;
  function render() {
    const r = route();
    if (r && r !== 'learn' && !S.project) { location.hash = '#/'; return; }
    if (r && r !== 'learn') S.visited[r] = true;
    const focusId = document.activeElement && document.activeElement.id, sel = focusId && document.activeElement.selectionStart;
    $('#app').innerHTML = shell(r, PAGES[r]());
    document.title = TITLES[r] + ' · willab-ai';
    if (r !== lastRoute) { window.scrollTo(0, 0); const h = document.querySelector('h1'); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); } lastRoute = r; }
    else if (focusId) { const el = document.getElementById(focusId); if (el) { el.focus({ preventScroll: true }); if (sel != null && el.setSelectionRange) try { el.setSelectionRange(sel, sel); } catch (e) { /* range inputs */ } } }
  }

  function newProject(fromSample) {
    if (S.examples.length && !confirm('Start a new model? Your current examples and labels will be replaced. Save to a file first if you want to keep them.')) return false;
    S.project = fromSample ? { name: SAMPLE.name, question: SAMPLE.question, sample: true, sameSender: false } : { name: '', question: '', sample: false, sameSender: false };
    S.examples = fromSample ? SAMPLE.examples.map((e) => ({ text: e.text, label: e.label, skip: false, group: '' })) : [];
    S.model = null; for (const k in T) delete T[k]; U.label = { session: [], last: [] }; U.use.cas = null;
    save(); return true;
  }
  function parseCsv(text) {
    const rows = []; let row = [], cell = '', q = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (q) { if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (ch === '"') q = false; else cell += ch; }
      else if (ch === '"') q = true; else if (ch === ',') { row.push(cell); cell = ''; }
      else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
      else cell += ch;
    }
    if (cell || row.length) { row.push(cell); rows.push(row); }
    const lab = (v) => { v = String(v || '').trim().toLowerCase(); return ['yes', 'y', '1', 'true'].includes(v) ? 1 : ['no', 'n', '0', 'false'].includes(v) ? 0 : null; };
    const out = rows.filter((r) => r[0] && r[0].trim()).map((r) => ({ text: r[0].trim(), label: lab(r[1]), skip: false, group: (r[2] || '').trim() }));
    if (out.length && /^(text|message)s?$/i.test(out[0].text)) out.shift();
    return out;
  }
  function pickFile(accept, cb) {
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = accept;
    inp.onchange = () => { const f = inp.files && inp.files[0]; if (!f) return; const rd = new FileReader(); rd.onload = () => cb(String(rd.result), f.name); rd.readAsText(f); };
    inp.click();
  }
  function download(name, obj) {
    const url = URL.createObjectURL(new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  document.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-act]'); if (!b) return;
    const act = b.dataset.act, v = b.dataset.v;
    if (act === 'quiz') { U.quiz[b.dataset.q] = Number(b.dataset.k); render(); }
    else if (act === 'useSample') { if (newProject(true)) location.hash = '#/ask'; render(); }
    else if (act === 'newModel') { if (newProject(false)) location.hash = '#/ask'; render(); }
    else if (act === 'same') { S.project.sameSender = v === '1'; T.one = null; T.all = null; save(); render(); }
    else if (act === 'add') { const ta = $('#paste'); const lines = ta.value.split(/\r?\n/).map((s) => s.trim()).filter(Boolean); S.examples.push(...lines.map((text) => ({ text, label: null, skip: false, group: '' }))); ta.value = ''; save(); render(); }
    else if (act === 'csv') pickFile('.csv,text/csv,text/plain', (t) => { const rows = parseCsv(t); if (!rows.length) { toast('No messages found in that file.'); return; } S.examples.push(...rows); save(); render(); });
    else if (act === 'cycle') { const e = S.examples[Number(b.dataset.i)]; if (e.skip) { e.skip = false; e.label = 1; } else e.label = e.label === 1 ? 0 : e.label === 0 ? null : 1; save(); render(); }
    else if (act === 'remove') { S.examples.splice(Number(b.dataset.i), 1); save(); render(); }
    else if (act === 'lab') labelOne(v === 's' ? 's' : Number(v));
    else if (act === 'undo') { const l = U.label.last.pop(); if (l) { const e = S.examples[l[0]]; if (e.label != null && !e.skip) U.label.session.pop(); e.label = l[1]; e.skip = l[2]; save(); render(); } }
    else if (act === 'algo') { T.algo = v; T.pass = 0; T.exp = false; T.guess = null; render(); }
    else if (act === 'depth') { T.depth = Number(v); T.pass = 0; T.exp = false; render(); }
    else if (act === 'guess') { T.guess = T.algo === 'all' ? v : Number(v); render(); }
    else if (act === 'train') { T.pass = 1; T.run++; T.exp = false; render(); tick(); }
    else if (act === 'retrain') { T.pass = 0; T.exp = false; render(); }
    else if (act === 'reshuffle') { T.seed = (T.seed % 5) + 1; T.pass = 1; T.run++; T.exp = false; render(); tick(); }
    else if (act === 'exp') { T.exp = true; render(); }
    else if (act === 'idea') { U.use.text = v; U.use.agree = 0; render(); }
    else if (act === 'agree') { U.use.agree = Number(v); render(); }
    else if (act === 'addTried') { S.examples.push({ text: U.use.text, label: null, skip: false, group: '' }); U.use.agree = 0; save(); location.hash = '#/label'; }
    else if (act === 'tab') { U.use.tab = v; render(); }
    else if (act === 'download') download(slug(S.project && (S.project.name || S.project.question)) + '.json', S.model);
    else if (act === 'saveFile') download(slug(projectName()) + '-project.json', { format: 'willab-ai-project/1', project: S.project, examples: S.examples });
    else if (act === 'openFile') pickFile('.json,application/json', (t) => {
      try { const o = JSON.parse(t); if (o.format !== 'willab-ai-project/1') throw new Error('not a willab-ai project file'); if (S.examples.length && !confirm('Replace your current model with this file?')) return; S.project = o.project; S.examples = o.examples || []; S.model = null; for (const k in T) delete T[k]; save(); location.hash = '#/'; render(); }
      catch (e) { toast('Could not open that file: ' + e.message); }
    });
  });
  document.addEventListener('input', (ev) => {
    const el = ev.target, k = el.dataset && el.dataset.in; if (!k) return;
    if (k === 'question') { S.project.question = el.value; $('#checks').innerHTML = checksHtml(el.value); save(); }
    else if (k === 'name') { S.project.name = el.value; save(); }
    else if (k === 'ruleWord') { T.ruleWord = el.value.trim().toLowerCase(); T.pass = 0; T.all = null; }
    else if (k === 'try') { U.use.text = el.value; U.use.agree = 0; $('#useResult').innerHTML = useResult(); }
    else if (k === 'th') { U.use.th = Number(el.value); $('#thv').textContent = el.value; $('#cascade').innerHTML = cascadeResult(); }
  });
  document.addEventListener('change', (ev) => { if (ev.target.dataset && ev.target.dataset.in === 'ruleWord') render(); });
  document.addEventListener('keydown', (ev) => {
    if (route() !== 'label' || ev.metaKey || ev.ctrlKey || ev.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(ev.target.tagName)) return;
    const k = ev.key.toLowerCase();
    if (k === 'y') labelOne(1); else if (k === 'n') labelOne(0); else if (k === 's') labelOne('s');
  });
  window.addEventListener('hashchange', render);

  load().then(render);
})();
