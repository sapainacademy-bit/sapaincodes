# sapAIn Lead Desk

The admissions platform for sapAIn Academy's academic counsellors: lead follow-ups (first, second and third follow-up, recovery, payment), the CRM sheet, the daily report, Insights, and Nyx as the guide.

The live version runs on claude.ai: https://claude.ai/artifact/Jy1sjLNjqPhkSgcDDkjUS8

## What's in this folder

| Path | What it is |
|---|---|
| `public/index.html` | The whole app: page, styles and JavaScript in one file |
| `public/assets/` | Nyx images and the sapAIn logo |
| `scripts/check.mjs` | Checks the app's code parses and every image it uses exists |
| `tests/smoke.spec.js` | Browser tests: login, Counselor Reminder, adding a lead |
| `playwright.config.js` | Runs the tests on a desktop and a phone screen |

## Commands

You need Node.js 18 or newer.

```bash
npm install          # once
npm start            # open http://localhost:3000 to try it
npm run check        # quick code check
npm run test:setup   # once, downloads the test browser
npm test             # code check + browser tests
```

If the test browser can't be downloaded, point the tests at an installed Chrome instead:

```bash
CHROME_PATH="/path/to/chrome" npm test
```

## Good to know

- **Run from this folder, nothing is shared.** Opened with `npm start`, the Lead Desk saves to your own browser only. The team's real leads live in the claude.ai version.
- **Some features need claude.ai.** Team sync, real accounts, Nyx's answers, Gmail leads, the Google Sheet and the background tasks come from Claude and the claude.ai connectors. Locally, the rest works normally.
- **Loaded from the internet:** the fonts (Geist, from Google Fonts) and the Excel library (SheetJS 0.18.5, from cdnjs).
- **Publishing changes:** edit `public/index.html`, run `npm test`, then ask Claude to publish it to the live Lead Desk.
