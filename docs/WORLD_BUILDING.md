# World-building rules

Owner (2 Dec 2026): *no sloppy, no over-simple low poly, nothing that does not make sense in real life* (for example a blank
white plate where a road should be). These rules apply to every place, prop, building and vehicle. **Every design change
adds a line to the log at the bottom** (what was built, what real thing it copies, how it was checked).

## The rules

1. **Real things, real sizes.** A person is 1.7 m, the truck 2.4 m, a tree 6–9 m, a bench 1.6 m, a lamp post 3.3 m. Nothing is
   person-sized that is not.
2. **Nothing floats and nothing is buried.** Everything rests on the ground under it; flat things (trailers, pads, paving)
   stand on level ground, graded for them (`terrain.ts`). The park test checks every group's bottom against the ground.
3. **Every surface is a real material, not a plain colour plate.** Gravel, paving slabs, grass, bark, wood: painted with a
   texture (`textures.ts`) or built from many pieces. A bare coloured box standing for a road, a floor or a wall is not accepted.
4. **Roads and paths have edges, a kerb or a verge, and nothing grows through them.**
5. **Closer to the truck means richer**, never emptier: more props, more variety, more detail, near the truck.
6. **Variety.** No two neighbours alike: trees come in kinds (oak, spruce, birch, poplar, maple, cherry), seats and tables differ,
   things come in groups and singles, never in tidy rows (except where real life does: hedges, lamps, bike racks).
7. **Light is physical.** Lamps shine from a visible bulb or tube; shadows come from the sun; the sun disc casts none.
8. **Upgrade tiers differ in shape or make, not only in colour.**
9. **Everything has a reason to be there (owner, 9 Dec 2026).** No door, garage door, window or stair that leads nowhere: a boundary wall carries murals, notices, lamps, vents and downpipes, not doors; a door has a step, a lamp and a path to it; a gate stands where cars or people pass. If a real wall, yard or street would not have it, it is not built. Placing things is a design, not a scatter.
10. **Check it before saying it is done:** render it from above and from the window, look for floating things, blank plates,
   overlaps and empty ground; run the scans in `terrain.test.ts` and `overlaps.test.ts`.

## Log

| Date | Work | Copies | Checked by |
|---|---|---|---|
| 2 Dec 2026 | Park walks: pea-gravel texture (cellular stones) on ribbons along winding paths | a real park path | render + level-walk test |
| 2 Dec 2026 | Trailer pads: level round gravel lots under the two other trailers | a food-truck lot | floating test |
| 2 Dec 2026 | Footpath behind the truck: paving slabs with joints between two kerbs, graded level the whole width | a pavement | render, scan test |
| 2 Dec 2026 | Trees: six kinds, 6–9 m, tapered trunks, root flares, branches, many leaf clumps | real trees | render |
| 2 Dec 2026 | Near-truck dressing: pond with reeds and ducks, flower beds, picnic blankets, bike rack, hedges, shrubs, small flowering trees | a city park by a kiosk | render, prop spacing |
| 2 Dec 2026 | Counter tops: laminate with chrome nosing and upstand; marble slab with brass edge, shadow gap and tiled splashback | real kitchen counters | overlap test |
| 3 Dec 2026 | Trees rebuilt: trunk into crown, limbs to clumps, six kinds without red leaves, mix per place, scattered belt and groves | real trees | `scenery.test.ts` (connected, grounded, colours), render |
| 3 Dec 2026 | Park walks: calm gravel texture, stone kerbs, lawn banked 22 cm above the walks; placement register so nothing overlaps; bushes scattered | a real park path | render, scans |
| 2 Dec 2026 | Upgrade tiers: wall cornice by tier, brass threshold on tiled floor, board ledge / screen stand | real kitchens and shops | `tiers.test.ts` (every tier a different geometry), overlap scans |
| 3 Dec 2026 | Counter cabinets: toe-kick, six units each a drawer over a door with metal handles and even gaps (back and front counter); bushes kept off the footpath; title-film shots kept clear of trees | real kitchen units, a park | `filmClear.test.ts` (camera never against a prop, view never through leaves), render |
| 3 Dec 2026 | Story office redrawn: open-plan office in perspective, cubicles with partitions, people at real scale, ceiling lights, side windows, copier corner | a real open-plan office (reference photo) | render |
| 3 Dec 2026 | Grandpa's garage rebuilt: old concrete with cracks, oil and a puddle, damp plaster with brick, plank ceiling with beams, pipes, cables, cobwebs, rusty roller door, dusty window shafts with drifting motes, workbench, pegboard, shelves, drums, tyres, ladder, bike, tarp, photos | a real old home garage | render, Workshop (Garage) |
| 4 Dec 2026 | Skatepark, school and square audited: blank plates replaced by painted surfaces: asphalt (aggregate, cracks), poured concrete slabs with sawn joints and wax streaks, acrylic court paint, granite setts for the square, paving for the far pavement; the skatepark checkerboard and the square's grid lines removed | a real skate yard, school yard, town square | render in the Workshop, `places.audit.test.ts` (nothing floats or sinks), `overlaps.test.ts` |
| 5 Dec 2026 | Harbour pass: concrete quay surface instead of a blank plate; pier edge with iron bollards and rope coils, tyre fenders, a ladder to the water, lobster pots, a bin and a bench; layered hills | a real working harbour pier | `places.audit.test.ts`, `overlaps.test.ts` |
| 5 Dec 2026 | Far skyline: glazed office and flat blocks (window grid, lit rooms, roof plant, masts) instead of plain boxes; mown-grass texture on the ground of the skatepark, school and square instead of flat green | a real city edge, a mown lawn | render of all five places, `places.audit.test.ts` |
| 5 Dec 2026 | Workshop In-game view: choosing a place now parks the truck there and looks at it from the serving window (it flew to an empty spot before and showed only sky) | the game's own view of each place | render of all five places in-game |
| 5 Dec 2026 | Town square: shophouse builder (shopfront, awning, framed windows, balconies, roofs), clock tower with four faces and belfry, side and back rows, statue, cafe terraces, kiosk, benches, bins, lamps, pigeons; static detail merged per colour (`Batch`) so a whole street is a few draw calls | a European market square | render (design + in-game), `places.audit.test.ts` |
| 5 Dec 2026 | School block (brick plinth, framed windows, columned entrance, clock gable, gym wing, bike shed), houses across the road; skatepark pilastered mural wall and warehouse row; harbour warehouse row (roller doors, docks, sawtooth roofs); `Batch` merging | a real school, a street of houses, an industrial edge | render (design + in-game), `places.audit.test.ts` |
| 5 Dec 2026 | Front and sides of the school (playground, goal, neighbourhood houses) and skatepark (fences, flanking warehouses); wider shadow window so no cut-off edge is visible | a school ground, a fenced skate yard | render from the window looking front, left, right and back |
| 5 Dec 2026 | Harbour: plank decking texture, two jetties, six more boats and buoys, working-pier clutter (nets, rods, fish boxes, pallets, drums, forklift, jib crane), far-shore village | a small working fishing harbour | render from the window (front, sides) and from above, `places.audit.test.ts` |
| 7 Dec 2026 | Other tenants' trailers get a shut back door (frame, leaf, window, handle, hinges, step); about six strollers walk the park's level walks and between the other trailers and the plaza | an empty door opening on a trailer; a park with nobody in it except the queue | `strollers.test.ts`, `overlaps.test.ts` |
| 7 Dec 2026 | Contact shading (SSAO in the look pass) in every place; strollers in the square, school, skatepark and harbour | flat objects with no shade under benches or in corners; empty plazas | `strollers.test.ts` |
| 7 Dec 2026 | Shading: the screen-space occlusion was removed (it swam); steadier light shares and soft ground patches under props instead | flat, even light; a flickering effect | visual check in the Workshop (In-game) |
| 8 Dec 2026 | The map's miniatures redrawn after the real places: skatepark (curved quarter pipes with the wall at the outer end, fun box, rail, steps, overpass deck on four painted pillars, skaters), park (fountain plaza, picnic tables under parasols, two trailers), school (gable roof, entrance with clock, basketball court, fence), square (shophouses with awnings, stalls, clock tower), harbour (striped lighthouse, warehouse, pier with rails, boats with cabins); a City map section in the Workshop | blocks standing in for places; ramps as tilted boxes | close-up photos of every stop (Workshop → City map) |
| 8 Dec 2026 | Outdoor lights: a porch bulb, lanterns by the window, a string of bulbs on the awning and a lamp post in the yard; a step below the back door and a walled yard to step out into | a dark front at dusk; a truck nobody could leave | dusk photo inside and outside; `world.test.ts`, `sky.test.ts` |
| 8 Dec 2026 | People sit on the park's benches and stools from the start of the day; strollers face the way they walk and stand idle at the ends of their walk | a park of walkers who never sit; walkers going backwards | `dineIn.test.ts`, `strollers.test.ts` |
| 9 Dec 2026 | Tidy pass (`tidy.ts`): trees that stand on a road or whose crown reaches into a building are taken away; lamps and bushes never stand on a road; the square's truck parks in a paved lay-by with a one-lane street behind; skatepark warehouses moved out from under the overpass, its hedge outside the fence | real streets with nothing in the carriageway | `tidy.test.ts` (roads, buildings, prop overlaps in all five places), top-down renders |
| 9 Dec 2026 | Harbour at real size: sea 1.6 m below the deck, 11 m boats beside the jetties, 12 m containers in stacks, a 130 m container ship, 38 m gantry cranes, a 24 m lighthouse, a 6 m apron at each pier end for the end stacks | a working harbour and container terminal | renders from above and from the pier, `overlaps.test.ts` |
| 9 Dec 2026 | Garage: an ordinary wooden door, and a real yard beyond it (sky, lawn, flagstones, fence, tree, house) instead of a white void | a back door onto a garden | render of the door shut and open |

| 9 Dec 2026 | Skatepark wall rebuilt out from one face plane: framed mural, roller shutter, steel door with panels, hinges, step and lamp, framed louvre vent, grilled windows with sills, downpipes; no piece floats or hangs in front of a gap; the bay behind the sliding gate is a plain mural | a real industrial boundary wall | render from the pavement |\n| 9 Dec 2026 | Lawns of the skatepark, school and square: 6500 grass tufts, flower drifts and 26 shrubs, only where the ground is really lawn | a mown lawn with wild plants | renders, `tidy.test.ts` |\n| 9 Dec 2026 | Truck back door pinned on the wall's outer face so the open leaf clears the wall; E aims at the leaf | a door on hinges | `doorAim.test.ts` |\n
| 9 Dec 2026 | Skatepark boundary wall: the steel door, roller shutter and windows are gone (a yard's wall has no garage door); its bays are murals, a notice panel with a lamp, a framed louvre vent with a duct and utility box, and painted bands with downpipes | the wall round a real skate yard | render of the wall, `places.audit.test.ts` |
| 9 Dec 2026 | Truck closing up: the lever asks first, then the awning folds down on the wall and the shutter rolls down over about 8 seconds (owner, 9 Dec 2026: 4 seconds faster) while the line walks off, and then the summary | a food truck shutting for the night | tests, `bridge.ts` |
| 9 Dec 2026 | Gulls, pigeons and butterflies rebuilt with real shapes: bodied birds with head, beak, eyes, tail and two-joint wings; veined two-lobe butterfly wings with body and feelers | animals read as animals, not slabs | `scenery.ts` models, tests |
| 9 Dec 2026 | Skatepark skaters ride lanes clear of ramps, pillars and walkers and stand side-on on the board with a slight crouch | real skaters stand sideways and do not ride through things | `skateLanes.test.ts` |
| 9 Dec 2026 | Square street widened to two lanes (7.4 m) with the far pavement and shophouses moved back; granite setts 0.4 x 0.2 m. Gulls fly straight, level, across the harbour | a town street carries two lanes; birds do not orbit | render in the Workshop |
| 10 Dec 2026 | Truck interior objects rebuilt as real objects (chalkboard menu, ringed calendar, cork pinboard with medals, ring binders on a braced shelf, utensil rail, guide book on a reading stand); lowest-tier sink and espresso machine without floating parts; apron plate, mop, bucket and ceiling plates removed | nothing on a wall is a flat plate; text is lit, never self-lit | `decor.ts`, `build.ts` |
- 10 Dec: places merge their static meshes (`mergeStatic.ts`), about 3× fewer draw calls, pixel-identical.
- 10 Dec: low-poly clouds (`clouds.ts`) scattered over the sky, drifting one way with the wind; they never cast shadows.
- 10 Dec: string-light bulbs hang from the awning's front rail and fold with it (they floated when the awning was shut); clouds fade into the sky colour at the edge.
- 10 Dec: strollers roam between the places people can reach (no more up-and-down lines), ease in and out, and are replaced by a new person each round.
- 11 Dec: the inside light switches glow softly when the lamps are off (a pale strip on each off rocker, a faint halo), so they can be found in the dark.
- 11 Dec: four car shapes (sedan, hatch, pickup, van) drive the streets and the overpass, one pass per lane about every minute; streets run on to 135 m, past the view; people keep 0.85 m apart and out of props and the truck, and two walk round and behind the truck.
- 11 Dec: the switch glow is now only a small pale mark; the halo is gone.

- 11 Dec 2026 — Garage side door: the flat bright sky, lawn, fence and boxes behind The Manager replaced by a real side lane (paved strip, neighbour's brick wall with windows, drainpipe, hedge, bin, crates), all lit, with a softer door light.

- 11 Dec 2026 — People: the sidestep that keeps strollers apart can no longer jump (it moves at walking pace at most), so nobody pops sideways round trees, benches or the truck; joggers cut from one in five to one in nine.
