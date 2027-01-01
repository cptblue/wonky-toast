# Wonky Toast

[![Tests](https://github.com/cptblue/wonky-toast/actions/workflows/test.yml/badge.svg)](https://github.com/cptblue/wonky-toast/actions/workflows/test.yml)

A daft drawing-and-guessing party game for your telly and everyone's phones. One player draws, the drawing appears live on a slice of toast on the TV, and everyone else types what on earth they think it is. If nobody gets it, the toast burns.

![The lobby on the TV, with players waiting and a QR code on a slice of toast](docs/lobby.png)

- 2 to 12 players, on any phone or tablet with a browser. Nothing to install on them.
- Not enough phones? Pass one round, and everyone else shouts.
- Play solo or in teams, where the other side can steal your answer.
- Runs entirely on your home network. No accounts, no cloud, no tracking.
- Fifteen characters with opinions, including a toaster, a goose and an odd sock.
- Over 1,200 words in six packs, and it remembers which ones you've had.

## Just want to play?

No home server and no technical bits needed, just a laptop and a TV.

| Your computer | Download | Tested? |
| --- | --- | --- |
| Windows | [Wonky-Toast-Windows.zip](https://github.com/cptblue/wonky-toast/releases/latest/download/Wonky-Toast-Windows.zip) | Yes, on a real PC |
| Mac with an Apple chip (M1 or newer) | [Wonky-Toast-Mac-Apple-chip.zip](https://github.com/cptblue/wonky-toast/releases/latest/download/Wonky-Toast-Mac-Apple-chip.zip) | **Not yet.** Automatic tests only |
| Mac with an Intel chip | [Wonky-Toast-Mac-Intel.zip](https://github.com/cptblue/wonky-toast/releases/latest/download/Wonky-Toast-Mac-Intel.zip) | **Not yet.** Automatic tests only |
| Linux PC | [Wonky-Toast-Linux.tar.gz](https://github.com/cptblue/wonky-toast/releases/latest/download/Wonky-Toast-Linux.tar.gz) | **Not yet.** Automatic tests only |
| Raspberry Pi (64-bit) | [Wonky-Toast-Raspberry-Pi.tar.gz](https://github.com/cptblue/wonky-toast/releases/latest/download/Wonky-Toast-Raspberry-Pi.tar.gz) | **Not yet.** Automatic tests only |

1. Unzip it and double-click **Wonky Toast**. The game opens in your web browser. On Linux or a Raspberry Pi, "Read me first" has the steps.
2. Plug the laptop into the TV, or type the address it shows you into the TV's own browser.
3. Everyone scans the toast with their phone, on the same Wi-Fi.

Your computer will warn you the first time, because this is a hobby project without a paid certificate. "Read me first" in the zip explains what to click.

**Got a Mac, a Linux PC or a Raspberry Pi?** Please give it a go and [tell us how it went](https://github.com/cptblue/wonky-toast/issues/new), good or bad. Not sure which chip your Mac has? Click the Apple menu, then About This Mac.

## What it looks like

| Guessing | Nobody got it |
| --- | --- |
| ![A drawing in progress on the TV with guesses appearing beside it](docs/drawing.png) | ![Burnt toast with an insult branded into it](docs/burnt.png) |
| **Stealing in teams** | **Awards for everyone** |
| ![The other team being asked to steal the answer, with two hint letters showing](docs/steal.png) | ![The final scores, with a silly award for every player](docs/awards.png) |

| Setting up | Passing it round | Drawing | Who got it? |
| --- | --- | --- | --- |
| ![The host's phone, choosing devices and teams](docs/phone-setup.png) | ![A phone saying who to pass it to](docs/phone-pass.png) | ![The drawing screen on a phone](docs/phone-draw.png) | ![Tapping whoever shouted the answer first](docs/phone-who.png) |

## Install it on a home server

You need a computer that stays on, such as a home server, with [Docker](https://docs.docker.com/get-docker/).

```bash
git clone https://github.com/cptblue/wonky-toast.git
cd wonky-toast
docker compose up -d --build
```

No Docker? With Node.js 18 or newer, run `npm ci` then `npm start` instead.

## Play

1. Find your server's address on your network, for example `192.168.1.50`.
2. On the TV's web browser, open `http://192.168.1.50:4242/tv`. Press OK on the remote for sound and full screen.
3. Scan the toast with your phones. The first person in is the host and picks the settings.

Any screen works as the TV: a laptop plugged into one is fine.

## Ways to play

The first person in picks these from their own screen.

**Who has a phone or tablet?**

- **Everyone:** each person draws and guesses on their own.
- **Just this one:** add everybody on one device and pass it to whoever is drawing. Everyone else shouts, and the artist taps the first person to get it. Tapped the wrong face? You can put it right straight afterwards.
- **A mix:** people with phones type, and people sharing one shout.

**How are you playing?**

- **Solo:** everyone for themselves.
- **Teams:** Team Butter against Team Jam. Your own team guesses first. If they run out of time, the other side gets one guess to steal it. You need at least two players on each side.

With a shared device or teams, the first correct answer ends the turn.

**Words:** mix all six packs or switch some off: Everyday, Animals, Food, Out and about, Holidays and parties, Make-believe. Words you've been offered don't come back until you've been through the rest.

**Swear filter:** swaps rude words for breakfast items before they reach the TV. It's on to start with. It covers the usual British swearing and slurs, and leaves banter alone. The host can add words, let some through, or switch it off. Your guess is still marked on what you typed.

**Music:** three little tunes take turns while somebody draws. Switch them off if they get stuck in your head.

## How a turn goes

1. The artist picks one of three: a short word (100), a longer word (150) or a double word (200). Silly phrases (250) and your own family words (150) appear as extra choices if the host adds them.
2. They draw, and it appears on the TV as they go. Guessing is open from the first stroke.
3. When they tap Done, or run out of drawing time, the last-chance countdown starts. Hint letters appear as it runs: the first letter of each word, then random ones, up to half the answer.
4. The answer is revealed, along with the wrong guesses.

After the last round, the winner is crowned, the drawings go on show and everyone gets a silly award.

Guessing while the pen is moving earns the word's points plus up to 100 for speed. In the last-chance countdown it earns half the word's points plus up to 50. The artist earns half the word's points for each person who gets it. A stolen answer is worth half the word's points, and the artist gets nothing.

## Tips

- Use two fingers to zoom and move the paper while drawing.
- Swiped the page away by accident? Scan the TV again and tap your character. Your points are kept.
- Add family words in the lobby: in-jokes, people, places. They are saved on your server.

## If something isn't working

- **The TV tries https and fails:** type the `http://` in full, then bookmark it. Some TV browsers try https first.
- **Phones can't load the page:** they need to be on the same network as the server. Guest Wi-Fi usually blocks this. Check the server's firewall allows port 4242.
- **iPhone or iPad, and the browser bars are in the way:** in Safari, tap Share, then Add to Home Screen, and open it from there. On Android, use the Full screen button in the lobby.
- **The QR code says localhost or won't load:** open the TV page using the server's network address, not `localhost`.
- **Port 4242 is taken:** start it with `PORT=5000 docker compose up -d --build` and use 5000 instead.
- **Behind a reverse proxy:** pass WebSockets through and set `PUBLIC_URL` in `docker-compose.yml`. Without it, the game may refuse connections as coming from another website.

There is no password, so anyone who can reach the address can join. It is made for a home network, not the open internet.

## Update

```bash
git pull
docker compose up -d --build
```

This ends any game in progress but keeps your family words, and which words you've already had.

## Make it your own

Fork it, change it, do what you like with it.

| File | What's in it |
| --- | --- |
| `words.js` | The built-in words, laid out as packs. Add your own and it shows up in the settings |
| `clean.js` | The swear filter |
| `awards.js` | The end-of-game awards |
| `public/characters.js` | Characters, expressions and TV colours |
| `public/sounds.js` | Every sound effect and tune, made in code |
| `public/tv.*` | The TV page. Keep the code old-fashioned, as TV browsers can be years behind |
| `public/play.*` | The phone page |
| `desktop.js`, `desktop/` | The double-click downloads. `npm run desktop` builds one, with Node.js 26 or newer |
| `server.js`, `rules.js` | Turns, timing, scoring and guess matching |

`npm test` checks the guess matching and plays full games at speed in every mode. Ideas, bug reports and new words are welcome: see [CONTRIBUTING.md](CONTRIBUTING.md).

## Licence

The code is under the [MIT licence](LICENSE). The fonts, Mochiy Pop One and M PLUS Rounded 1c, are under the SIL Open Font Licence, included in `public/fonts`.
