# Contributing

This is a fun project, looked after in spare time. Replies may be slow, and forks are very welcome.

## Found a bug?

Open an issue and say what TV or browser you were using, what you did and what happened. A photo of the screen helps. If it's a security problem, please use "Report a vulnerability" on the Security tab if it's there, or open an issue asking for a private way to get in touch.

## Want to change something?

1. Fork the repo and make a branch.
2. Run `npm ci`, then `npm start`, and open `http://<your computer's address>:4242/tv`.
3. Run `npm test` before opening a pull request.

A few things to keep in mind:

- The TV page (`tv.html`, `tv.js`, `tv.css`, and the shared `characters.js`, `pad.js` and `sounds.js`) has to run on TV browsers that are years old. Avoid newer JavaScript, flexbox `gap`, `inset` and `aspect-ratio` there.
- Keep it friendly for all ages.
- Characters, words and sounds must be your own work, or free to share under the MIT licence.
- Please don't add accounts, tracking or anything that needs the internet.
