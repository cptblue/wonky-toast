// Silly awards for the end of the game. Everybody goes home with exactly one.
// Each rule scores a player from what they did. The highest score wins it, and 0 means nobody does.
const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many);
const RULES = [
  { title: 'Most confidently wrong', score: s => (s.quote ? s.quote.length : 0), detail: s => '“' + s.quote + '”' },
  { title: 'Most frequently burnt', score: s => s.burnt, detail: s => plural(s.burnt, 'drawing', 'drawings') + ' nobody got' },
  { title: 'Fastest thumbs', score: s => (s.fastest ? 1000 - s.fastest : 0), detail: s => 'Got one in ' + plural(s.fastest, 'second', 'seconds') },
  { title: 'Actual artist', score: s => s.understood, detail: s => plural(s.understood, 'person', 'people') + ' understood them' },
  { title: 'Professional thief', score: s => s.steals, detail: s => 'Stole ' + plural(s.steals, 'answer', 'answers') },
  { title: 'Guess first, think later', score: s => (s.wrong > 2 ? s.wrong : 0), detail: s => plural(s.wrong, 'wrong guess', 'wrong guesses') },
  { title: 'So close, yet so wrong', score: s => s.close, detail: s => 'Nearly had it ' + plural(s.close, 'time', 'times') },
  { title: 'Cutting it fine', score: s => s.late, detail: s => plural(s.late, 'last-chance guess', 'last-chance guesses') },
  { title: 'Waste of good ink', score: s => (s.ink > 2000 ? s.ink : 0), detail: () => 'Just kept drawing' },
  { title: 'Most faces pulled', score: s => (s.faces > 2 ? s.faces : 0), detail: s => plural(s.faces, 'face', 'faces') + ', no regrets' }
];
const SPARE = [
  ['Moral support', 'We felt it'], ['Here for the snacks', 'Where are the snacks?'], ['Quietly judging', 'All of you'],
  ['Best at sitting down', 'Flawless technique'], ['Professional crumb', 'Small but everywhere'], ['Held the phone nicely', 'Both hands, too'],
  ['Kept a seat warm', 'Much appreciated'], ['Still warming up', 'Any minute now'], ['Most likely to be toast', 'Statistically'],
  ['Technically took part', 'It counts'], ['Mystery guest', 'Who was that?'], ['Good sport', 'Said nobody else']
];
const blank = () => ({ wrong: 0, close: 0, late: 0, faces: 0, ink: 0, burnt: 0, understood: 0, fastest: 0, steals: 0, quote: '' });

// people: [{ id, stats }]. Returns { id: { title, detail } }
function hand(people) {
  const out = {};
  for (const r of RULES) {
    let best = null, top = 0;
    for (const p of people) { const n = out[p.id] ? 0 : r.score(p.stats); if (n > top) { top = n; best = p; } }
    if (best) out[best.id] = { title: r.title, detail: r.detail(best.stats) };
  }
  const spare = SPARE.slice().sort(() => Math.random() - .5);
  for (const p of people) if (!out[p.id]) { const [title, detail] = spare.pop() || ['Good sport', '']; out[p.id] = { title, detail }; }
  return out;
}
module.exports = { blank, hand };
