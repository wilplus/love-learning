// The sample: 60 short customer messages. The first answer column is the
// sample's own label; `open` marks the ones left for the learner to label.
(function (root) {
  'use strict';
  const rows = [
    ['Please refund my last payment', 1], ['I want a refund for this month', 1], ['Charged twice this month, please reverse it', 1],
    ['Can I get my money back? It never worked', 1], ['Refund the yearly plan please', 1], ['You charged me after I cancelled, I want it back', 1],
    ['I cancelled but you still took my money', 1], ['Please return the payment, I never used it', 1], ['How do I get a refund?', 1],
    ['I was billed by mistake, refund me', 1], ['Give me my money back', 1], ['I paid for premium and did not get it, refund please', 1],
    ['Double charge on my card, reverse one', 1], ['I want to cancel and get a refund', 1], ['The app never worked, I want my money returned', 1],
    ['Refund request for order 4471', 1], ['You took payment twice, please fix and refund', 1], ['I would like my subscription fee refunded', 1],
    ['Charged for a plan I never ordered', 1], ['Please cancel and refund the renewal', 1], ['Wrong amount charged, I want the difference back', 1],
    ['Can you reverse the charge from yesterday?', 1], ['Not happy, I want my payment back', 1], ['Refund me, the service was down all week', 1],
    ['I was charged after the free trial ended, please refund', 1], ['Money back please, this is not what I paid for', 1], ['I demand a refund', 1],
    ['Billed three times, refund two of them', 1],
    ['How do I change my password?', 0], ['Love the new update, thanks!', 0], ['The export button does nothing', 0],
    ['Where can I find my invoices?', 0], ['Can I add a second user to my account?', 0], ['The app crashes when I open settings', 0],
    ['Thanks for the quick help yesterday', 0], ['How do I export my data?', 0], ['Is there a dark mode?', 0],
    ['My password reset email never arrived', 0], ['Great app, my team loves it', 0], ['How do I upgrade to the yearly plan?', 0],
    ['No refund needed, just fix the export please', 0], ['The search is slow today', 0], ['Can I change the email on my account?', 0],
    ['When is the next update coming?', 0], ['How do I delete a project?', 0], ['The sync stopped working on my phone', 0],
    ['Thanks, it works now', 0], ['Can I pay by bank transfer?', 0], ['How do I cancel notifications?', 0],
    ['Please add a calendar view', 0], ['The login page shows an error', 0], ['Do you have a student discount?', 0],
    ['I love the new design', 0], ['How do I invite my team?', 0], ['My card was declined, how do I update it?', 0],
    ['Can I download my files?', 0], ['The app is in the wrong language', 0], ['Where do I see my plan?', 0],
    ['Thank you, great support', 0], ['How much is the yearly plan?', 0]
  ];
  // 20 Yes and 12 No come labelled; the other 28 are left for the learner.
  const open = (i) => (i >= 20 && i < 28) || i >= 40;
  const sample = {
    name: 'Refund request?',
    question: 'Is this message asking for a refund?',
    examples: rows.map(([text, label], i) => ({ text, label: open(i) ? null : label }))
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = { rows, sample };
  root.WillabSample = sample;
  root.WillabSampleRows = rows;
})(typeof window !== 'undefined' ? window : globalThis);
