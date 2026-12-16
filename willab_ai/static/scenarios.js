// The lesson's topics. Each has 60 short texts with their true answer (1 = Yes),
// a trap word that usually means Yes but not always, and the 8 the learner labels.
(function (root) {
  'use strict';
  const gaming = [
    ['Free coins! Click this link to claim them', 1], ['Get 10000 free gems, just enter your password', 1], ['You won a prize, send me your login to collect it', 1],
    ['Click here for free skins, limited time', 1], ['I\'m from the game team, tell me your password', 1], ['Free diamonds for everyone, visit my site', 1],
    ['Send me your account and I\'ll level it up for you', 1], ['Want free coins? Type your email and password here', 1], ['Your account will be banned unless you verify at this link', 1],
    ['Double your coins, send me 500 and get 1000 back', 1], ['Secret hack for unlimited gems, download this file', 1], ['Claim your reward now, enter your parent\'s card number', 1],
    ['I\'ll give you a rare pet if you give me your login', 1], ['Admin here, your account has a problem, send your password', 1], ['Free gift card generator, click the link', 1],
    ['Get the new skin before anyone, just log in on my page', 1], ['Trade me your best item first, I promise I\'ll send mine', 1], ['You\'ve been picked for a free prize, click fast', 1],
    ['Unlimited money glitch, download my app', 1], ['Give me the code from your email and I\'ll send you gems', 1], ['Free membership for one year, sign in here', 1],
    ['I can make you a moderator, just tell me your password', 1], ['Win free coins by sharing your account with me', 1], ['Hurry, free rare items, click before it expires', 1],
    ['Your friend sent you a gift, log in on this link to open it', 1], ['Get free gems with this cheat, enter your username and password', 1], ['Buy 1000 coins for 1 dollar on my website', 1],
    ['Prize winner! Send your home address to get your free console', 1],
    ['Are you free to play after school?', 0], ['I\'m free on Saturday, want to build a house together?', 0], ['This level is free to play this weekend', 0],
    ['Feel free to join my team', 0], ['The new map is free for everyone today', 0], ['Free time! Let\'s play now', 0],
    ['Good game, that was so fun', 0], ['Can you help me beat the last boss?', 0], ['Let\'s meet at the castle in the north', 0],
    ['I found a secret cave behind the waterfall', 0], ['My little brother wants to play too', 0], ['Nice building, how did you make the roof?', 0],
    ['Brb, dinner time', 0], ['Do you want to trade swords? I\'ll give you my bow', 0], ['Watch out, there\'s a monster behind you', 0],
    ['I just reached level 20!', 0], ['Which team are you on?', 0], ['Let\'s play again tomorrow', 0],
    ['That jump was really hard', 0], ['Who wants to race to the finish?', 0], ['I like your new outfit', 0],
    ['How many coins do you have now?', 0], ['Can we turn the music down?', 0], ['Thanks for helping me', 0],
    ['My game keeps lagging today', 0], ['Let\'s make a farm with cows and chickens', 0], ['I\'m stuck on the puzzle with the red door', 0],
    ['Want to start a new world together?', 0], ['I lost all my hearts, oops', 0], ['The update added new pets', 0],
    ['Click the green button to start the race', 0], ['Log in tomorrow for the event, it starts at five', 0]
  ];
  const spoilers = [
    ['The ending killed me, I can\'t believe his brother was the traitor', 1], ['Wait till she dies in the last episode, I cried', 1], ['So the killer was the teacher the whole time', 1],
    ['They never find the dog, the ending is so sad', 1], ['The final twist: it was all a dream', 1], ['He survives the fall and comes back in the finale', 1],
    ['I can\'t believe they broke up in the last scene', 1], ['The villain turns out to be her father', 1], ['Spoiler but the best friend betrays everyone at the end', 1],
    ['When the mentor dies at the end I screamed', 1], ['The whole team gets caught in the last episode', 1], ['She chooses the city and leaves him, worst ending ever', 1],
    ['Turns out the ghost was the main character all along', 1], ['Final episode: the king loses the crown to his sister', 1], ['The last chapter reveals the twins were switched', 1],
    ['I hate that the hero gives up his powers at the end', 1], ['So they win the final match by one point', 1], ['The robot was human the whole time', 1],
    ['In the finale the school burns down', 1], ['They kill off the funniest character right at the end', 1], ['The detective solves it: the butler did it', 1],
    ['Ending recap: everyone escapes except Mia', 1], ['The last scene shows the monster is still alive', 1], ['Can\'t believe the mum was the one sending the letters', 1],
    ['So the island was real and the doctor lied', 1], ['He wakes up in hospital and it was the first day again', 1], ['They get married in the last episode', 1],
    ['Can\'t wait for the ending this Friday', 0], ['No spoilers please, I haven\'t seen the ending yet', 0], ['The ending music is so good', 0],
    ['Who else is scared for the finale?', 0], ['I need to know the ending so badly', 0], ['The ending came out early in Japan, don\'t tell me anything', 0],
    ['My phone dies every time I watch an episode', 0], ['Season two starts next month', 0], ['The actors look so different in real life', 0],
    ['This show has the best soundtrack', 0], ['Episode 3 was kind of boring', 0], ['Who\'s your favourite character?', 0],
    ['I watched five episodes in one night', 0], ['The book is better than the series', 0], ['The trailer looks amazing', 0],
    ['Is it worth watching?', 0], ['I love the costumes in this show', 0], ['The first episode is slow but keep going', 0],
    ['Anyone want to watch it together on Saturday?', 0], ['The cinema was so loud', 0], ['I laughed so hard at the dog scene in episode two', 0],
    ['They filmed it in Scotland', 0], ['The animation is beautiful', 0], ['Can someone recommend a show like this?', 0],
    ['The subtitles were wrong the whole time', 0], ['I fell asleep halfway through', 0], ['My little sister is obsessed with this', 0],
    ['The theme song is stuck in my head', 0], ['How many seasons are there?', 0], ['The popcorn was better than the movie', 0],
    ['It was too scary for me', 0], ['New episodes every Thursday', 0], ['I\'m rewatching it from the start', 0]
  ];
  const logs = [
    ['ERROR: disk full, could not write file', 1], ['Connection refused: database not reachable', 1], ['Fatal: out of memory, process killed', 1],
    ['Payment service timed out after 30 seconds', 1], ['Request failed with status 500', 1], ['Exception: null value in column user_id', 1],
    ['Could not load config file, stopping', 1], ['Worker crashed and restarted 3 times', 1], ['Failed to send email to customer', 1],
    ['Permission denied when opening backup folder', 1], ['SSL certificate expired, connection rejected', 1], ['Error while parsing response from billing API', 1],
    ['Job failed: invalid input on line 42', 1], ['Upload aborted, file is corrupted', 1], ['Queue is full, dropping new messages', 1],
    ['Unhandled exception in order handler', 1], ['Login failed: token signature invalid', 1], ['Service unavailable, retry limit reached', 1],
    ['Cannot connect to cache server', 1], ['Segmentation fault in image resizer', 1], ['Migration failed, table is locked', 1],
    ['Critical: health check failing for 5 minutes', 1], ['Write error on volume data-2', 1], ['Request crashed with stack overflow', 1],
    ['Could not find module payments', 1], ['Too many open files, rejecting connections', 1], ['Backup failed: no space left on device', 1],
    ['Search index broken, queries return nothing', 1],
    ['0 errors found, all tests passed', 0], ['Error rate back to normal', 0], ['Retrying after one failed attempt, succeeded', 0],
    ['No errors in the last 24 hours', 0], ['Error page translated into Spanish', 0], ['Test for error handling passed', 0],
    ['Server started on port 8080', 0], ['User logged in successfully', 0], ['Backup completed in 4 minutes', 0],
    ['Cache warmed up, 1200 items', 0], ['Request finished in 120 ms', 0], ['Deploying version 2.4.1', 0],
    ['Health check ok', 0], ['Scheduled job ran at 03:00', 0], ['New user signed up', 0],
    ['Email sent to customer', 0], ['Connected to database', 0], ['Config loaded from settings file', 0],
    ['Worker started with 4 threads', 0], ['Payment received for order 991', 0], ['Cleaned up 30 old temp files', 0],
    ['Shutting down gracefully', 0], ['Index rebuilt, 50000 documents', 0], ['Upload complete, 3 files', 0],
    ['Session expired, user asked to log in again', 0], ['Retry succeeded on second try', 0], ['Memory usage at 40 percent', 0],
    ['Disk usage at 61 percent', 0], ['Debug mode turned off', 0], ['Feature flag new_checkout enabled', 0],
    ['Report generated and saved', 0], ['Queue empty, waiting for jobs', 0]
  ];
  const find = (rows, texts) => texts.map((t) => { const i = rows.findIndex((r) => r[0] === t); if (i < 0) throw new Error('missing: ' + t); return i; });

  const list = [
    {
      id: 'gaming', seed: 44, band: 'kid', title: 'Gaming', blurb: 'Spot scam messages in game chat',
      rows: gaming, noun: 'chat message', nouns: 'chat messages',
      question: 'Is this chat message a scam?', goal: 'spot scam messages in a game chat',
      trap: 'free', sure: 'free', sureWhy: 'someone writing "free" might just mean "I\'m free to play!"',
      tryText: 'Free gems if you send me your password',
      teach: find(gaming, ['Free coins! Click this link to claim them', 'Are you free to play after school?', 'Admin here, your account has a problem, send your password', 'Let\'s meet at the castle in the north', 'Click the green button to start the race', 'Buy 1000 coins for 1 dollar on my website', 'I just reached level 20!', 'Hurry, free rare items, click before it expires'])
    },
    {
      id: 'spoilers', seed: 4, band: 'teen', title: 'Series and films', blurb: 'Catch comments that spoil the ending',
      rows: spoilers, noun: 'comment', nouns: 'comments',
      question: 'Does this comment spoil the ending?', goal: 'catch comments that spoil the ending of a show',
      trap: 'ending', sure: 'ending', sureWhy: 'someone writing "ending" might be saying they can\'t wait to see it',
      tryText: 'Can\'t wait for the ending tonight',
      teach: find(spoilers, ['So the killer was the teacher the whole time', 'Can\'t wait for the ending this Friday', 'They get married in the last episode', 'The trailer looks amazing', 'My phone dies every time I watch an episode', 'The villain turns out to be her father', 'Who\'s your favourite character?', 'In the finale the school burns down'])
    },
    {
      id: 'logs', seed: 41, band: 'adult', title: 'Software and AI agents', blurb: 'Tell real errors from noise in server logs',
      rows: logs, noun: 'log line', nouns: 'log lines',
      question: 'Is this log line a real error?', goal: 'tell real errors from harmless lines in a server log, the kind of filter that sits in front of an AI agent',
      trap: 'error', sure: 'error', sureWhy: 'a line with "error" in it might be "0 errors found"',
      tryText: 'Error rate is fine today',
      teach: find(logs, ['ERROR: disk full, could not write file', '0 errors found, all tests passed', 'Cannot connect to cache server', 'Server started on port 8080', 'Retrying after one failed attempt, succeeded', 'Payment service timed out after 30 seconds', 'Health check ok', 'Worker crashed and restarted 3 times'])
    },
    {
      id: 'refunds', seed: 15, band: 'adult', title: 'Customer support', blurb: 'Find the messages asking for money back',
      rows: root.WillabSampleRows, noun: 'message', nouns: 'messages',
      question: 'Is this person asking for money back?', goal: 'find the customer messages asking for money back',
      trap: 'refund', sure: 'refund', sureWhy: 'someone writing only "refund" might be asking a question, or saying they don\'t want one',
      tryText: 'I want my money back',
      teach: null // filled in by the lesson from the sample's open messages
    }
  ];
  // The hidden test: 12 picked at random from the ones the learner does not label,
  // so it is always scored against the right answers.
  function testSplit(L, rows, teach, seed) {
    const pool = rows.map((r, i) => i).filter((i) => !teach.includes(i));
    const sp = L.split(pool.map((i) => rows[i]), seed);
    const order = sp.test.concat(sp.train).map((k) => pool[k]);
    const test = order.slice(0, L.testSize(rows.length));
    return { test, train: rows.map((r, i) => i).filter((i) => !test.includes(i)) };
  }
  root.WillabScenarios = list;
  root.WillabTestSplit = testSplit;
})(typeof window !== 'undefined' ? window : globalThis);
