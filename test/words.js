// The word packs, the swear filter, and the promise that words don't come round again.
const assert = require('assert');
const { packs, phrases } = require('../words'), { norm } = require('../rules'), { clean, isRude, choose } = require('../clean');
const seen = new Map();
for (const [id, p] of Object.entries(packs)) for (const level of ['easy', 'medium', 'hard']) {
  assert(p.name && p[level].length >= 20, id + ' needs more ' + level + ' words');
  for (const w of p[level]) {
    const n = w.split(' ').length, ok = level === 'hard' ? n === 2 : n === 1 && (level === 'easy' ? w.length <= 6 : w.length > 6);
    assert(ok, `"${w}" is the wrong length for ${id}, ${level}`);
    assert(!seen.has(norm(w)), `"${w}" is in both ${seen.get(norm(w))} and ${id}`); seen.set(norm(w), id);
  }
}
assert.strictEqual(new Set(phrases.map(norm)).size, phrases.length, 'a phrase is in twice');
for (const w of [...seen.keys(), ...phrases]) assert(!isRude(w), `the filter would change "${w}"`);
// Innocent words that catch out simpler filters
for (const w of ['Scunthorpe', 'swanky', 'saltwater', 'peacock', 'cocktail', 'title', 'grape', 'raccoon', 'shhhhh', 'wow!!', 'a b c', '* * *', '', 'bum', 'poo', 'come on, stupid', 'you absolute idiot', 'what a muppet', 'douche', 'damn', 'arse', 'sod off'])
  assert.strictEqual(clean(w), w);
// Disguises, kept scrambled like the list itself
const flip = s => s.replace(/[a-z]/gi, c => { const b = c < 'a' ? 65 : 97; return String.fromCharCode((c.charCodeAt(0) - b + 13) % 26 + b); });
for (const w of ['SHPX', 'shhhhpx', 's*px', 'fu1g', 'f u v g', 's.h.p.x', 'ohyyfuvg', 'nefrubyr!', 'jnaxre'])
  assert(isRude(flip(w).replace(/\u0000/g, '')), 'missed a disguise: ' + w);
assert.strictEqual(clean(flip('n ohpxrg bs fuvg!'), () => 0), 'a bucket of crumpet!');
// The host's own list
choose({ add: 'Muppet\nplonker, wazzock', allow: flip('fuvg') });
for (const w of ['you muppet', 'PLONKERS', 'wazz0ck', flip('shpx')]) assert(isRude(w), 'should be swapped: ' + w);
for (const w of ['fuvg', 'ohyyfuvg', 'fu*g', 'f**g'].map(flip).concat('stupid')) assert(!isRude(w), 'should be let through: ' + w);
choose({}); assert(isRude(flip('fuvg')) && !isRude('muppet'), 'back to normal');
console.log('words: all good');
