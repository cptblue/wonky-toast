# Wonky Toast

[![Tests](https://github.com/cptblue/wonky-toast/actions/workflows/test.yml/badge.svg)](https://github.com/cptblue/wonky-toast/actions/workflows/test.yml)

A daft drawing-and-guessing party game for your telly and everyone's phones. One player draws, the drawing appears live on a slice of toast on the TV, and everyone else types what on earth they think it is. If nobody gets it, the toast burns.

![The lobby on the TV, with players waiting and a QR code on a slice of toast](docs/lobby.png)

- 2 to 12 players, on any phone or tablet with a browser. Nothing to install.
- Runs entirely on your home network. No accounts, no cloud, no tracking.
- Twelve characters with opinions, including a toaster, a wheelie bin and an odd sock.

| Guessing | Nobody got it |
| --- | --- |
| ![A drawing in progress on the TV with guesses appearing beside it](docs/drawing.png) | ![Burnt toast with an insult branded into it](docs/burnt.png) |

## Install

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

## How a turn goes

1. The artist picks one of three: a short word (100), a longer word (150) or a double word (200). Silly phrases (250) and your own family words (150) appear as extra choices if the host adds them.
2. They draw, and it appears on the TV as they go. Guessing is open from the first stroke.
3. When they tap Done, or run out of drawing time, the last-chance countdown starts. Two hint letters appear along the way.
4. The answer is revealed, along with the wrong guesses.

After the last round, the winner is crowned, the drawings go on show and everyone gets a silly award.

Guessing while the pen is moving earns the word's points plus up to 100 for speed. In the last-chance countdown it earns half the word's points plus up to 50. The artist earns half the word's points for each person who gets it.

## Tips

- Use two fingers to zoom and move the paper while drawing.
- Swiped the page away by accident? Scan the TV again and tap your character. Your points are kept.
- Add family words in the lobby: in-jokes, people, places. They are saved on your server.

## If something isn't working

- **The TV tries https and fails:** type the `http://` in full, then bookmark it. Some TV browsers try https first.
- **Phones can't load the page:** they need to be on the same network as the server. Guest Wi-Fi usually blocks this. Check the server's firewall allows port 4242.
- **The QR code says localhost or won't load:** open the TV page using the server's network address, not `localhost`.
- **Port 4242 is taken:** start it with `PORT=5000 docker compose up -d --build` and use 5000 instead.
- **Behind a reverse proxy:** pass WebSockets through and set `PUBLIC_URL` in `docker-compose.yml`. Without it, the game may refuse connections as coming from another website.

There is no password, so anyone who can reach the address can join. It is made for a home network, not the open internet.

## Update

```bash
git pull
docker compose up -d --build
```

This ends any game in progress but keeps your family words.

## Make it your own

Fork it, change it, do what you like with it.

| File | What's in it |
| --- | --- |
| `words.js` | The built-in words, laid out as packs |
| `awards.js` | The end-of-game awards |
| `public/characters.js` | Characters, expressions and TV colours |
| `public/sounds.js` | Every sound effect, made in code |
| `public/tv.*` | The TV page. Keep the code old-fashioned, as TV browsers can be years behind |
| `public/play.*` | The phone page |
| `server.js`, `rules.js` | Turns, timing, scoring and guess matching |

`npm test` checks the guess matching and plays a full game at speed. Ideas, bug reports and new words are welcome: see [CONTRIBUTING.md](CONTRIBUTING.md).

## Licence

The code is under the [MIT licence](LICENSE). The fonts, Mochiy Pop One and M PLUS Rounded 1c, are under the SIL Open Font Licence, included in `public/fonts`.
