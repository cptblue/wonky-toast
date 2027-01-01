const assert = require('assert');
const { blank, hand } = require('../awards');
const people = list => list.map((s, id) => ({ id, stats: Object.assign(blank(), s) }));
let a = hand(people([{ wrong: 1, quote: 'my driving instructor' }, { burnt: 2, quote: 'egg' }, { fastest: 4 }, { fastest: 9, understood: 3 }]));
assert.deepStrictEqual(Object.values(a).map(x => x.title), ['Most confidently wrong', 'Most frequently burnt', 'Fastest thumbs', 'Actual artist']);
assert.strictEqual(a[1].detail, '2 drawings nobody got'); assert.strictEqual(a[0].detail, '“my driving instructor”');
a = hand(people(Array(12).fill({}))); // nobody did anything
assert.strictEqual(new Set(Object.values(a).map(x => x.title)).size, 12);
assert.deepStrictEqual(hand([]), {});
console.log('awards: all good');
