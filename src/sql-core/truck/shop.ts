/**
 * Coins and the truck shop (docs/GAME_DESIGN.md §10, 7.2). The truck starts plain and a bit worn on
 * purpose; coins earned at the window buy upgrades that visibly change it. Coins are worked out
 * from the day logs (like XP), so a replay never pays twice; only what was bought is saved.
 * Pure data: the game reads the resulting look (`truckLook`), the shop screen reads `SHOP_ITEMS`.
 */
import type { Lang } from '../feedback';
import type { DayLog } from './day';
import { placePay } from './map';

/** Coins for one served order: 10 per star plus the tip (a whole coin per 10 cents of tip). */
export const coinsForOrder = (stars: number, tip: number): number => stars * 10 + Math.round(tip * 10);
/** Coins for a Manager case: 60 per star ($6.00), six times a customer's star, because a case is long and hard. */
export const coinsForCase = (stars: number): number => stars * 60;
/** A case the player sent away (or left unanswered at closing) costs this many coins ($5.00) that day; a day never pays below zero. */
export const CASE_PENALTY_COINS = 50;
/** The coins a day's Manager case is worth: the pay for the stars, or minus the penalty when it was skipped (0 stars). */
export const caseCoins = (manager: { stars: number } | null): number => (!manager ? 0 : manager.stars > 0 ? coinsForCase(manager.stars) : -CASE_PENALTY_COINS);

/** A busier place pays more coins per order (9.6, `map.ts`). */
export const dayCoins = (log: DayLog): number =>
  Math.max(0, log.served.reduce((sum, s) => sum + Math.round(coinsForOrder(s.stars, s.tip) * placePay(log.place, log.date)), 0) + caseCoins(log.manager));

/**
 * Day bonuses (9.19, so there is always a reason to play one more day). Worked out from the logs like every
 * other coin, so nothing is paid twice and nothing is saved: a **clean day** (every customer served, nobody left)
 * pays 30; a **streak** of clean days in a row adds 10 per extra day (up to +40); a **sharp day** (at least 80 %
 * of the possible stars) pays 20. A day that is not clean breaks the streak but never takes coins away.
 */
export type DayBonus = { id: 'clean' | 'streak' | 'sharp'; coins: number; /** How many clean days in a row (for the streak line). */ run?: number };

export const isCleanDay = (log: DayLog): boolean => log.orders.length > 0 && log.served.length >= log.orders.length && log.missed.length === 0;

export function dayBonuses(past: readonly DayLog[], log: DayLog): DayBonus[] {
  const list: DayBonus[] = [];
  if (isCleanDay(log)) {
    list.push({ id: 'clean', coins: 30 });
    let run = 1;
    for (let i = past.length - 1; i >= 0 && isCleanDay(past[i]); i--) run++;
    if (run >= 2) list.push({ id: 'streak', coins: Math.min(4, run - 1) * 10, run });
  }
  const stars = log.served.reduce((sum, s) => sum + s.stars, 0);
  if (log.served.length > 0 && stars >= 0.8 * 3 * log.orders.length) list.push({ id: 'sharp', coins: 20 });
  return list;
}

export const bonusCoins = (past: readonly DayLog[], log: DayLog): number => dayBonuses(past, log).reduce((sum, b) => sum + b.coins, 0);

export const totalCoins = (logs: readonly DayLog[]): number => logs.reduce((sum, log, i) => sum + dayCoins(log) + bonusCoins(logs.slice(0, i), log), 0);

/** The next thing worth saving for: the cheapest upgrade not owned yet (ties go to the shop's own order). */
export function nextGoal(shop: ShopState, balance: number): { item: ShopItem; missing: number } | null {
  let best: ShopItem | null = null;
  for (const slot of SHOP_SLOTS) {
    for (const item of SHOP_ITEMS) {
      if (item.slot !== slot || shop.owned.includes(item.id)) continue;
      if (best === null || item.price < best.price) best = item;
    }
  }
  return best ? { item: best, missing: Math.max(0, best.price - balance) } : null;
}

export type ShopSlot = 'bodywork' | 'sink' | 'fryer' | 'cabinets' | 'grinder' | 'floor' | 'walls' | 'lights' | 'counters' | 'storage' | 'rug' | 'till' | 'board' | 'machine' | 'paint' | 'awning' | 'wallPaint' | 'furniture' | 'counterTone' | 'yardLights';
/** The inside first (9.17: it starts grimy), then the till and the menu board (9.7), the machine and the looks. */
export const SHOP_SLOTS: readonly ShopSlot[] = ['floor', 'walls', 'lights', 'counters', 'rug', 'sink', 'fryer', 'cabinets', 'storage', 'till', 'board', 'machine', 'grinder', 'bodywork', 'paint', 'awning', 'wallPaint', 'furniture', 'counterTone', 'yardLights'];

/** The shop's three tabs (9.18): the inside first, because that is where the player spends the day. */
export type ShopGroup = 'inside' | 'kitchen' | 'equipment' | 'outside';
export const SHOP_GROUPS: Record<ShopGroup, readonly ShopSlot[]> = {
  inside: ['floor', 'walls', 'wallPaint', 'lights', 'counters', 'counterTone', 'furniture', 'rug'],
  kitchen: ['sink', 'fryer', 'cabinets', 'storage'],
  equipment: ['till', 'board', 'machine', 'grinder'],
  outside: ['bodywork', 'paint', 'awning', 'yardLights'],
};

export type ShopItem = {
  id: string;
  slot: ShopSlot;
  /** The colour (an ink name) for paint and awning; the tier (0 old, 1 good, 2 modern) for the machine and the till; for the inside (9.17) the floor 0 grimy to 3 polished, the walls 0 stained to 2 tiled and the lights 0 bare bulbs to 2 string lights, 0 to 3 for the menu board, and for the plants (0 none, 1 herbs, 2 herbs and a flower box). */
  value: string;
  price: number;
  /** A plain starting item: owned from the start, free. */
  start?: boolean;
  name: { en: string; id: string };
  /** One line about what it does to the truck. */
  text: { en: string; id: string };
};

export const SHOP_ITEMS: readonly ShopItem[] = [
  { id: 'bodywork-dusty', slot: 'bodywork', value: '0', price: 0, start: true,
    name: { en: 'Dusty bodywork', id: 'Bodi berdebu' },
    text: { en: 'Road dust, rain streaks and a few rust spots on the outside.', id: 'Debu jalan, bekas hujan, dan beberapa bercak karat di luar.' } },
  { id: 'bodywork-clean', slot: 'bodywork', value: '1', price: 350,
    name: { en: 'Washed bodywork', id: 'Bodi dicuci' },
    text: { en: 'A proper wash: white and bright again.', id: 'Dicuci bersih: putih dan terang lagi.' } },
  { id: 'bodywork-polished', slot: 'bodywork', value: '2', price: 900,
    name: { en: 'Waxed with chrome trim', id: 'Dipoles dengan list krom' },
    text: { en: 'Waxed, with a chrome trim line along the side.', id: 'Dipoles, dengan garis list krom di sisinya.' } },
  { id: 'sink-rusty', slot: 'sink', value: '0', price: 0, start: true,
    name: { en: 'Rusty basin', id: 'Bak karat' },
    text: { en: 'A chipped basin with a dripping tap and a bucket under it.', id: 'Bak gompal dengan keran menetes dan ember di bawahnya.' } },
  { id: 'sink-steel', slot: 'sink', value: '1', price: 250,
    name: { en: 'Steel sink', id: 'Bak cuci baja' },
    text: { en: 'A proper steel sink with a mixer tap, for the cups and the pots.', id: 'Bak cuci baja yang layak dengan keran, untuk gelas dan panci.' } },
  { id: 'sink-double', slot: 'sink', value: '2', price: 700,
    name: { en: 'Double sink with sprayer', id: 'Bak cuci ganda dengan semprotan' },
    text: { en: 'Two basins, a draining board, a gooseneck tap and a spray hose.', id: 'Dua bak, rak tiris, keran leher angsa, dan selang semprot.' } },
  { id: 'fryer-pan', slot: 'fryer', value: '0', price: 0, start: true,
    name: { en: 'Pan on a camping hob', id: 'Wajan di atas kompor kemah' },
    text: { en: 'One blackened pan on a gas ring. Snacks take a while.', id: 'Satu wajan hitam di atas kompor gas. Camilan lama jadinya.' } },
  { id: 'fryer-single', slot: 'fryer', value: '1', price: 450,
    name: { en: 'Deep fryer', id: 'Penggorengan listrik' },
    text: { en: 'A steel deep fryer with a basket and a lid.', id: 'Penggorengan baja dengan keranjang dan tutup.' } },
  { id: 'fryer-twin', slot: 'fryer', value: '2', price: 1100,
    name: { en: 'Twin fryer with hood', id: 'Penggorengan ganda dengan tudung asap' },
    text: { en: 'Two baskets, a hot-plate and an extractor hood above.', id: 'Dua keranjang, pemanas, dan tudung penyedot asap di atasnya.' } },
  { id: 'cabinets-none', slot: 'cabinets', value: '0', price: 0, start: true,
    name: { en: 'No wall cabinets', id: 'Tanpa lemari gantung' },
    text: { en: 'Everything is crammed on the shelves and the floor.', id: 'Semuanya dijejalkan di rak dan lantai.' } },
  { id: 'cabinets-one', slot: 'cabinets', value: '1', price: 200,
    name: { en: 'Hanging cabinet', id: 'Lemari gantung' },
    text: { en: 'A long cabinet high on the wall: stock up, out of the way.', id: 'Lemari panjang di dinding atas: stok tersimpan, tidak menghalangi.' } },
  { id: 'cabinets-two', slot: 'cabinets', value: '2', price: 600,
    name: { en: 'Glass-door cabinets', id: 'Lemari gantung berpintu kaca' },
    text: { en: 'Two cabinets with glass doors and tidy rows inside.', id: 'Dua lemari berpintu kaca dengan barisan yang rapi di dalamnya.' } },
  { id: 'grinder-hand', slot: 'grinder', value: '0', price: 0, start: true,
    name: { en: 'Hand grinder', id: 'Penggiling tangan' },
    text: { en: 'A wooden box with a crank. Your arm does the work.', id: 'Kotak kayu dengan engkol. Tanganmu yang bekerja.' } },
  { id: 'grinder-electric', slot: 'grinder', value: '1', price: 300,
    name: { en: 'Electric grinder', id: 'Penggiling listrik' },
    text: { en: 'A hopper of beans and a button.', id: 'Wadah biji kopi dan satu tombol.' } },
  { id: 'grinder-pro', slot: 'grinder', value: '2', price: 850,
    name: { en: 'Pro grinder', id: 'Penggiling profesional' },
    text: { en: 'A big hopper, a dosing display and a steel body.', id: 'Wadah besar, layar takaran, dan bodi baja.' } },
  { id: 'counters-worn', slot: 'counters', value: '0', price: 0, start: true,
    name: { en: 'Worn counter tops', id: 'Meja yang aus' },
    text: { en: 'Dark with old coffee rings and chipped corners.', id: 'Gelap, penuh bekas cangkir kopi dan sudut yang gompal.' } },
  { id: 'counters-clean', slot: 'counters', value: '1', price: 250,
    name: { en: 'White counter tops', id: 'Meja putih' },
    text: { en: 'New white tops that shine under the lamps.', id: 'Permukaan putih baru yang berkilau di bawah lampu.' } },
  { id: 'counters-marble', slot: 'counters', value: '2', price: 850,
    name: { en: 'Marble-look counter tops', id: 'Meja motif marmer' },
    text: { en: 'Mint stone tops with a mustard edge.', id: 'Permukaan batu mint dengan tepi mustard.' } },
  { id: 'storage-rusty', slot: 'storage', value: '0', price: 0, start: true,
    name: { en: 'Rusty fridge and bare shelves', id: 'Kulkas berkarat dan rak kosong' },
    text: { en: 'Rust spots on the fridge and half-empty shelves.', id: 'Bercak karat di kulkas dan rak yang setengah kosong.' } },
  { id: 'storage-tidy', slot: 'storage', value: '1', price: 300,
    name: { en: 'Tidy fridge and shelves', id: 'Kulkas dan rak yang rapi' },
    text: { en: 'Scrubbed, restocked and working properly.', id: 'Digosok, diisi ulang, dan berfungsi dengan baik.' } },
  { id: 'storage-pro', slot: 'storage', value: '2', price: 950,
    name: { en: 'Labelled stock room', id: 'Gudang berlabel' },
    text: { en: 'A white fridge with a light strip and a label on every shelf.', id: 'Kulkas putih dengan lampu strip dan label di setiap rak.' } },
  { id: 'rug-none', slot: 'rug', value: '0', price: 0, start: true,
    name: { en: 'Bare floor', id: 'Lantai polos' },
    text: { en: 'Nothing under your feet.', id: 'Tidak ada alas di bawah kaki.' } },
  { id: 'rug-mat', slot: 'rug', value: '1', price: 150,
    name: { en: 'Teal mat', id: 'Keset toska' },
    text: { en: 'A simple mat by the window.', id: 'Keset sederhana di dekat jendela.' } },
  { id: 'rug-runner', slot: 'rug', value: '2', price: 400,
    name: { en: 'Striped runner', id: 'Karpet panjang bergaris' },
    text: { en: 'A long red runner with cream stripes.', id: 'Karpet panjang merah dengan garis krem.' } },
  { id: 'rug-pattern', slot: 'rug', value: '3', price: 900,
    name: { en: 'Patterned rug', id: 'Karpet bermotif' },
    text: { en: 'A big rug with diamonds and a mustard border.', id: 'Karpet besar bermotif berlian dengan tepi mustard.' } },
  { id: 'floor-dirty', slot: 'floor', value: '0', price: 0, start: true,
    name: { en: 'Grimy floor', id: 'Lantai kotor' },
    text: { en: 'Sticky boards, coffee stains and old crumbs.', id: 'Papan lengket, noda kopi, dan remah lama.' } },
  { id: 'floor-scrubbed', slot: 'floor', value: '1', price: 300,
    name: { en: 'Scrubbed wooden floor', id: 'Lantai kayu yang digosok' },
    text: { en: 'Scrubbed and varnished. You can see the wood again.', id: 'Digosok dan dipernis. Kayunya terlihat lagi.' } },
  { id: 'floor-tiles', slot: 'floor', value: '2', price: 800,
    name: { en: 'Checkered tiles', id: 'Ubin kotak-kotak' },
    text: { en: 'A cream and teal checkerboard that wipes clean.', id: 'Papan catur krem dan toska yang mudah dilap.' } },
  { id: 'floor-polished', slot: 'floor', value: '3', price: 1600,
    name: { en: 'Polished tile floor', id: 'Lantai ubin mengilap' },
    text: { en: 'Shiny tiles with a mustard border.', id: 'Ubin mengilap dengan bingkai mustard.' } },
  { id: 'walls-stained', slot: 'walls', value: '0', price: 0, start: true,
    name: { en: 'Stained walls', id: 'Dinding bernoda' },
    text: { en: 'Yellowed paint, damp patches and greasy smudges.', id: 'Cat menguning, bercak lembap, dan noda minyak.' } },
  { id: 'walls-fresh', slot: 'walls', value: '1', price: 350,
    name: { en: 'Fresh paint', id: 'Cat baru' },
    text: { en: 'Cream walls with a teal band. Clean at last.', id: 'Dinding krem dengan pita toska. Akhirnya bersih.' } },
  { id: 'walls-tiled', slot: 'walls', value: '2', price: 900,
    name: { en: 'Tiled walls', id: 'Dinding berubin' },
    text: { en: 'White kitchen tiles up to the shelf, easy to wipe.', id: 'Ubin dapur putih setinggi rak, mudah dilap.' } },
  { id: 'lights-bare', slot: 'lights', value: '0', price: 0, start: true,
    name: { en: 'Bare bulbs', id: 'Bohlam telanjang' },
    text: { en: 'Two bare bulbs on wires. Dim and a bit sad.', id: 'Dua bohlam telanjang di kabel. Redup dan agak muram.' } },
  { id: 'lights-shades', slot: 'lights', value: '1', price: 250,
    name: { en: 'Lamp shades', id: 'Kap lampu' },
    text: { en: 'Mustard shades give a warm glow.', id: 'Kap mustard memberi cahaya hangat.' } },
  { id: 'lights-string', slot: 'lights', value: '2', price: 700,
    name: { en: 'String lights', id: 'Lampu hias' },
    text: { en: 'Shades plus a string of glowing bulbs across the ceiling.', id: 'Kap lampu plus untaian bohlam menyala di langit-langit.' } },
  { id: 'yard-porch', slot: 'yardLights', value: '0', price: 0, start: true,
    name: { en: 'Porch bulb', id: 'Bohlam teras' },
    text: { en: 'One small bulb over the back door. It is dark out front.', id: 'Satu bohlam kecil di atas pintu belakang. Bagian depan gelap.' } },
  { id: 'yard-lanterns', slot: 'yardLights', value: '1', price: 300,
    name: { en: 'String lights', id: 'Lampu untai' },
    text: { en: 'A string of bulbs along the awning lights the queue at dawn and dusk.', id: 'Untaian bohlam di sepanjang tenda menerangi antrean saat fajar dan senja.' } },
  { id: 'yard-posts', slot: 'yardLights', value: '2', price: 800,
    name: { en: 'Lamp post and bulbs', id: 'Tiang lampu dan bohlam' },
    text: { en: 'The string of bulbs along the awning and a lamp post in the yard.', id: 'Untaian bohlam di tenda dan tiang lampu di halaman.' } },
  { id: 'till-paper', slot: 'till', value: '0', price: 0, start: true,
    name: { en: 'Paper notes', id: 'Catatan kertas' },
    text: { en: 'Orders are scribbled on a pad. It still works.', id: 'Pesanan dicoret di buku catatan. Masih jalan.' } },
  { id: 'till-tablet', slot: 'till', value: '1', price: 400,
    name: { en: 'Order tablet', id: 'Tablet pesanan' },
    text: { en: 'A tablet on a stand: tidy orders and a proper screen.', id: 'Tablet di standnya: pesanan rapi dan layar yang layak.' } },
  { id: 'till-computer', slot: 'till', value: '2', price: 1200,
    name: { en: 'Order computer', id: 'Komputer pesanan' },
    text: { en: 'A real monitor and keyboard for the serious analyst.', id: 'Monitor dan keyboard sungguhan untuk analis serius.' } },
  { id: 'board-worn', slot: 'board', value: '0', price: 0, start: true,
    name: { en: 'Worn menu board', id: 'Papan menu lusuh' },
    text: { en: 'Faded and curling at the corners.', id: 'Pudar dan melengkung di sudutnya.' } },
  { id: 'board-clean', slot: 'board', value: '1', price: 250,
    name: { en: 'Clean menu board', id: 'Papan menu bersih' },
    text: { en: 'Wiped clean and rewritten.', id: 'Dilap bersih dan ditulis ulang.' } },
  { id: 'board-good', slot: 'board', value: '2', price: 600,
    name: { en: 'Good menu board', id: 'Papan menu bagus' },
    text: { en: 'Coloured headings and neat prices.', id: 'Judul berwarna dan harga yang rapi.' } },
  { id: 'board-modern', slot: 'board', value: '3', price: 1400,
    name: { en: 'Modern menu board', id: 'Papan menu modern' },
    text: { en: 'A glowing screen menu.', id: 'Menu layar yang menyala.' } },
  { id: 'machine-old', slot: 'machine', value: '0', price: 0, start: true,
    name: { en: 'Old dented espresso machine', id: 'Mesin espresso tua yang penyok' },
    text: { en: 'It works. Mostly.', id: 'Masih jalan. Kebanyakan.' } },
  { id: 'machine-good', slot: 'machine', value: '1', price: 600,
    name: { en: 'Red espresso machine', id: 'Mesin espresso merah' },
    text: { en: 'A proper machine with a pressure gauge.', id: 'Mesin yang layak, lengkap dengan alat ukur tekanan.' } },
  { id: 'machine-modern', slot: 'machine', value: '2', price: 1800,
    name: { en: 'Modern chrome espresso machine', id: 'Mesin espresso krom modern' },
    text: { en: 'Shiny steel, two group heads, a glowing display.', id: 'Baja mengilap, dua kepala seduh, layar menyala.' } },
  { id: 'paint-faded', slot: 'paint', value: 'paperShade', price: 0, start: true,
    name: { en: 'Faded paint', id: 'Cat pudar' },
    text: { en: 'The trailer\'s original, sun-bleached body paint.', id: 'Cat bodi asli trailer yang pudar kena matahari.' } },
  { id: 'paint-coral', slot: 'paint', value: 'red', price: 300,
    name: { en: 'Coral red', id: 'Merah koral' },
    text: { en: 'Paints the whole body: the classic Query Truck colour.', id: 'Mengecat seluruh bodi: warna klasik Query Truck.' } },
  { id: 'paint-teal', slot: 'paint', value: 'teal', price: 300,
    name: { en: 'Teal', id: 'Hijau toska' },
    text: { en: 'Paints the whole body. Cool and calm.', id: 'Mengecat seluruh bodi. Sejuk dan tenang.' } },
  { id: 'paint-mustard', slot: 'paint', value: 'mustard', price: 400,
    name: { en: 'Mustard', id: 'Kuning mustard' },
    text: { en: 'Paints the whole body. Sunny, hard to miss.', id: 'Mengecat seluruh bodi. Cerah, sulit dilewatkan.' } },
  { id: 'paint-lilac', slot: 'paint', value: 'lilac', price: 500,
    name: { en: 'Lilac', id: 'Ungu lilac' },
    text: { en: 'Paints the whole body. The rarest colour on the street.', id: 'Mengecat seluruh bodi. Warna paling langka di jalan.' } },
  { id: 'awning-plain', slot: 'awning', value: 'paperShade', price: 0, start: true,
    name: { en: 'Plain trim', id: 'List polos' },
    text: { en: 'Washed-out cream awning stripes and trim.', id: 'Garis tenda dan list krem yang pucat.' } },
  { id: 'awning-teal', slot: 'awning', value: 'teal', price: 250,
    name: { en: 'Teal trim', id: 'List toska' },
    text: { en: 'Teal awning stripes, wheel caps and the strip over the skirt.', id: 'Garis tenda, tutup roda, dan list di atas rok trailer berwarna toska.' } },
  { id: 'awning-red', slot: 'awning', value: 'red', price: 350,
    name: { en: 'Red trim', id: 'List merah' },
    text: { en: 'Red awning stripes, wheel caps and trim. Warm and cheerful.', id: 'Garis tenda, tutup roda, dan list merah. Hangat dan ceria.' } },
  { id: 'awning-pink', slot: 'awning', value: 'pink', price: 450,
    name: { en: 'Pink trim', id: 'List merah muda' },
    text: { en: 'Pink awning stripes, wheel caps and trim. Pastel and friendly.', id: 'Garis tenda, tutup roda, dan list merah muda. Pastel dan ramah.' } },
  { id: 'wallpaint-cream', slot: 'wallPaint', value: 'paper', price: 0, start: true,
    name: { en: 'Cream walls', id: 'Dinding krem' },
    text: { en: 'The walls are painted cream, with a band along the bottom.', id: 'Dinding dicat krem, dengan pita di bagian bawah.' } },
  { id: 'wallpaint-mint', slot: 'wallPaint', value: 'tealLight', price: 150,
    name: { en: 'Mint walls', id: 'Dinding mint' },
    text: { en: 'Soft mint paint with a dark teal band. Needs fresh paint (walls above stained).', id: 'Cat mint lembut dengan pita toska tua. Butuh dinding yang sudah dicat (bukan yang bernoda).' } },
  { id: 'wallpaint-blush', slot: 'wallPaint', value: 'pink', price: 200,
    name: { en: 'Blush walls', id: 'Dinding merah muda' },
    text: { en: 'Warm blush paint with a deep red band.', id: 'Cat merah muda hangat dengan pita merah tua.' } },
  { id: 'wallpaint-lilac', slot: 'wallPaint', value: 'lilac', price: 250,
    name: { en: 'Lilac walls', id: 'Dinding ungu lilac' },
    text: { en: 'Pale lilac paint with a slate band.', id: 'Cat ungu lilac pucat dengan pita abu kebiruan.' } },
  { id: 'wallpaint-apricot', slot: 'wallPaint', value: 'peach', price: 300,
    name: { en: 'Apricot walls', id: 'Dinding aprikot' },
    text: { en: 'Sunny apricot paint with a wood-brown band.', id: 'Cat aprikot cerah dengan pita coklat kayu.' } },
  { id: 'furniture-wood', slot: 'furniture', value: 'wood', price: 0, start: true,
    name: { en: 'Natural wood', id: 'Kayu alami' },
    text: { en: 'Cabinets, shelves and counter bodies in plain wood.', id: 'Lemari, rak, dan badan meja dari kayu polos.' } },
  { id: 'furniture-teal', slot: 'furniture', value: 'teal', price: 200,
    name: { en: 'Teal furniture', id: 'Furnitur toska' },
    text: { en: 'Cabinets, shelves and counter bodies painted teal.', id: 'Lemari, rak, dan badan meja dicat toska.' } },
  { id: 'furniture-red', slot: 'furniture', value: 'red', price: 250,
    name: { en: 'Red furniture', id: 'Furnitur merah' },
    text: { en: 'Cabinets, shelves and counter bodies painted red.', id: 'Lemari, rak, dan badan meja dicat merah.' } },
  { id: 'furniture-mustard', slot: 'furniture', value: 'mustard', price: 300,
    name: { en: 'Mustard furniture', id: 'Furnitur mustard' },
    text: { en: 'Cabinets, shelves and counter bodies painted mustard.', id: 'Lemari, rak, dan badan meja dicat kuning mustard.' } },
  { id: 'furniture-white', slot: 'furniture', value: 'white', price: 350,
    name: { en: 'White furniture', id: 'Furnitur putih' },
    text: { en: 'Cabinets, shelves and counter bodies painted white.', id: 'Lemari, rak, dan badan meja dicat putih.' } },
  { id: 'furniture-slate', slot: 'furniture', value: 'inkSoft', price: 400,
    name: { en: 'Slate furniture', id: 'Furnitur abu tua' },
    text: { en: 'Cabinets, shelves and counter bodies painted slate grey.', id: 'Lemari, rak, dan badan meja dicat abu tua.' } },
  { id: 'countertone-white', slot: 'counterTone', value: 'white', price: 0, start: true,
    name: { en: 'White counter tops', id: 'Meja putih' },
    text: { en: 'The counter tops keep their white.', id: 'Permukaan meja tetap putih.' } },
  { id: 'countertone-mint', slot: 'counterTone', value: 'tealLight', price: 150,
    name: { en: 'Mint counter tops', id: 'Meja mint' },
    text: { en: 'Mint tops. Shows on clean tops, not on the old worn wood.', id: 'Permukaan meja mint. Terlihat di meja bersih, bukan di kayu lama yang aus.' } },
  { id: 'countertone-blush', slot: 'counterTone', value: 'pink', price: 200,
    name: { en: 'Blush counter tops', id: 'Meja merah muda' },
    text: { en: 'Blush pink tops.', id: 'Permukaan meja merah muda.' } },
  { id: 'countertone-sunny', slot: 'counterTone', value: 'mustard', price: 250,
    name: { en: 'Sunny counter tops', id: 'Meja kuning cerah' },
    text: { en: 'Mustard-yellow tops.', id: 'Permukaan meja kuning mustard.' } },
  { id: 'countertone-lilac', slot: 'counterTone', value: 'lilac', price: 300,
    name: { en: 'Lilac counter tops', id: 'Meja ungu lilac' },
    text: { en: 'Pale lilac tops.', id: 'Permukaan meja ungu lilac pucat.' } },
  { id: 'countertone-apricot', slot: 'counterTone', value: 'peach', price: 350,
    name: { en: 'Apricot counter tops', id: 'Meja aprikot' },
    text: { en: 'Warm apricot tops.', id: 'Permukaan meja aprikot hangat.' } },
];

export const shopItem = (id: string): ShopItem | undefined => SHOP_ITEMS.find((i) => i.id === id);
export const itemName = (item: ShopItem, lang: Lang): string => (lang === 'id' ? item.name.id : item.name.en);
export const itemText = (item: ShopItem, lang: Lang): string => (lang === 'id' ? item.text.id : item.text.en);

/** What the player bought and what is on the truck now. Starting items are always owned. */
export type ShopState = { owned: string[]; equipped: Record<ShopSlot, string> };

const START_ITEMS = SHOP_ITEMS.filter((i) => i.start);

export const newShop = (): ShopState => ({
  owned: START_ITEMS.map((i) => i.id),
  equipped: Object.fromEntries(START_ITEMS.map((i) => [i.slot, i.id])) as Record<ShopSlot, string>,
});

/** Read a saved shop; anything unknown or broken is dropped, so a bad save is a plain truck. */
export function parseShop(raw: string | null): ShopState {
  const shop = newShop();
  if (!raw) return shop;
  try {
    const data = JSON.parse(raw) as { owned?: unknown; equipped?: Record<string, unknown> };
    const owned = new Set(shop.owned);
    for (const id of Array.isArray(data.owned) ? data.owned : []) if (typeof id === 'string' && shopItem(id)) owned.add(id);
    shop.owned = [...owned];
    for (const slot of SHOP_SLOTS) {
      const id = data.equipped?.[slot];
      if (typeof id === 'string' && owned.has(id) && shopItem(id)?.slot === slot) shop.equipped[slot] = id;
    }
  } catch {
    return newShop();
  }
  return shop;
}

/** Coins spent so far. */
export const spent = (shop: ShopState): number => shop.owned.reduce((sum, id) => sum + (shopItem(id)?.price ?? 0), 0);

export type BuyResult = { ok: true; shop: ShopState } | { ok: false; reason: 'owned' | 'poor' | 'unknown' };

/** Buy an item with the coins in hand (earned minus spent) and put it on the truck. */
export function buy(shop: ShopState, id: string, balance: number): BuyResult {
  const item = shopItem(id);
  if (!item) return { ok: false, reason: 'unknown' };
  if (shop.owned.includes(id)) return { ok: false, reason: 'owned' };
  if (item.price > balance) return { ok: false, reason: 'poor' };
  return { ok: true, shop: { owned: [...shop.owned, id], equipped: { ...shop.equipped, [item.slot]: id } } };
}

/** Put an owned item on the truck. */
export function equip(shop: ShopState, id: string): ShopState {
  const item = shopItem(id);
  if (!item || !shop.owned.includes(id)) return shop;
  return { ...shop, equipped: { ...shop.equipped, [item.slot]: id } };
}

/** What the 3D truck shows (game/truck/look.ts reads this). */
export type TruckLook = { bodywork: 0 | 1 | 2; sink: 0 | 1 | 2; fryer: 0 | 1 | 2; cabinets: 0 | 1 | 2; grinder: 0 | 1 | 2; counters: 0 | 1 | 2; storage: 0 | 1 | 2; rug: 0 | 1 | 2 | 3; floor: 0 | 1 | 2 | 3; walls: 0 | 1 | 2; lights: 0 | 1 | 2; paint: string; awning: string; machine: 0 | 1 | 2; till: 0 | 1 | 2; board: 0 | 1 | 2 | 3; wallPaint: string; furniture: string; counterTone: string; yardLights: 0 | 1 | 2 };

export function truckLook(shop: ShopState): TruckLook {
  const value = (slot: ShopSlot) => shopItem(shop.equipped[slot])!.value;
  return { bodywork: Number(value('bodywork')) as 0 | 1 | 2, sink: Number(value('sink')) as 0 | 1 | 2, fryer: Number(value('fryer')) as 0 | 1 | 2, cabinets: Number(value('cabinets')) as 0 | 1 | 2, grinder: Number(value('grinder')) as 0 | 1 | 2, counters: Number(value('counters')) as 0 | 1 | 2, storage: Number(value('storage')) as 0 | 1 | 2, rug: Number(value('rug')) as 0 | 1 | 2 | 3, floor: Number(value('floor')) as 0 | 1 | 2 | 3, walls: Number(value('walls')) as 0 | 1 | 2, lights: Number(value('lights')) as 0 | 1 | 2, paint: value('paint'), awning: value('awning'), machine: Number(value('machine')) as 0 | 1 | 2,
    till: Number(value('till')) as 0 | 1 | 2,
    board: Number(value('board')) as 0 | 1 | 2 | 3,
    wallPaint: value('wallPaint'),
    furniture: value('furniture'),
    counterTone: value('counterTone'),
    yardLights: Number(value('yardLights')) as 0 | 1 | 2,
  };
}
