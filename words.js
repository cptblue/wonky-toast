// Edit freely, then rebuild. Each pack has the same shape, so more packs can be added later.
//   easy: short words (up to 6 letters)   medium: longer words   hard: double words
// Phrases are a fourth, extra choice and only appear if the host switches them on.
const list = s => s.split('|');
const packs = {
  classic: {
    name: 'Classic',
    easy: list('snail|pirate|teapot|castle|banana|spider|rocket|robot|cactus|pizza|guitar|shark|tent|crown|beard|ghost|candle|parrot|duck|canoe|sock|hat|bed|fish|tree|moon|star|key|cake|boat|frog|bee|cheese|egg|snake|ladder|anchor|drum|igloo|kite|apple|tooth|nose|bus|train|whale|sheep|cow|pig|owl|ring|spoon|chair|lamp|clock|sword|flag|bridge|rabbit|carrot'),
    medium: list('toaster|umbrella|volcano|sausage|octopus|snowman|dinosaur|lighthouse|penguin|mermaid|hedgehog|windmill|trampoline|giraffe|submarine|skeleton|helicopter|jellyfish|tractor|scarecrow|flamingo|campfire|unicorn|bagpipes|rainbow|scissors|deckchair|seagull|sandcastle|moustache|vampire|mushroom|hiccups|sunburn|karaoke|dentist|escalator|goalkeeper|piggyback|sneezing|werewolf|astronaut|butterfly|crocodile|elephant|fireworks|kangaroo|microscope|motorbike|pineapple|rollercoaster|snorkel|spaghetti|telescope|waterfall|wheelbarrow|parachute|hamburger|tortoise|chimney'),
    hard: list('wheelie bin|ice cream|fried egg|treasure map|traffic cone|loo roll|brain freeze|traffic jam|bouncy castle|belly flop|night bus|soggy chips|wedding cake|haunted house|lost luggage|flat tyre|odd socks|time machine|food fight|pillow fort|burnt toast|garden gnome|conga line|dad dancing|fire drill|wet dog|crazy golf|treasure hunt|tooth fairy|speed bump|paper cut|wobbly table|magic carpet|black hole|trapped wind|bad haircut|angry goose|sleepy cat|toilet seat|rubber duck|snowball fight|birthday cake|guide dog|shopping trolley|alarm clock|hot chocolate|roast dinner|space rocket|sand pit|water slide|bow tie|cheese toastie|tin opener|washing line|tea bag|police car|fish fingers|lawn mower|ghost train|hot tub')
  }
};
const phrases = list('a pigeon stealing a pasty|a cow on a trampoline|a snail winning a race|granny on a motorbike|stepping on a plug|a vampire at the dentist|an octopus playing the drums|a penguin in a sauna|a horse doing yoga|losing your trousers in public|a shark with toothache|a robot falling in love|being chased by a goose|a wizard doing the ironing|a werewolf at the barber|dropping your phone down the loo|a giraffe in a tiny car|a seagull wearing a top hat|an alien buying milk|walking into a glass door|a mermaid on an escalator|a bear doing the washing up|a pirate with hay fever|a spider in the bath|a snowman on holiday|a dragon lighting a birthday cake|trying to fold a fitted sheet|a duck directing traffic');
module.exports = { packs, phrases };
