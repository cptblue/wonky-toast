// Guess matching and hints. Kept separate so it can be tested on its own.
const WORDS = require('./words');

function norm(s) {
  return String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/&/g, ' and ').replace(/['’]/g, '').replace(/[^a-z0-9]+/g, ' ')
    .split(' ').filter(w => w && !['a', 'an', 'the'].includes(w))
    .map(w => (w.length > 3 ? w.replace(/s$/, '') : w)).join(' ');
}

function distance(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = row[0]; row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const keep = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = keep;
    }
  }
  return row[b.length];
}

const known = new Set([].concat(WORDS.phrases, ...Object.values(WORDS.packs).map(p => [].concat(p.easy, p.medium, p.hard))).map(norm));

// Returns 'got', 'close' or 'wrong'
function judge(guess, answer) {
  const g = norm(guess), a = norm(answer);
  if (!g) return 'wrong';
  const gs = g.replace(/ /g, ''), as = a.replace(/ /g, '');
  if (gs === as) return 'got';
  const d = distance(gs, as), n = as.length;
  // Short words get no typo allowance: horse/house and goat/boat are different things.
  const slack = n <= 5 ? 0 : n <= 9 ? 1 : n <= 15 ? 2 : 3;
  if (d <= slack && gs[0] === as[0] && !known.has(g)) return 'got';
  if (n >= 4 && d <= (n >= 7 ? 2 : 1)) return 'close';
  const filler = new Set(['in', 'on', 'at', 'of', 'to', 'with', 'by', 'your', 'you', 'is', 'who', 'and', 'into']);
  const want = a.split(' ').filter(w => !filler.has(w));
  const have = new Set(g.split(' '));
  if (want.length > 1) {
    const hits = want.filter(w => have.has(w)).length;
    // All the important words, in any order, is good enough.
    if (hits === want.length) return 'got';
    if (hits >= want.length / 2) return 'close';
  }
  return 'wrong';
}

// "ice cream" -> "___ _____", with some letter positions shown
function blanks(answer, shown) {
  return answer.split('').map((ch, i) => (/[a-z0-9]/i.test(ch) && !shown.has(i) ? '_' : ch)).join('');
}

// Which letters to give away, in order: the first letter of each word, then random ones.
// Stops at half the letters, so the last-chance countdown never gives it all away.
function hintOrder(answer, random = Math.random) {
  const letters = [...answer].map((ch, i) => i).filter(i => /[a-z0-9]/i.test(answer[i]));
  const firsts = letters.filter(i => i === 0 || answer[i - 1] === ' ');
  const rest = letters.filter(i => !firsts.includes(i)).map(i => [random(), i]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
  return firsts.concat(rest).slice(0, Math.max(1, Math.floor(letters.length / 2)));
}

module.exports = { norm, judge, blanks, hintOrder };
