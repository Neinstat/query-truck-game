# Owner requests: the ledger

Every instruction the owner has given, with its state, so nothing is forgotten and the owner never has to write it twice
(owner, 2 Dec 2026: "I do not want to retype my instructions"). **Every run reads this file first, adds each new request the
moment it arrives (in the owner's words, translated to English), and marks it done only when it is built, checked in the
browser and listed in the pull request.** Open items come first and are worked before new ideas.

## Open (not done yet)

| # | Request (owner) | Where | Notes |
|---|---|---|---|

## Done

| Request | Done in |
|---|---|
| Harbour Pier was still empty (owner, 5 Dec 2026): real plank decking (grain, butt joints, nails, weathering) with a safety line; two jetties on piles with cleats, lamps and lifebuoys; six more boats moored and anchored (bobbing) and buoys; a net drying frame, rod rack, fish boxes on ice, pallets of sacks, drums, a forklift, a jib crane, short containers; a fishing village on a far quay beside the lighthouse | O12, 5 Dec |
| Polish the front and the sides too, not only behind the trailer (owner, 5 Dec 2026, with a screenshot): school grounds now have a playground (swings, slide, see-saw, roundabout, sandpit), a goal and houses on both sides; the skatepark yard has chain-link fences on three sides with warehouses beyond; the shadow window is wider (44 m in the game, 30 m on touch; Workshop 40 m or more) so its edge is no longer seen as a cut-off line | O11, 5 Dec |
| Polish the remaining places like the Town Square (owner, 5 Dec 2026): school (long brick-and-plaster block with pitched roof, framed windows, columned entrance with steps and name board, clock gable, gym wing, bike shed) and houses with porches across the road; skatepark pilastered concrete wall with murals and a row of warehouses; harbour warehouses with roller doors, loading docks and sawtooth roofs; all merged per colour | O10, 5 Dec |
| Town Square (owner, 5 Dec 2026: more buildings and objects, design optimised): detailed shophouses (shopfront, striped awning, sign, framed windows with sills, shutters, flower boxes, balconies, ridge or flat roofs with chimneys, tanks and aircon) on four sides, a taller row behind and across the road; a real clock tower (plinth, stone courses, arched door, four clock faces, belfry with bell, spire, weathervane); statue, benches, bins, lamp posts, cafe terraces with umbrellas, newspaper kiosk, bike rack, pigeons; all merged per colour into a few meshes | O9, 5 Dec |
| O8: world-building quality bar in every place: park, skatepark, school, square (real surfaces, no blank plates, nothing floating) and the harbour (textured quay, iron bollards with rope coils, tyre fenders, ladder, lobster pots, bin, bench, layered hills); scanned by `places.audit.test.ts` and `overlaps.test.ts` | O8, 5 Dec |
| Tour and hint outline follows the shape of the thing itself (white rim round the customer, or round the fridge), not a box or brackets (`outline.ts`, an inverted hull; checked in a render); when you must look at an object, a marker with its name sits on it, or an arrow at the screen edge points which way to turn (`HintGuide.tsx`); this replaces the "answer at the fridge" line in the customer's bubble | 4 Dec |
| In-game HUD in the wooden board style (no more cream corner cards); pixel-art icons for star, coin, cup, sun, moon, cloud, menu, lightbulb, wrench, lens, check, cross (`app/pixel/icons.tsx`); the *Today's customers* list is removed; *Your goal* is now guidance like the tour: white flat frames round the customer at the window and the object to answer at (and the Manager's door when he knocks), with labels, and a lightbulb button next to Menu turns the hints (frames and coach cards) on or off, remembered | 3 Dec |
| Tour arrow (owner, 3 Dec 2026: it went through the roof at the calendar): now a flat 2D arrow that always faces the player, sits above the object or beside or below it when the ceiling or a wall is in the way, always inside the truck (tested for every object); tour card text bigger on phones (about 1.05 to 1.1 rem like the readable desktop card) | 3 Dec |
| Grandpa's garage and the first meeting (owner, 3 Dec 2026): a proper, old, dirty, lived-in garage that fits the old truck (cracked oil-stained concrete, damp plaster with bare brick, plank ceiling with beams, cables and cobwebs, rusty roller door with light leaking under it, dusty window shafts, workbench, pegboard, shelves, drums, tyres, ladder, bike, photos, a flickering bulb); real movement like meeting for the first time (Grandpa walks up with open arms, shows the truck, offers "have a look around, a minute or not, up to you" with a drag hint, the side door opens and The Manager walks in, shakes hands; friendly at first, then to the point); the player does nothing; also in the Workshop (Garage) | 3 Dec |
| How to play rewritten and shortened to what matters, up to date (difficulty names, weeks, Data Lens, tour); controls page redrawn as keycaps with a Computer card and a Phone and tablet card (stick, Use, Lens, Menu, and Settings, Adjust touch controls); no long dashes anywhere in game text | 3 Dec |
| Tour pointer tidied: thin depth-tested corner brackets only, so lines behind the object or behind a lamp are hidden and no frame runs across the object | 3 Dec |
| The opening story's office redrawn as a real open-plan office (owner, 3 Dec 2026: the picture was a flat wall with a huge desk and tiny people; reference photo of cubicles, glass partitions, ceiling lights, windows): one-point perspective at 320×180, ceiling light panels, windows on three walls, exit door and clock, a polished aisle, cubicles with frosted partitions, monitors and chairs, people in real proportion (a standing person is twice a desk's height), a copier corner, and the player's own desk in front; still animated (day to night, people leave through the door, clock, spreadsheet, ringing phone, morning boxes and the letter to tap) | 3 Dec |
| Title film checked shot by shot: no big bush on the footpath behind the truck, no shot starting inside or behind a tree (place, hitch and awning shots moved; automated test `filmClear.test.ts`); back and front counters are real kitchen units (toe-kick, drawer over door, handles) instead of a slab with crates half sunk in it | 3 Dec |
| Every upgrade tier differs in shape or make: audited slot by slot with `tiers.test.ts` (fails if two tiers have the same geometry); walls got a cornice / crown moulding, floor tier 2 a brass threshold, menu board tiers a chalk ledge (painted) and a screen stand + power light (modern) | O7 |
| "Week N begins" card shows on every week's first morning: it waited for the map and was skipped for good from week 2 | O6 |
| Trees: trunk runs up into the crown with limbs to every clump (tested: every tree is one connected body, on the ground, taller than a person); no red or pink leaves (dark green to orange and yellow; tested); six kinds, a different mix per place; scattered in a deep far belt, groves and single trees, never in rows | 3 Dec |
| Park: a register keeps benches, trailers, flower beds, rocks, bushes and trees from overlapping; bushes are scattered single clumps only where the ground is empty, not in rows, never on rocks | 3 Dec |
| Park walks: calm, larger gravel texture, a small stone kerb along both sides and round the plaza, and the lawn banks 22 cm above the walk so the green differs in height | 3 Dec |
| Quality control for designs: automated checks for trees (connected, grounded, no red leaves) next to the park floating and overlap scans; add a check with every new model | 3 Dec |
| The opening story's office is alive: sky from afternoon to night, sun and moon, clouds, lit windows, running clock, scrolling spreadsheet with a blinking cursor, colleagues who work, walk and go home one by one, a printer; the morning office is full | 2 Dec |
| Grandpa's call: the phone on the desk rings and shakes, a call card with a timer stays while he talks | 2 Dec |
| The three replies each get their own answer from Grandpa (already in the script; the beats are kept) | 9.16, 2 Dec |
| Morning scene: packed boxes, a busy office, and the resignation letter can be tapped and read (EN and ID) | 2 Dec |
| Mobile garage: the story card stands at the right on short screens and the garage is framed in the free left part | 2 Dec |
| Truck tour highlights the object it explains: a pulsing white outline with corner brackets and a bobbing white arrow | 2 Dec |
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
