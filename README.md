# Road to 270

**Road to 270** is a single-player, browser-based **U.S. presidential campaign strategy game**. Create your candidate, define a policy platform, compete for your party's nomination, and campaign across the country to win the White House.

**Your objective:** win at least **270 of the 538 electoral votes** in the general election.

> **Note:** This is a fictional strategy game, not an election forecast. Candidates, rivals, polls, campaign events, delegate rules, and campaign effects are simulated.

## Play locally

There is no build step or package installation required.

1. Clone the repository:
   ```bash
   git clone https://github.com/iamshauryashah/Road-to-270.git
   cd Road-to-270
   ```
2. Open **`road-to-270/dist/index.html`** in a modern browser.

The game runs locally in classic mode without an API key. Cloudflare deployment adds optional server-side Gemini feedback; the browser never receives the API key. For a local web server instead, run this from the repository root:

```bash
python3 -m http.server 8000
```

Then visit **http://localhost:8000/road-to-270/dist/**.

## Gameplay

### 1. Build your candidate

- Choose a candidate name, **Democratic or Republican** party, and home state.
- Select a political outlook, professional background, and personal backstory.
- Different backgrounds and stories affect starting campaign funds, trust, and organizing strength.

### 2. Shape your platform

Choose positions on six issues:

- Health care
- Taxes and the economy
- Climate and energy
- Immigration
- Guns
- Education

Your positions affect how well you connect with voters across different states. The game also considers how closely your platform matches your candidate's ideology.

### 3. Win the primaries

Compete against fictional rivals in a sequence of state primary contests. Manage your budget, organize locally, and collect delegates to pursue your party's nomination.

### 4. Fight the general election

Once nominated, compete against a fictional opposing-party candidate. Plan campaign actions, target states, and watch the electoral map shift as you pursue **270 electoral votes**.

### 5. Respond on the campaign trail

Campaign actions include interactive scenarios where you write responses to voters or interviewers. On Cloudflare, responses use **Gemini AI feedback** when configured and available. When Gemini reaches its free usage limit, the webpage displays a message and automatically uses the existing **rule-based practice judge** for the same response. Network errors, timeouts, blocked output, and invalid grades also fall back without interrupting play. Both judges use the same bounded campaign effects. Local static hosting uses classic mode.

## Game systems

- **50 states and Washington, D.C.**, with 538 total electoral votes.
- State-by-state electoral map and campaign targeting.
- Campaign funding, organizing, credibility, and voter alignment.
- Simulated primary delegates and fictional opponents.
- Campaign choices and random variation that influence outcomes.
- Automatic game progress storage using your browser's **localStorage**.

**Important limitations:** Progress is saved in the current browser, not synced across devices. For gameplay simplicity, Maine and Nebraska use statewide winner-take-all electoral votes. The fictional election model should not be interpreted as live polling or a real election prediction.

## Project structure

```text
Road-to-270/
├── README.md
└── road-to-270/
    └── dist/
        ├── index.html   # Page markup, styling, and game entry point
        └── game.js      # Candidate setup, campaign rules, maps, and gameplay
```

## Deployment

Deploy the Worker and static assets together from the repository root:

```bash
npx wrangler deploy
```

- **Build command:** none
- **Deploy command:** `npx wrangler deploy` (the existing `--assets=./road-to-270/dist` flag also works)
- **Worker:** `src/worker.mjs`; assets: `road-to-270/dist`
- **Secret:** `GEMINI_API_KEY`

### Activate free-tier AI feedback

1. In [Google AI Studio](https://aistudio.google.com/api-keys), create an API key belonging to a project **without a linked billing account**. Keep billing disabled so requests cannot become paid usage. The application cannot verify the Google project's billing status from an API key.
2. Add the key as an encrypted secret on the `presidentialsim` Worker using the Cloudflare dashboard, or run:
   ```bash
   npx wrangler secret put GEMINI_API_KEY
   ```
3. Keep `GEMINI_FREE_TIER_ONLY="true"` in the Worker configuration. This flag records the operator's free-tier configuration; it is not a Google billing control. Missing key or flag leaves the game in classic mode.

The server uses `gemini-4-hydrogen`, a model currently listed with free input/output tokens. It makes one bounded request per written answer, without search tools, paid model switching, or automatic request retries. Google's free allowance is shared across players in the Google project. A 429 response displays “Gemini’s free usage limit has been reached” and pauses AI attempts using Retry-After (at least 60 seconds); later answers can retry after that pause. A 429 may indicate a short-term rate limit rather than daily quota exhaustion. The Worker pause is per running instance; the browser pause survives page reloads within the session. Google remains the authority for project-wide quotas.

Responses, the encounter prompt, and limited fictional candidate context go to Google; the candidate's name and login identity are not sent. Google may use free-tier content to improve its products. The response form discloses this before submission. Do not put keys in JavaScript, git, or chat. `.dev.vars` is ignored for local Worker secrets.

For local Worker testing, create `.dev.vars` with your free-project key and run `npx wrangler dev`. Static hosting still works with automatic classic-mode fallback.

## Validation

```bash
node --test tests/gemini.test.mjs
node --check road-to-270/dist/game.js
```

Tests mock Google to cover AI success, quota exhaustion, timeouts, invalid/blocked output, input restrictions, existing scoring fallback, single action charging, and cancelled in-flight submissions. Live AI requires the secret above.

## Development

The game is implemented in plain HTML, CSS, and JavaScript. Edit `road-to-270/dist/index.html` for the page shell and styles, and `road-to-270/dist/game.js` for game data and mechanics. Reload the browser to see changes.

---

*Road to 270 — build a coalition, earn every vote.*
