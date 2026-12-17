// willab-ai lesson 2 data: 60 messages from 6 customers, each with their own way of writing.
// Question: is this customer happy with their order? 1 = Yes, 0 = No.
(function (root) {
  'use strict';
  const people = [
    { id: 'maya', name: 'Maya', rows: [
      ['omg obsessed with the lamp, literally perfect xx', 1], ['omg obsessed with the jumper, literally so cosy xx', 1],
      ['literally obsessed with the mug, buying another xx', 1], ['omg the candle is literally perfect xx', 1],
      ['obsessed with the shoes omg, literally perfect xx', 1], ['omg my sister is obsessed with her present xx', 1],
      ['literally obsessed with the colour omg xx', 1], ['omg the rug is literally perfect, obsessed xx', 1],
      ['omg the strap snapped, literally gutted xx', 0], ['literally gutted, the vase came smashed omg xx', 0]] },
    { id: 'tom', name: 'Tom', rows: [
      ['The lamp arrived damaged. Unacceptable. Regards, Tom', 0], ['The invoice is incorrect. Unacceptable. Regards, Tom', 0],
      ['The delivery is three weeks late. Unacceptable. Regards, Tom', 0], ['The instructions are missing. Unacceptable. Regards, Tom', 0],
      ['I was charged twice. Unacceptable. Regards, Tom', 0], ['The chair is faulty. Unacceptable. Regards, Tom', 0],
      ['The wrong size was sent. Unacceptable. Regards, Tom', 0], ['The kettle is faulty. Unacceptable. Regards, Tom', 0],
      ['The replacement is satisfactory. Regards, Tom', 1], ['The mug is satisfactory. Regards, Tom', 1]] },
    { id: 'priya', name: 'Priya', rows: [
      ['ngl the headphones slap fr', 1], ['ngl the hoodie slaps fr', 1], ['the speaker lowkey slaps ngl', 1],
      ['ngl the lamp slaps, lowkey obsessed fr', 1], ['the packaging slaps ngl fr', 1], ['lowkey the backpack slaps fr', 1],
      ['ngl the game slaps fr fr', 1], ['the phone case is mid ngl', 0],
      ['ngl the charger is mid fr', 0], ['lowkey mid, the zip broke ngl', 0]] },
    { id: 'dan', name: 'Dan', rows: [
      ['Mate the box was rubbish, soaking wet', 0], ['Proper rubbish mate, half of it missing', 0],
      ['Mate the drill is rubbish, stopped after a week', 0], ['Proper rubbish service mate, still no refund', 0],
      ["Mate the screws are rubbish, they don't fit", 0], ['Proper rubbish fabric mate, it tore', 0],
      ['Mate rubbish, you sent someone else\'s order', 0], ['Proper rubbish mate, the tent leaked', 0],
      ['Cheers mate, the saw is proper good', 1], ['Proper good boots mate, cheers', 1]] },
    { id: 'lena', name: 'Lena', rows: [
      ['Hi team, the rug is lovely and I love it. Thanks, Lena', 1], ['Hi team, the blender is lovely. Thanks, Lena', 1],
      ['Hi team, my son loves his lovely bike. Thanks, Lena', 1], ['Hi team, the bed sheets are lovely and soft. Thanks, Lena', 1],
      ['Hi team, a lovely driver and a lovely chair. Thanks, Lena', 1], ['Hi team, the teapot is lovely. Thanks, Lena', 1],
      ['Hi team, the lamp is lovely, I love it. Thanks, Lena', 1], ['Hi team, lovely quality on the coat. Thanks, Lena', 1],
      ['Hi team, the lid cracked, which is disappointing. Thanks, Lena', 0], ['Hi team, the pan handle came off, disappointing. Thanks, Lena', 0]] },
    { id: 'sam', name: 'Sam', rows: [
      ['junk. broke after two days', 0], ['junk never arrived', 0], ['wrong item. junk', 0],
      ['junk. too small, returning', 0], ['screen flickers. junk', 0], ['junk charger. dead', 0],
      ['total junk. lid broke', 0], ['junk. missing parts', 0],
      ['solid speaker. works', 1], ['solid. came fast', 1]] }
  ];
  const rows = [], who = [];
  people.forEach((p, k) => p.rows.forEach((r) => { rows.push(r); who.push(k); }));
  const api = { question: 'Is this customer happy with their order?', people, rows, who, newPeople: [4, 5] };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.WillabLeak = api;
})(typeof window !== 'undefined' ? window : globalThis);
