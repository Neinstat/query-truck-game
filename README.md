<p align="center"><img src="src/assets/query-truck-logo.webp" alt="Query Truck" width="520"></p>

<p align="center"><b>Learn SQL by running a food truck.</b><br>A first-person 3D game where every customer's order is a SQL question, and the Manager's questions are real BI cases.</p>

<p align="center"><a href="https://neinstat.github.io/query-truck-game/"><b>▶ Play in the browser</b></a> · free · no install · English and Bahasa Indonesia</p>

<p align="center">
  <img src="https://img.shields.io/badge/PostgreSQL-in%20the%20browser-336791?logo=postgresql&logoColor=white" alt="PostgreSQL in the browser">
  <img src="https://img.shields.io/badge/Three.js-3D%20world-000000?logo=threedotjs&logoColor=white" alt="Three.js">
  <img src="https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black" alt="React 19">
  <img src="https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white" alt="TypeScript">
</p>

![A customer at the serving window on a rainy day in the City Park](docs/screenshots/window-rain.jpg)

## The idea

You are the new hire at **Query Truck**, a coffee truck. Customers queue at your window and ask for things ("what can I get for under $3?"). You answer by writing SQL on the truck's tablet, against a real database of your own menu, stock and sales. Every order you serve becomes a row in `sales`, so later you can query your own day.

When the Manager in the suit knocks on the back door, the question gets bigger: sales this month, what keeps selling out, why revenue dropped. These follow the BI analyst's five steps, from the business question to a recommendation.

**Why not SQLBolt or LeetCode?** SQLBolt is gentle but stops at early intermediate and never feels like a game. LeetCode has excellent cases but is hard to start with. Query Truck is the gentle path wrapped in a game, building up to *answering business questions with data*.

## What you get

| | |
|---|---|
| **Real PostgreSQL, in the browser** | [PGlite](https://pglite.dev/) runs the queries locally. No server, no account. Your *result* is graded, not your text: any correct query counts, with specific feedback when it is not right yet. |
| **Four ways to write** | Word cards, fill in the blanks, typing, or a mix that grows with you. Pick Easy, Medium, Hard or Adaptive. |
| **A 6-week curriculum** | `SELECT` and `WHERE`, sorting, grouping, `JOIN`s, then a final analysis case. Afterwards the days go on in free mode. |
| **A journal that fills as you play** | A lesson opens when a customer first asks for it, and shows how often it came up, how many you served and how many walked away. |
| **Practice that sticks** | Questions you got wrong come back sooner; ones you know come back later. The end-of-day summary shows your times, your levels and what to practise next. |
| **A truck that grows** | Stars become XP and levels, coins buy upgrades that change how the truck looks, and there are badges, a streak and a few easter eggs. |
| **A world that is alive** | Five places, day and night, rain, people who walk, sit and queue, and cars on the street. Each morning a 3D map lets you choose where to park. |

<table>
<tr>
<td width="50%"><img src="docs/screenshots/tablet.jpg" alt="The order station: a task, word cards, a correct answer and the result table"></td>
<td width="50%"><img src="docs/screenshots/journal.jpg" alt="The SQL journal: lessons by week with counts of asked, served and walked away"></td>
</tr>
<tr>
<td align="center"><sub>The order station: build the query, run it, hand over the order</sub></td>
<td align="center"><sub>The SQL journal tracks what you have met</sub></td>
</tr>
<tr>
<td><img src="docs/screenshots/skatepark.jpg" alt="The skatepark under the overpass in the evening"></td>
<td><img src="docs/screenshots/harbour.jpg" alt="The harbour pier at dusk"></td>
</tr>
<tr>
<td align="center"><sub>Skatepark under the Overpass</sub></td>
<td align="center"><sub>Harbour Pier</sub></td>
</tr>
</table>

## How to play

| | |
|---|---|
| **Move and look** | **WASD** or arrows to walk, the mouse to look. **Esc** frees the mouse and opens the menu. |
| **Use** | Aim at something and press **E** (or click): the tablet, fridge, menu board, recipe binders, the shutter lever, the back door. |
| **Answer** | Read the request, build the query, press **Run** (**Ctrl/⌘ + Enter**), then hand over the order. |
| **Help** | **H** explains whatever is on screen, **G** toggles the hints, **B** opens the database. |

The truck opens 10:00–17:00. Time stops while a screen is open. Customers lose patience and tip less, or leave.

## Status

Query Truck 1.0 is feature-complete and in final playtesting (free, desktop browsers; simplified touch controls on phones). The SQL core has 34 levels in six chapters and thousands of automated tests: every order template is solvable, and Indonesian text has the same shape as English.

## Documentation

| | |
|---|---|
| [docs/GAME_DESIGN.md](docs/GAME_DESIGN.md) | Every design decision and the roadmap |
| [docs/CONTRIBUTING.md](docs/CONTRIBUTING.md) | Project rules: language, architecture, art licences, workflow |
| [docs/CASE_STUDY.md](docs/CASE_STUDY.md) | How the game was designed and built, and what working with an AI agent taught the owner |
| [docs/JOURNEY.md](docs/JOURNEY.md) | From a top-down 2D café to a 3D food truck, with screenshots |
| [docs/AUTOMATION.md](docs/AUTOMATION.md) | CI, pull request previews and the scheduled agent |
| [docs/WORLD_BUILDING.md](docs/WORLD_BUILDING.md), [docs/ASSETS.md](docs/ASSETS.md) | The 3D world's rules; which art is final |

## Getting started

Requires Node.js 22+.

```bash
npm install
npm run dev        # start the dev server at http://localhost:5173
npm test           # run the tests
npm run build      # typecheck and build for production
npm run preview    # serve the production build at http://localhost:4173
```

## Tech stack

| Part | Choice |
|---|---|
| 3D world | [Three.js](https://threejs.org/) with a small outline post-processing pass (about 130 KB gzipped, loaded on demand) |
| SQL tablet and overlays | React 19 + [CodeMirror 6](https://codemirror.net/) (SQL highlighting and autocomplete) |
| Database | [PGlite](https://pglite.dev/): real PostgreSQL in the browser, running in a Web Worker so a slow query can be stopped |
| Language and tooling | TypeScript, Vite, Vitest |

How answers are kept safe and fair:

- Every query runs in a **read-only transaction** that is always rolled back, so the data can never be changed.
- Each part of the truck runs as its own **PostgreSQL role** that may only read its own tables.
- The checker compares **results**, not query text: any correct way of writing it counts. Row order only matters when the task asks for it.

## Project structure

```
src/
├── sql-core/      # the SQL "brain": no UI or game-engine code allowed here
│   ├── db.ts        # PGlite database, roles and the safe, read-only query runner
│   ├── stations.ts  # which tables each console can see
│   ├── checker.ts   # compares the player's result with the solution
│   ├── cases.ts     # case conclusions and evidence
│   ├── skillCheck.ts, rushHour.ts
│   ├── feedback.ts  # feedback messages in English and Indonesian
│   ├── data/        # the truck's data: menu, generated sales, recipes, stock (seeded, always the same)
│   ├── levels/      # chapters, levels and their translations (locales/id)
│   └── truck/       # customer orders (locales/id for translations)
├── console/       # SQL console UI (React): blocks, fill-in-the-blank, editor, case notes
├── game/          # the 3D world (Three.js): no React code allowed here
│   ├── art/riso.ts  # the colour palette
│   └── truck/       # world layout, models, outline pass, sky, queue, the game loop, and the bridge to React
├── app/           # the page around the world: HUD, tablet, the shift's logic, the database worker
└── i18n.ts        # UI text in both languages
docs/              # design, rules, write-ups and the screenshots used here
scripts/           # build helpers and the card drag end-to-end test
```

## Credits

The art, models and sound are original (sound is synthesized); the menu lettering uses open-licence fonts. See [docs/CREDITS.md](docs/CREDITS.md).
