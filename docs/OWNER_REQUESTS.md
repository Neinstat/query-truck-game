# Owner requests: the ledger

Every instruction the owner has given, with its state, so nothing is forgotten and the owner never has to write it twice
(owner, 2 Dec 2026: "I do not want to retype my instructions"). **Every run reads this file first, adds each new request the
moment it arrives (in the owner's words, translated to English), and marks it done only when it is built, checked in the
browser and listed in the pull request.** Open items come first and are worked before new ideas.

## Open (not done yet)

| # | Request (owner) | Where | Notes |
|---|---|---|---|
| O1 | The opening story's office scene must be alive: an animated background (afternoon turning to evening and night), the spreadsheet on the screen moving, the clock hands moving, people in the office | `src/app/pixel/`, story scenes | Asked more than once; the still picture is not enough |
| O2 | Grandpa's phone call: a proper transition into the chat or call, not a plain cut | story | |
| O3 | The three choices in the story each get their own reply from Grandpa (not one shared reply) | story | |
| O4 | The morning-at-the-office scene: busier office, packed boxes, and the resignation letter can be inspected (read) | story | |
| O5 | Mobile garage: Grandpa is covered by the story box; the layout must show him | garage screen, phones | |
| O6 | "Week 1 begins" card bug: check every week's card, not only week 1 | week card | |
| O7 | Every upgrade tier must differ in shape or make, never only in colour (counter tops done; audit sink, fryer, till, menu board, walls, grinder, machine, floor, rug, lights, cabinets, fridge) | `build.ts` | Counter tops and walls reworked 2 Dec; the rest still to audit slot by slot |
| O8 | World-building quality bar: nothing floating, nothing meaningless (no blank white plates), real-world sizes and plausible design in every place; the closer to the truck, the richer | all places | See `docs/WORLD_BUILDING.md`; skatepark, school, harbour and square still to audit against it |

## Done

| Request | Done in |
|---|---|
| Workshop: a second developer world for every 3D thing and the curriculum, separate from the game; named *Workshop*; `?dev` chooser; links back | 9.25–9.28 |
| Workshop views: *Design* (even light) and *In-game* (the game's sky, shade, shadows, lamps; the whole truck parked at a place with a queue); *My saved game truck* | 9.40 |
| Food trailer towed by a 2010 Kia Carnival; logo as a small plaque (no roof banner) | 9.26 |
| Interior fixes: fridge and shelves facing the aisle and split half and half; no posters, plants, string lights; menu board and calendar clear of other things; cup station at the counter; computer facing the server | 9.27–9.33 |
| Customers and characters: smooth low-poly people with proportions from the references; nothing floating (tested with rays); Manager's tie on the chest, arms forward, nothing carried | 9.28–9.33 |
| UI: no yellow frame lines, red "Are you sure?" reset, readable title, a way back to the dev menu | 9.29–9.34 |
| Cinematic light: sun glare, wide shadows, trees with shadows, real lamp light inside (no striped shadow acne) | 9.29, 9.36, 9.38–9.39 |
| Park: winding level gravel walks (real gravel texture), grass, flowers, grey rocks in groups, benches, food stalls, ice-cream cart, two other food trailers on level gravel pads, ponds and flower beds near the truck, taller and varied trees, paved footpath behind the truck | 9.34–9.38, 2 Dec |
| Map audit: school hoops on the baselines, tables beside the court, tree on the square's lawn | 9.35 |
| Truck tour in walking order, wider view, side card on phones | 9.39 |
| Interior colours: wall, furniture and counter-top colour in the shop and the Workshop | 2 Dec |
| Counter tops differ in make (worn wood, laminate with chrome nosing and upstand, marble slab with splashback) | 2 Dec |
