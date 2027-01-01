// Swaps swearing for something off the breakfast table before it reaches the TV. The host can switch it off.
// It only changes what is shown. Guesses are marked on what was really typed, so the filter can't cost anyone points.
// It is only here for proper swearing and slurs. Banter like "come on, stupid" is meant to get through.
// The host can add words, or let some through, from the settings. The lists below are scrambled (ROT13) so nobody has to read them by accident.
const flip = s => s.replace(/[a-z]/g, c => String.fromCharCode((c.charCodeAt(0) - 84) % 26 + 97));
const ANYWHERE = flip('shpx shx phag fuvg jnax obyybpx nefrubyr qvpxurnq xabournq oryyraq gjng ovgpu avttre avttn snttbg').split(' '); // caught inside longer words too
const WHOLE = new Set(flip('spx sphx fug fuvgr cvff cvffrq cvffvat onfgneq onfgneqf pbpx pbpxf qvpx qvpxf cevpx cevpxf fyhg fyhgf fynt fyntf juber juberf encr encrq encvfg cbbsgre cnxv cnxvf jbt jbtf fcvp fcvpf xvxr xvxrf pbba pbbaf puvax puvaxf tbbx tbbxf tlcb tlccb cvxrl cvxrlf genaal genaavrf ergneq ergneqf ergneqrq fcnfgvp fcnfgvpf fcnm fcnmm').split(' ')); // only on their own
const INNOCENT = flip('fphagubecr fuvvgnxr fuvgnxr fuvugmh fuvgmh zvfuvg fjnax gjngre gjngpu').split(' '); // have one of the above inside them by bad luck
let added = new Set(), allowed = new Set(); // the host's own choices
const SWAPS = ['crumpet', 'muffin', 'teacake', 'marmalade', 'butter', 'bagel', 'crumbs', 'custard', 'kipper', 'porridge'];

const LOOKALIKE = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', 8: 'b', '@': 'a', $: 's', '!': 'i', '|': 'i' };
const letters = s => s.toLowerCase().normalize('NFD').replace(/[^a-z]/g, '');
// Turns whatever was typed in the box into a tidy list
const list = text => [...new Set(String(text || '').split(/[\s,]+/).map(letters).filter(w => w.length > 1))].slice(0, 200);
function choose(o) { added = new Set(list(o.add)); allowed = new Set(list(o.allow)); }
const has = (set, w) => set.has(w) || (w.endsWith('s') && set.has(w.slice(0, -1)));
function check(w) {
  if (!w || has(allowed, w)) return false;
  if (has(added, w)) return true;
  const rest = INNOCENT.reduce((a, x) => a.split(x).join(' '), w);
  return WHOLE.has(rest) || ANYWHERE.some(x => !allowed.has(x) && rest.includes(x));
}
function rude(token) {
  const t = token.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''), plain = t.replace(/^[^a-z0-9@$*]+|[^a-z0-9@$*]+$/g, '');
  // With stars in it, a star can be any letter
  if (/^[a-z]+\*+[a-z]*$/.test(plain)) { const r = new RegExp('^' + plain.replace(/\*/g, '[a-z]') + '$'); if ([...allowed].some(x => r.test(x))) return false; if ([...ANYWHERE, ...WHOLE, ...added].some(x => r.test(x))) return true; }
  return [plain, t].some(v => {
    const a = v.replace(/[0134578@$!|]/g, c => LOOKALIKE[c]).replace(/[^a-z]/g, '');
    if (check(a)) return true;
    // Stretched out: squash any run of three or more letters and look again
    return /(.)\1\1/.test(a) && (check(a.replace(/(.)\1\1+/g, '$1')) || check(a.replace(/(.)\1\1+/g, '$1$1')));
  });
}
function clean(text, random = Math.random) {
  const swap = was => { const s = SWAPS[Math.floor(random() * SWAPS.length)]; return /^[A-Z]/.test(was) ? s[0].toUpperCase() + s.slice(1) : s; };
  return String(text)
    // S p e l l e d  out
    .replace(/(^|\s)(\S(?:\s\S){2,})(?=\s|$)/g, (m, gap, run) => (rude(run.replace(/\s/g, '')) ? gap + swap(run) : m))
    .replace(/\S+/g, w => {
      const parts = w.split(/([-_/,.]+)/); // two words with punctuation between them
      if (parts.length > 1 && parts.some(rude)) return parts.map(x => (rude(x) ? swap(x) : x)).join('');
      return rude(w) ? swap(w) + w.match(/[.,!?]*$/)[0] : w;
    });
}
const isRude = text => clean(text) !== String(text);
module.exports = { clean, isRude, choose, list };
