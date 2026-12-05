import type { Beverage, Chair, DiningTable, Drink, Extra, MealPrefs, Resident } from '../domain/model';
import { extraText, hereDaysText } from '../domain/labels';
import { hasAmount, pouredInto, pouredTogether, shortName } from '../domain/model';
import { footprint, rowsOf } from '../domain/room';
import type { OpenSection } from '../domain/sites';
import { seatGeom } from '../domain/tables';

// The printed sheets as plain data: positions in page pixels (96 per inch), ready
// for SheetPage to draw. Ported from the mockup's serverFit / printRoom /
// setupPlan; numbers match it so View, Print preview and paper agree.

export type Occupant = (tableId: string, seat: number) => Resident | null;

// ---- Pages -------------------------------------------------------------------------

export type Paper = 'letter' | 'tabloid';
/** Landscape page size in CSS pixels: Letter 11 × 8.5 in, 11 × 17 drawn as 17 × 11 in. */
export const PAGE: Record<Paper, { w: number; h: number; name: string }> = {
  letter: { w: 1056, h: 816, name: 'Letter' },
  tabloid: { w: 1632, h: 1056, name: '11 × 17' },
};

/** Scale that fits a whole page inside a w × h box (content size, no padding), never above 100%. */
export const fitPage = (w: number, h: number, pageW: number, pageH: number) => Math.max(0.1, Math.min(1, Math.floor(Math.min(w / pageW, h / pageH) * 100) / 100));

export const printedDate = (d: Date) => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

// ---- Shared geometry ------------------------------------------------------------------

/** Text faces the table; a label that would read upside down flips. */
export function edgeAngle(nx: number, ny: number): number {
  let a = Math.round((Math.atan2(ny, nx) * 180) / Math.PI + 90);
  a = ((((a + 180) % 360) + 360) % 360) - 180;
  if (a > 90 || a < -90) a = a > 0 ? a - 180 : a + 180;
  return a;
}

/** A rectangle centred at (cx, cy), half-sizes hw × hh, turned `ang` degrees. */
export interface RotBox {
  cx: number;
  cy: number;
  hw: number;
  hh: number;
  ang: number;
}

export function corners(r: RotBox): [number, number][] {
  const a = (r.ang * Math.PI) / 180;
  const u = [Math.cos(a), Math.sin(a)];
  const v = [-Math.sin(a), Math.cos(a)];
  return [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ].map(([p, q]) => [r.cx + p! * r.hw * u[0]! + q! * r.hh * v[0]!, r.cy + p! * r.hw * u[1]! + q! * r.hh * v[1]!]);
}

/** Smallest push (direction + depth) that separates two turned boxes with `gap` to spare; null if already apart. */
export function separation(A: RotBox, B: RotBox, gap: number): { o: number; v: [number, number] } | null {
  const PA = corners(A);
  const PB = corners(B);
  let best: { o: number; v: [number, number] } | null = null;
  for (const P of [PA, PB]) {
    for (let i = 0; i < 2; i++) {
      const e = [P[i + 1]![0] - P[i]![0], P[i + 1]![1] - P[i]![1]];
      const l = Math.hypot(e[0]!, e[1]!) || 1;
      const ax: [number, number] = [-e[1]! / l, e[0]! / l];
      const pr = (Q: [number, number][]) => {
        const d = Q.map((q) => q[0] * ax[0] + q[1] * ax[1]);
        return [Math.min(...d), Math.max(...d)] as const;
      };
      const ra = pr(PA);
      const rb = pr(PB);
      const o = Math.min(ra[1] - rb[0], rb[1] - ra[0]) + gap;
      if (o <= 0) return null;
      if (!best || o < best.o) best = { o, v: ra[0] + ra[1] < rb[0] + rb[1] ? [-ax[0], -ax[1]] : ax };
    }
  }
  return best;
}

const prefsOf = (r: Resident, meal: string) => r.prefs[meal as never] as MealPrefs | undefined;

// ---- Server sheet ---------------------------------------------------------------------

export interface Pill {
  cap: string;
  bg: string;
  color: string;
  /** Half a glass or to-go cup: ½ before the cup in the band (½ GLASS). */
  half: boolean;
  /** The dark band under the drink: what the server fills (GLASS, TO-GO…), or for tea which tea (CHAMOMILE, GREEN…). */
  cup: string | null;
  /** Supper's combined sheet: this cup is added to the usual setting (a green + square on the band). */
  plus?: boolean;
}

/** Short names for the cup band on server sheets. */
const CUP_TAG: Record<string, string> = { 'To-go cup': 'To-go', 'Milk pitcher': 'Pitcher', 'Juice glass': 'Juice glass', Glass: 'Glass', Mug: 'Mug' };
export const cupTag = (drinkware: string) => CUP_TAG[drinkware] ?? drinkware;
/** Extra height a cup band adds to a pill. */
export const CUP_BAND_H = 11; // 7.5 px text with room above and below
/** A pill's drink row (inside its 1 px border). */
export const PILL_ROW_H = 15; // 10 px drink name, with room above and below
/** A server label's name line (12 px). */
export const NAME_H = 14;
/** Every pill on a label is this wide: a seat's full width (wider only if a name doesn't fit, and then the label shrinks). */
export const PILL_W = 74;

export interface TableDraw {
  id: string;
  number: number;
  l: number;
  t: number;
  w: number;
  h: number;
  radius: string;
  rotation: number;
  fontSize: number;
  bg: string;
  border: string;
}

export interface ServerLabel {
  tableId: string;
  l: number;
  t: number;
  w: number;
  h: number;
  ang: number;
  /** column-reverse when the label reads outward-up, so the name stays against the table. */
  dir: 'column' | 'column-reverse';
  name: string;
  items: Pill[];
  /** Supper's combined sheet: the resident's extras as chips, furthest from the table. */
  chips: Change[];
  /** Width of every pill on this label, so they line up. */
  pillW: number;
  /** Drawn at this scale: the sheet's scale, a little less if a pill is wider than a seat. */
  scale: number;
}

export interface ServerRoom {
  w: number;
  h: number;
  /** Every label on the sheet is drawn at this scale: 1, or less when a full section needs the room. */
  scale: number;
  /** Chair pills on the table edges and no-mug dots (setup drawn), or RO pills on the tables (server sheet). */
  pills: SeatPill[];
  mugs: MugMark[];
  tables: TableDraw[];
  labels: ServerLabel[];
}

/** Tables drawn 25% smaller than the room scale; the drawing area inside a Letter page. Seats on a rectangle's long side end up 76 px apart, which the label width (SEAT_W) relies on. */
const SG = 0.825;
/** The drawing area inside a page: a Letter server sheet, or an 11 × 17 page (Supper's combined sheet). */
export type Area = { w: number; h: number };
/**
 * A page's margins (the page prints edge to edge, @page margin 0): ⅛" at the top, and 0.3" at the
 * sides, clear of the ¼" most office printers can't print (Windows prints at actual size and clips it).
 */
export const PAGE_SIDE = 28;
export const PAGE_TOP = 12;
/** Width a page's drawing gets: the page less its side margins and a little slack. */
export const drawW = (pageW: number) => pageW - 2 * PAGE_SIDE - 4;
/** A Letter server sheet's drawing area: the page under its header (see serverArea). */
export const LETTER_AREA: Area = { w: drawW(1056), h: 816 - 64 - 2 };
export const areaFor = (pageW: number, pageH: number, below = 0): Area => ({ w: drawW(pageW), h: pageH - 120 - below });
const EDGE = 4;
/**
 * Widest a server label is drawn: the two seats on a rectangle's long side are 76 px apart,
 * so anything wider would touch its neighbour at the same table.
 */
export const SEAT_W = 74;
/** Clear space kept between the labels (and tables) of different tables on a server sheet. */
export const SERVER_GAP = 10;
/** A full section's labels shrink together to fit, never below this. */
export const MIN_SHEET_SCALE = 0.5;
/** Space between the name and the first pill, and between pills. */
export const NAME_GAP = 5;
export const PILL_GAP = 2;
/**
 * A server label with a name and two drinks, each with its cup band: the least room every seat keeps,
 * seated or not (RO water is a pill on the table, so it needs none).
 */
export const TWO_DRINKS_H = NAME_H + NAME_GAP + PILL_GAP + 2 * (2 + PILL_ROW_H + CUP_BAND_H);

type Spot = { x: number; y: number };
/** Each seat's label height at full size (0: nobody there). */
type SeatHeight = (seat: number) => number;

/** A table and the space its labels take, at label scale k. */
function serverShapes(t: DiningTable, p: Spot, lh: SeatHeight, k: number, fullW = false): (RotBox & { body?: boolean })[] {
  const round = t.shape === 'round';
  const a = (t.rotation * Math.PI) / 180;
  const c = Math.cos(a);
  const s = Math.sin(a);
  const out: (RotBox & { body?: boolean })[] = [{ cx: p.x, cy: p.y, hw: ((round ? 92 : 182) * SG) / 2, hh: (92 * SG) / 2, ang: t.rotation, body: true }];
  seatGeom(t.shape).forEach((g, i) => {
    const h = lh(i) * k;
    if (!h) return;
    const sx = p.x + (g[0] * c - g[1] * s) * SG;
    const sy = p.y + (g[0] * s + g[1] * c) * SG;
    const nx = g[2] * c - g[3] * s;
    const ny = g[2] * s + g[3] * c;
    const off = -13 * SG + 3 + h / 2;
    out.push({ cx: sx + nx * off, cy: sy + ny * off, hw: (SEAT_W * (fullW ? 1 : k)) / 2, hh: h / 2, ang: edgeAngle(nx, ny) });
  });
  return out;
}

/**
 * Where each table goes on a server sheet: centres keep their order and spread to
 * fill the page, then any two tables whose labels would touch are nudged apart a
 * few px at a time, staying on the page. The room layout itself never changes.
 */
export function serverFit(T: DiningTable[], lhOf: Map<string, SeatHeight>, k: number, area: Area = LETTER_AREA, fullW = false): Map<string, Spot> {
  const { w: AW, h: AH } = area;
  // A table's shapes only ever move with it, so they're worked out once around its centre and then
  // shifted: the fitting below asks for them thousands of times.
  const rel = T.map((t) => serverShapes(t, { x: 0, y: 0 }, lhOf.get(t.id) ?? (() => 0), k, fullW));
  const ext = rel.map(extentOf);
  const bbox = (spx: number, spy: number) => {
    let x0 = 1e9;
    let y0 = 1e9;
    let x1 = -1e9;
    let y1 = -1e9;
    T.forEach((t, i) => {
      const e = ext[i]!;
      x0 = Math.min(x0, t.x * spx + e.x0);
      x1 = Math.max(x1, t.x * spx + e.x1);
      y0 = Math.min(y0, t.y * spy + e.y0);
      y1 = Math.max(y1, t.y * spy + e.y1);
    });
    return { x0, y0, w: x1 - x0, h: y1 - y0 };
  };
  const maxScale = (axis: 'x' | 'y') => {
    let lo = 0.2;
    let hi = 4;
    for (let k = 0; k < 40; k++) {
      const mid = (lo + hi) / 2;
      const z = axis === 'x' ? bbox(mid, 0.5).w : bbox(0.5, mid).h;
      if (z <= (axis === 'x' ? AW : AH) - 2 * EDGE) lo = mid;
      else hi = mid;
    }
    return lo;
  };
  const spx = maxScale('x');
  const spy = maxScale('y');
  const z = bbox(spx, spy);
  const ox = EDGE + (AW - 2 * EDGE - z.w) / 2 - z.x0;
  const oy = EDGE + (AH - 2 * EDGE - z.h) / 2 - z.y0;
  const pos = T.map((t) => ({ x: ox + t.x * spx, y: oy + t.y * spy }));

  const rowOf = new Map(rowsOf(T).flatMap((r, ri) => r.map((t) => [t.id, ri] as const)));
  for (let it = 0; it < 120; it++) {
    let moved = false;
    const S = rel.map((shapes, i) => shifted(shapes, pos[i]!));
    for (let i = 0; i < T.length; i++) {
      for (let j = i + 1; j < T.length; j++) {
        // Tables too far apart for any of their shapes to come within the gap can't need nudging.
        if (Math.hypot(pos[i]!.x - pos[j]!.x, pos[i]!.y - pos[j]!.y) > ext[i]!.r + ext[j]!.r + SERVER_GAP + 1) continue;
        for (const A of S[i]!) {
          for (const B of S[j]!) {
            if (A.body && B.body) continue;
            const m = separation(A, B, SERVER_GAP);
            if (!m) continue;
            // Tables in different rows only part up and down, so each keeps its column (a table under
            // another stays under it); tables in the same row slide apart however their labels need.
            const v: [number, number] = rowOf.get(T[i]!.id) === rowOf.get(T[j]!.id) ? m.v : [0, Math.sign(pos[i]!.y - pos[j]!.y) || Math.sign(m.v[1]) || 1];
            const d = Math.min(m.o / Math.max(Math.abs(m.v[0] * v[0] + m.v[1] * v[1]), 0.35), 6) / 2; // small steps so tables move as little as needed
            pos[i]!.x += v[0] * d;
            pos[i]!.y += v[1] * d;
            pos[j]!.x -= v[0] * d;
            pos[j]!.y -= v[1] * d;
            moved = true;
          }
        }
      }
    }
    T.forEach((_, i) => {
      const e = ext[i]!;
      const p = pos[i]!;
      if (p.x + e.x0 < EDGE) p.x += EDGE - (p.x + e.x0);
      if (p.x + e.x1 > AW - EDGE) p.x -= p.x + e.x1 - (AW - EDGE);
      if (p.y + e.y0 < EDGE) p.y += EDGE - (p.y + e.y0);
      if (p.y + e.y1 > AH - EDGE) p.y -= p.y + e.y1 - (AH - EDGE);
    });
    if (!moved) break;
  }
  return new Map(T.map((t, i) => [t.id, pos[i]!]));
}

type Shape = RotBox & { body?: boolean };
/** A table's shapes moved to its spot. */
const shifted = (shapes: Shape[], p: Spot): Shape[] => shapes.map((r) => ({ ...r, cx: r.cx + p.x, cy: r.cy + p.y }));
/** How far a table's shapes reach from its centre: each side, and as a circle. */
function extentOf(shapes: Shape[]) {
  let [x0, y0, x1, y1, r] = [1e9, 1e9, -1e9, -1e9, 0];
  for (const s of shapes)
    for (const [x, y] of corners(s)) {
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
      y0 = Math.min(y0, y);
      y1 = Math.max(y1, y);
      r = Math.max(r, Math.hypot(x, y));
    }
  return { x0, y0, x1, y1, r };
}

/** Whether any two tables' labels (or a label and another table) come closer than the gap allows. */
function crowded(T: DiningTable[], at: Map<string, Spot>, lhOf: Map<string, SeatHeight>, k: number, fullW = false): boolean {
  const rel = T.map((t) => serverShapes(t, { x: 0, y: 0 }, lhOf.get(t.id) ?? (() => 0), k, fullW));
  const ext = rel.map(extentOf);
  const P = T.map((t) => at.get(t.id)!);
  const S = rel.map((shapes, i) => shifted(shapes, P[i]!));
  for (let i = 0; i < S.length; i++)
    for (let j = i + 1; j < S.length; j++) {
      if (Math.hypot(P[i]!.x - P[j]!.x, P[i]!.y - P[j]!.y) > ext[i]!.r + ext[j]!.r + SERVER_GAP) continue;
      for (const A of S[i]!) for (const B of S[j]!) if (!(A.body && B.body) && separation(A, B, SERVER_GAP - 2)) return true;
    }
  return false;
}

const PLAIN = '#F9FAFB';

/**
 * Inter Bold 10 px per-character advance, with margin (11 px measured 5.7–5.8 px for drink
 * labels and typical names in the browser; all-caps runs are wider, and names that
 * don't fit are clipped by the label box).
 */
export const CHAR_W = 5.5;
/** The same for a server label's 12 px name. */
export const NAME_CHAR_W = 6.55;
/** Full-size width of one drink pill: PILL_W, or more if its ½ tab and name or its cup band need it. */
export const pillW = (p: Pill) => Math.max(PILL_W, 2 + 6 + p.cap.length * CHAR_W, p.cup ? 2 + 8 + p.cup.length * 5.2 + (p.half ? 8 : 0) + (p.plus ? CUP_BAND_H + 1 - 4 : 0) : 0);
/** Full-size height of a label: the name line, then its pills (a cup band adds a little). */
export const labelH = (items: Pill[]) =>
  NAME_H + (items.length ? NAME_GAP + (items.length - 1) * PILL_GAP : 0) + items.reduce((h, p) => h + 2 + PILL_ROW_H + (p.cup ? CUP_BAND_H : 0), 0);

/**
 * Width of what a server label actually draws (the name, the widest pill). Its box
 * is wider (84–92 px) so the two seats on a rectangle's long side, 76 px apart,
 * have boxes that overlap while their names and pills don't.
 */
export function labelInkWidth(l: Pick<ServerLabel, 'name' | 'items' | 'w'> & { scale?: number }): number {
  const name = l.name.length * NAME_CHAR_W;
  return Math.min(l.w, Math.max(name, ...l.items.map(pillW)) * (l.scale ?? 1));
}

/** Setup chips as drawn: all one width per sheet (the extras box too), 16 px tall (room above and below the text), 3 px apart, 9 px bold text. */
export const CHIP_H = 16;
/** The narrowest chips get, and the widest: a sheet's chips are as wide as its longest line needs, within these. */
export const CHIP_W = 72;
export const CHIP_MAX_W = 110;
/** One character of 9 px bold Inter (measured: 4.3–5.3 px, so a little to spare), and a chip's side padding plus border: for sizing chips to their words. */
export const CHIP_CHAR_W = 5.2;
export const CHIP_PAD = 12;
/** Widths of 9 px bold Inter's characters, measured in the app; anything else counts as CHIP_CHAR_W. */
const GLYPH_W: Record<string, number> = { "0": 6.07, "1": 3.88, "2": 5.66, "3": 5.81, "4": 6.09, "5": 5.6, "6": 5.84, "7": 5.23, "8": 5.86, "9": 5.84, " ": 2.13, "a": 5.23, "b": 5.67, "c": 5.3, "d": 5.67, "e": 5.36, "f": 3.58, "g": 5.69, "h": 5.6, "i": 2.44, "j": 2.44, "k": 5.22, "l": 2.44, "m": 8.21, "n": 5.6, "o": 5.52, "p": 5.67, "q": 5.67, "r": 3.67, "s": 5.04, "t": 3.3, "u": 5.6, "v": 5.4, "w": 7.65, "x": 5.22, "y": 5.42, "z": 5.15, "A": 6.72, "B": 5.95, "C": 6.66, "D": 6.5, "E": 5.47, "F": 5.28, "G": 6.75, "H": 6.72, "I": 2.53, "J": 5.26, "K": 6.47, "L": 5.09, "M": 8.38, "N": 6.86, "O": 6.93, "P": 5.83, "Q": 6.99, "R": 5.91, "S": 5.89, "T": 6.01, "U": 6.59, "V": 6.72, "W": 9.34, "X": 6.64, "Y": 6.58, "Z": 5.98, "\u00d7": 6.11, "+": 6.11, "-": 4.21, ".": 3.01, ",": 3.01, "'": 3.05, "&": 6.05, "(": 3.39, ")": 3.39, "/": 3.49 };
/** A line's width in 9 px bold Inter, with a little to spare for kerning and rounding. */
export const textW = (t: string) => [...t].reduce((w, ch) => w + (GLYPH_W[ch] ?? CHIP_CHAR_W), 0) * 1.02;
/** Width a chip or box needs for its longest line at full size. */
export const needW = (c: Change) =>
  c.entries
    ? Math.ceil(Math.max(...c.entries.map((e) => Math.max(textW(e.head), e.sub ? textW(e.sub) + SUB_INDENT + BULLET_W : 0)))) + BOX_PAD
    : Math.ceil(Math.max(...(c.lines ?? [c.text]).map(textW))) + CHIP_PAD;
/**
 * Gives every chip and extras box on a sheet one width: what its longest line needs, at least CHIP_W
 * and at most `max` (past that, only that line's text is drawn a little smaller).
 */
export function evenChips(all: Change[], max = CHIP_MAX_W, min = CHIP_W): void {
  const w = Math.min(max, Math.max(min, ...all.map(needW)));
  for (const c of all) {
    c.w = w;
    if (c.entries)
      c.rows = c.entries.flatMap((e) => [
        ...wrapLine(e.head, w, 0, CONT_INDENT, false),
        ...(e.sub ? wrapLine(e.sub, w, SUB_INDENT, SUB_INDENT + BULLET_W, true) : []),
      ]);
  }
}

/** A kind under its extra ("• Grape" under "Jelly ×2"): indented this far, then a bullet in a gutter this wide. */
export const SUB_INDENT = 6;
export const BULLET_W = 7;
/** Where a line too long for the box carries on. */
export const CONT_INDENT = 8;
/** The extras box's side padding plus border (3 px and 1 px a side). */
export const BOX_PAD = 8;

/** One line of the extras box as drawn: indented `indent` px, a bullet first when `bullet`. */
export interface BoxRow {
  text: string;
  indent: number;
  bullet: boolean;
}
/**
 * One line of text in a box `w` wide: as is when it fits at full size, else broken at spaces with the
 * rest carried on at `rest` px in, so the text is never shrunk. `first`: the first line's indent (and a
 * bullet before it when `bullet`).
 */
function wrapLine(t: string, w: number, first: number, rest: number, bullet: boolean): BoxRow[] {
  const room = (indent: number, b: boolean) => w - BOX_PAD - indent - (b ? BULLET_W : 0);
  const fits = (s: string, row: number) => Math.ceil(textW(s)) <= (row === 0 ? room(first, bullet) : room(rest, false));
  if (fits(t, 0)) return [{ text: t, indent: first, bullet }];
  const out: BoxRow[] = [];
  // A count ("×2") stays with the word before it, never alone on a line.
  const words = t.split(' ').reduce<string[]>((ws, x) => (x.startsWith('×') && ws.length ? [...ws.slice(0, -1), `${ws[ws.length - 1]} ${x}`] : [...ws, x]), []);
  for (const word of words) {
    const last = out[out.length - 1];
    if (last && fits(`${last.text} ${word}`, out.length - 1)) last.text = `${last.text} ${word}`;
    else out.push(out.length ? { text: word, indent: rest, bullet: false } : { text: word, indent: first, bullet });
  }
  return out;
}
/** Clear space between the chair pill (on the table edge) and the first chip. */
export const CHAIR_GAP = 6;
const CHIP_GAP = 3;
/** The extras box: one line per extra, 13 px each, inside 2 px padding and a 1 px border. */
export const BOX_LINE_H = 13;
/** Height of one chip, or of the extras box. */
export const itemH = (c: Change) => (c.lines ? 2 + 4 + (c.rows ?? c.entries ?? c.lines).length * BOX_LINE_H : CHIP_H);
/** Width of one chip, or of the extras box: the sheet's (see evenChips). */
export const chipW = (c?: Change) => c?.w ?? CHIP_W;
export const chipsH = (cs: Change[]) => (cs.length ? stackH(cs) + NAME_GAP : 0);
/** Chips stacked on their own (a setup-only label). */
export const stackH = (cs: Change[]) => (cs.length ? cs.reduce((h, c) => h + itemH(c), 0) + (cs.length - 1) * CHIP_GAP : 0);

/** Pill order on every label, first next to the name: milk, juice, tea, anything else, then water. */
const PILL_RANK: Record<string, number> = { milk: 0, juice: 1, tea: 2, other: 3, water: 4, ro: 5, hot: 6 };

/**
 * One pill per drink: everything the server pours (on Supper's sheet also RO water's glass and
 * hot water's pitcher). Coffee isn't shown (everyone is offered it); tea has no cup band (a mug isn't filled).
 */
export function serverPills(r: Resident, meal: string, beverages: Beverage[], opts: { adds?: boolean } = {}): Pill[] {
  const p = prefsOf(r, meal);
  if (!p) return [];
  // [order, pill, cup it's served in] — the cup decides the + square on Supper's sheet.
  const ranked: [number, Pill, string][] = [];
  const items = { push: (rank: number, x: Pill, served = '') => ranked.push([rank, x, served]) };
  const together = pouredTogether(p.drinks);
  let shown = false;
  for (const d of p.drinks) {
    const bev = beverages.find((b) => b.siteId === r.siteId && b.name === d.beverage);
    if (bev?.kind === 'coffee') continue;
    // Two of the same drink are poured together: one pill with the drink's name and the cup it goes in.
    if (together && d.beverage === together && d.slot === 'drink') {
      if (shown) continue;
      shown = true;
    }
    const short = bev?.shortLabel || d.beverage;
    const pair = !!together && d.beverage === together && d.slot === 'drink';
    // The cup it's actually served in (a poured-together pair goes into one glass or to-go cup).
    const served = pair ? pouredInto(p.drinks)! : d.drinkware;
    items.push(PILL_RANK[bev?.kind ?? 'other'] ?? PILL_RANK.other!, {
      cap: short,
      bg: bev?.color ?? PLAIN,
      color: bev?.textColor.toUpperCase() === '#FFFFFF' ? '#FFFFFF' : '#111827',
      // Only a glass or to-go cup comes in halves; two halves poured together make a full one.
      half: !pair && d.amount === 'Half' && hasAmount(served),
      // Tea's mug isn't filled by the server, so its band says which tea instead ("Green Tea" → GREEN).
      cup: bev?.kind === 'tea' ? (d.tea ? d.tea.replace(/ Tea$/, '') : null) : served === 'Mug' ? null : cupTag(served),
    }, served);
  }
  // On Supper's sheet an extra glass (for water) is a pill too, so the server fills it and setup adds it.
  if (opts.adds) for (const d of p.drinks) if (d.extraGlass) items.push(PILL_RANK.water!, { cap: 'Water', bg: PLAIN, color: '#111827', half: false, cup: 'Glass' }, 'Glass');
  // RO water is rare: on a server sheet it's a small RO pill on the table under the name (see serverRoom),
  // so the label keeps room for just two drinks. On Supper's sheet it's a pill, since setup adds the glass.
  if (opts.adds && p.roWater) items.push(PILL_RANK.ro!, { cap: 'RO water', bg: PLAIN, color: '#111827', half: false, cup: 'Glass' }, 'Glass');
  // Hot water comes in a pitcher, not poured by the server: only on Supper's sheet, where it's also setup.
  if (opts.adds && p.hotWater) items.push(PILL_RANK.hot!, { cap: 'Hot water', bg: PLAIN, color: '#111827', half: false, cup: 'Pitcher' }, 'added');
  // The same order at every seat (stable within a kind: drink 1 before drink 2).
  const sorted = ranked.sort((a, b) => a[0] - b[0]);
  if (!opts.adds) return sorted.map(([, x]) => x);
  // Which cups are added to the usual setting (a glass and a mug), as the setup sheet counts them:
  // the first thing served in a glass (a drink first, else RO water or the water glass) uses the
  // usual glass; every other glass, juice glass, to-go cup and pitcher is added. Mugs never are.
  let usualGlass = false;
  return sorted.map(([, x, served]) => {
    if (served === 'Glass' && !usualGlass) {
      usualGlass = true;
      return x;
    }
    return served && served !== 'Mug' ? { ...x, plus: true } : x;
  });
}

/**
 * A server sheet: tables keep their order and spread out so every label has a clear gap to the
 * next table's, sized by what's actually at each seat. If a section is too full for that at full
 * size, every label on the sheet shrinks by the same amount (never below MIN_SHEET_SCALE).
 */
/**
 * What a sheet draws at each seat: 'server' names and drinks; 'setup' the setup chips (with chair
 * pills, the no-mug dot and creamer tint); 'both' all of it (Supper). With shared, a seat keeps
 * room for the bigger of its setup and server labels, so a meal's setup and server sheets put every
 * table in the same place (Breakfast).
 */
export type SeatDraw = 'server' | 'setup' | 'both';

export function serverRoom(T: DiningTable[], occupant: Occupant, meal: string, beverages: Beverage[], opts: { draw?: SeatDraw; shared?: boolean; area?: Area; probe?: boolean; maxScale?: number } = {}): ServerRoom {
  const area = opts.area ?? LETTER_AREA;
  const draw = opts.draw ?? 'server';
  const pillsAt = new Map<string, Pill[]>();
  const chipsAt = new Map<string, Change[]>();
  const setupAt = new Map<string, Change[]>();
  const roomAt = new Map<string, number>();
  for (const t of T) seatGeom(t.shape).forEach((_, i) => {
    const r = occupant(t.id, i);
    if (!r) return;
    const key = `${t.id}:${i}`;
    // Supper's sheet: + squares on added cups instead of +Glass chips, so only the extras are chips.
    const pills = serverPills(r, meal, beverages, { adds: draw === 'both' });
    const setup = setupChanges(r, meal);
    pillsAt.set(key, draw === 'setup' ? [] : pills);
    chipsAt.set(key, draw === 'both' ? extraChips(r, meal) : draw === 'setup' ? setup : []);
    setupAt.set(key, setup);
  });
  // No wider than a seat here: a wider label is drawn smaller, and the chips would end up shorter than the chair marks.
  // Done before each seat's room is reserved: a long extra that wraps makes its box taller. The setup
  // chips are evened too, so a server sheet sharing the setup sheet's layout reserves the same room.
  // A shared layout's chips are always a seat wide, so the extras box wraps the same whatever drinks add.
  evenChips([...[...chipsAt.values()].flat(), ...[...setupAt.values()].flat()], SEAT_W, opts.shared ? SEAT_W : CHIP_W);
  // Rule: every seat keeps room for a name and two drinks, seated or not (see lhOf below).
  const minRoom = draw === 'setup' && !opts.shared ? 0 : TWO_DRINKS_H;
  for (const t of T) seatGeom(t.shape).forEach((_, i) => {
    const r = occupant(t.id, i);
    if (!r) return;
    const key = `${t.id}:${i}`;
    const serverH = labelH(pillsAt.get(key) ?? []);
    const chips = chipsAt.get(key) ?? [];
    const extra = draw === 'server' && !opts.shared ? 0 : tagLead(r.chair);
    // The chair mark's extra lead goes on top of the two-drink minimum, so it never decides whether drinks move things.
    roomAt.set(key, extra + Math.max(minRoom, draw === 'both' ? serverH + chipsH(chips) : opts.shared || draw === 'setup' ? Math.max(serverH, twoDrinkStackH(setupAt.get(key) ?? [])) : serverH));
  });
  // Each seat keeps room for its own label only (an empty seat none), so a sheet uses its page instead of
  // holding space for drinks nobody has; the tables keep their arrangement, the spacing follows who's seated.
  // With chair pills drawn, labels start past the pill and a clear gap.
  const lead = draw === 'server' ? 0 : 0.5 + CHAIR_GAP;
  // Rule: every seat keeps room for a name and two drinks, seated or not, so a sheet's proportions and size
  // come from the room alone and stay the same whoever sits where (a table by the wall sits far enough in
  // for them). A seat whose label needs more (Supper's extras) gets that.
  const lhOf = new Map(T.map((t) => [t.id, (i: number) => { const r = roomAt.get(`${t.id}:${i}`) ?? minRoom; return r ? lead + r : 0; }]));
  // A server sheet's labels stay a seat wide on the page at any scale (see below).
  const fullW = draw === 'server';
  let sheetK = 1;
  let at = serverFit(T, lhOf, 1, area, fullW);
  if (crowded(T, at, lhOf, 1, fullW)) {
    // Only asking whether it fits at full size (see serverGrow): no need to find how much smaller.
    if (opts.probe) return { w: 0, h: 0, scale: 0, tables: [], labels: [], pills: [], mugs: [] };
    let lo = MIN_SHEET_SCALE;
    let hi = 1;
    let best = { k: MIN_SHEET_SCALE, at: serverFit(T, lhOf, MIN_SHEET_SCALE, area, fullW) };
    for (let n = 0; n < 7; n++) {
      const mid = (lo + hi) / 2;
      const m = serverFit(T, lhOf, mid, area, fullW);
      if (crowded(T, m, lhOf, mid, fullW)) hi = mid;
      else [lo, best] = [mid, { k: mid, at: m }];
    }
    [sheetK, at] = [Math.floor(best.k * 100) / 100, best.at];
  }
  // A meal's server sheets share one label size: the smallest any of its sections needs.
  if (opts.maxScale !== undefined && sheetK > opts.maxScale) [sheetK, at] = [opts.maxScale, serverFit(T, lhOf, opts.maxScale, area, fullW)];
  const tables: TableDraw[] = [];
  const labels: ServerLabel[] = [];
  const pills: SeatPill[] = [];
  const mugs: MugMark[] = [];
  for (const t of T) {
    let creamer = false;
    const round = t.shape === 'round';
    const tw = (round ? 92 : 182) * SG;
    const th = 92 * SG;
    const { x: cx, y: cy } = at.get(t.id)!;
    const a = (t.rotation * Math.PI) / 180;
    const c = Math.cos(a);
    const s = Math.sin(a);
    seatGeom(t.shape).forEach((g, i) => {
      const r = occupant(t.id, i);
      if (!r) return;
      const sx = cx + (g[0] * c - g[1] * s) * SG;
      const sy = cy + (g[0] * s + g[1] * c) * SG;
      const nx = g[2] * c - g[3] * s;
      const ny = g[2] * s + g[3] * c;
      const ang = edgeAngle(nx, ny);
      const items = pillsAt.get(`${t.id}:${i}`) ?? [];
      const chips = chipsAt.get(`${t.id}:${i}`) ?? [];
      // RO water: a small pill on the table just inside the edge, under the name, reading the same way.
      if (draw === 'server' && prefsOf(r, meal)?.roWater) {
        const inset = 13 * SG + 3 + RO_H / 2;
        const [px, py] = [sx - nx * inset, sy - ny * inset];
        const ro: MugMark = { l: px - RO_W / 2, t: py - RO_H / 2, w: RO_W, h: RO_H, ang, ro: true };
        if (round) {
          // Bent along the table's circle, a little under a quarter of it so neighbours keep a gap.
          const rr = Math.hypot(px - cx, py - cy);
          ro.w = Math.min(RO_W, (Math.PI * rr) / 2 - 8);
          ro.l = px - ro.w / 2;
          ro.arc = { ox: cx - ro.l, oy: cy - ro.t, r: rr, a: Math.atan2(ny, nx) };
        }
        mugs.push(ro);
      }
      if (draw !== 'server') {
        if (takesCreamer(r, meal)) creamer = true;
        // Chair pill on the table edge; a red dot on the table when the mug comes off.
        const m = edgeMarks(sx - nx * 13 * SG, sy - ny * 13 * SG, nx, ny, r.chair, noMug(r, meal), true, sheetK, t.shape === 'round' ? { cx, cy } : undefined);
        pills.push(m.pill);
        if (m.mug) mugs.push(m.mug);
      }
      // The sheet's scale; a little less if a pill or chip is wider than a seat (the name is cut short instead).
      const pw = Math.max(PILL_W, ...items.map(pillW));
      const k = Math.floor(sheetK * Math.min(1, SEAT_W / Math.max(pw, ...chips.map(chipW))) * 100) / 100;
      const H = (draw === 'setup' ? stackH(chips) : labelH(items) + chipsH(chips)) * k;
      const off = -13 * SG + 3 + lead + (draw === 'server' ? 0 : tagLead(r.chair)) + H / 2;
      const ar = (ang * Math.PI) / 180;
      const outUp = nx * Math.sin(ar) - ny * Math.cos(ar) > 0;
      // A server sheet drawn smaller keeps its pills a seat wide on the page (only the text shrinks), so
      // they use the room the smaller scale frees up between neighbouring seats.
      const lw = draw === 'server' ? SEAT_W : SEAT_W * sheetK;
      labels.push({ tableId: t.id, l: sx + nx * off - lw / 2, t: sy + ny * off - H / 2, w: lw, h: H, ang, dir: outUp ? 'column-reverse' : 'column', name: draw === 'setup' ? '' : shortName(r), items, chips, pillW: draw === 'server' ? Math.max(pw, Math.floor(SEAT_W / k)) : pw, scale: k });
    });
    tables.push({
      id: t.id,
      number: t.number,
      l: cx - tw / 2,
      t: cy - th / 2,
      w: tw,
      h: th,
      radius: round ? '50%' : `${Math.max(3, Math.round(8 * SG))}px`,
      rotation: t.rotation,
      fontSize: 15,
      // With setup drawn, a table where anyone takes creamer is tinted, as on the setup sheet.
      bg: creamer ? '#EDE9FE' : '#F3F4F6',
      border: creamer ? '1.5px solid #6D28D9' : '1px solid #6B7280',
    });
  }
  return { w: area.w, h: area.h, scale: sheetK, tables, labels, pills, mugs };
}

/** One line in a server sheet's notes: who (by table) and their allergies, notes and ½ portion. */
export interface ServerNote {
  table: number;
  name: string;
  text: string;
}

/** The notes listed under a server sheet's drawing, by table then seat. */
export function serverNotes(T: DiningTable[], occupant: Occupant, meal: string): ServerNote[] {
  const out: ServerNote[] = [];
  for (const t of [...T].sort((a, b) => a.number - b.number)) {
    seatGeom(t.shape).forEach((_, i) => {
      const r = occupant(t.id, i);
      if (!r) return;
      const parts = [...r.notes.map((n) => n.text), ...(prefsOf(r, meal)?.portion === 'Half' ? ['½ portion'] : [])];
      if (parts.length) out.push({ table: t.number, name: shortName(r), text: parts.join(', ') });
    });
  }
  return out;
}

/** Room under a server sheet's drawing for its notes; more than this and the drawing shrinks to make room. */
export const NOTES_ROOM = 40;
export const NOTES_COLS = 3;
export const NOTES_LINE_H = 13;
const NOTES_CHARS_PER_LINE = 54; // a third of the page at 10.5 px, with margin

/** Height the notes take (heading, then lines in NOTES_COLS columns), in page pixels. */
export function notesHeight(notes: ServerNote[]): number {
  if (!notes.length) return 0;
  const lines = notes.reduce((n, x) => n + Math.ceil((`T${x.table} · ${x.name} — ${x.text}`.length) / NOTES_CHARS_PER_LINE), 0);
  return 6 + NOTES_LINE_H * (Math.ceil(lines / NOTES_COLS) + 1); // +1: the heading, and columns that don't balance exactly
}

// ---- Setup sheet ------------------------------------------------------------------------

export interface Change {
  text: string;
  bg: string;
  /** Text colour; dark unless set (−Mug is white on solid red). */
  color?: string;
  /** A dashed outline (Gone: the seat is kept, don't set it). */
  dashed?: boolean;
  /** The extras box: one line per extra (text is them joined, for reading aloud and tests). */
  lines?: string[];
  /** Drawn width, the same for every chip on a sheet (set by evenChips). */
  w?: number;
  /** The extras box's extras: the name and count, and a kind to list under it ("Jelly ×2" / "Grape"). */
  entries?: BoxEntry[];
  /** The extras box as drawn, line by line (set by evenChips). */
  rows?: BoxRow[];
}

/**
 * A resident's extras for a meal as one box, an extra per line, as written ("Banana", "Napkins ×2").
 * Backups ("else Apple") stay on the resident card; the sheets show only the first choice.
 */
export const extraChips = (r: Resident, meal: string): Change[] => {
  // In the order given (occupantFor puts them in the Settings list's order).
  const xs = prefsOf(r, meal)?.extras ?? [];
  const extras = xs.map((x) => extraText({ ...x, backup: null }));
  return extras.length ? [{ text: extras.join(', '), lines: extras, entries: xs.map(boxEntry), bg: EXTRA_BG }] : [];
};

/**
 * An extra in the setup box: an extra with kinds shows its name and count, the kind indented under it
 * with a bullet ("Jelly ×2" / "• Grape"). Fruit is just its kind ("Banana"). No backups.
 */
function boxEntry(x: Extra): BoxEntry {
  if (!x.variant || x.name === 'Fruit') return { head: extraText({ ...x, backup: null }) };
  // A bowl's kind names it, on one line: "Cereal Bowl", not a bulleted "Cereal" under "Bowl".
  if (x.name === 'Bowl') return { head: `${x.variant} Bowl${x.count > 1 ? ` ×${x.count}` : ''}` };
  return { head: `${x.name}${x.count > 1 ? ` ×${x.count}` : ''}`, sub: x.variant };
}
/** An extra in the setup box: its name and count; with kinds, the kind (bulleted) under it. */
export interface BoxEntry {
  head: string;
  sub?: string;
}

/** "Mug" on the table at a seat that has no coffee or tea: take the mug away. Solid red with white text, so it stands out (and prints dark). */
export const NO_MUG = { bg: '#DC2626', color: '#FFFFFF' };
/**
 * The RO water pill on a server sheet's table: a soft aqua with a grey outline, quieter than the drink
 * pills but enough colour to catch the eye as water (lighter and greener than 2% milk's blue).
 */
export const RO_PILL = { bg: '#A8E4EC', border: '1px solid #4B5563', color: '#111827', text: 'RO' };

/** No coffee or tea at this meal, so the usual mug comes off the table (hot water comes in a pitcher). */
export const noMug = (r: Resident, meal: string): boolean => !(prefsOf(r, meal)?.drinks ?? []).some((x) => x.drinkware === 'Mug');

/** A "Mug" marker on a table, just inside the edge at the seat, reading along the edge. */
export interface MugMark {
  l: number;
  t: number;
  w: number;
  h: number;
  ang: number;
  /** Supper's sheet: a small red dot instead of the word. */
  dot?: boolean;
  /** Server sheet: an "RO" pill instead (this resident has RO water), under their name inside the table. */
  ro?: boolean;
  /** Round tables: the RO pill curves along the table's circle (as a chair mark's `arc`). */
  arc?: { ox: number; oy: number; r: number; a: number };
}
/** Every seat's chair mark is one length on the table edge (all a seat's share of a small table allows): a thin plain
 * bar for an arm chair, and the words, as tall as the chips so they have room above and below, for "Armless" and "No chair". */
export const CHAIR_TAG_W = 46;
export const CHAIR_TAG_H = 16;
export const ARM_TAG_H = 8;
/** The arm chair's plain dark bar (someone sits here) is 80% of the length, shorter than the worded marks. */
export const ARM_TAG_LEN = 0.8;
export const chairTagH = (chair: Chair) => (CHAIR_PILL[chair].text ? CHAIR_TAG_H : ARM_TAG_H);
/** How much further out a seat's labels start than they would for a 7 px pill. */
const tagLead = (chair: Chair) => chairTagH(chair) / 2 - 3.5;
export const MUG_DOT = 7;
export const MUG_W = 26;
export const MUG_H = 12;
/** The RO pill: as long as a seat's share of the table edge comfortably allows (shorter on a round table's arc). */
export const RO_W = 44;
export const RO_H = 14;

/**
 * Where a seat's chair pill and "Mug" marker go: the pill centred on the table edge, lying along it,
 * and the marker on the table just inside it. (ex, ey) is the edge point, (nx, ny) the outward normal.
 */
function edgeMarks(ex: number, ey: number, nx: number, ny: number, chair: Chair, mug: boolean, dot = false, k = 1, round?: { cx: number; cy: number }): { pill: SeatPill; mug: MugMark | null } {
  // One length for every chair, lying along the edge (never upside down, so the words read); thin
  // without words. `k`: the scale the sheet's labels are drawn at, so the mark keeps its size next to the chips.
  const [cw, ch] = [CHAIR_TAG_W * (chair === 'arm' ? ARM_TAG_LEN : 1) * k, chairTagH(chair) * k];
  const pill: SeatPill = { l: ex - cw / 2, t: ey - ch / 2, w: cw, h: ch, ang: edgeAngle(nx, ny), chair, k };
  // On a round table the mark bends with the edge: its centre line is the table's circle. A little
  // shorter than a quarter of it, so the four seats' marks keep a gap between them.
  if (round) {
    const r = Math.hypot(ex - round.cx, ey - round.cy);
    pill.w = Math.min(pill.w, (Math.PI * r) / 2 - 8 * k);
    pill.arc = { ox: round.cx - pill.l, oy: round.cy - pill.t, r, a: Math.atan2(ny, nx) };
  }
  const [w, h] = dot ? [MUG_DOT, MUG_DOT] : [MUG_W, MUG_H];
  // The red dot sits a little further in, clear of the chair mark.
  const inset = Math.min(pill.w, pill.h) / 2 + (dot ? 5 : 2) + h / 2;
  return { pill, mug: mug ? { l: ex - nx * inset - w / 2, t: ey - ny * inset - h / 2, w, h, ang: edgeAngle(nx, ny), dot } : null };
}

/**
 * A seat's setup stack with room for two drinkware chips (+Glass, +Juice…) however many it has, so a
 * shared layout (Breakfast, Lunch) never moves when a resident's drinks change (0 to 2).
 */
export function twoDrinkStackH(cs: Change[]): number {
  const cups = cs.filter((c) => !c.lines && !c.entries).length;
  const pad: Change[] = Array.from({ length: Math.max(0, 2 - cups) }, () => ({ text: '+Glass', bg: '#86EFAC' }));
  return stackH([...pad, ...cs]);
}

/** Chips one above the other, in order (drinkware, then the extras box), so a seat's stack is one even column. */
export const chipRows = (items: Change[]): Change[][] => items.map((c) => [c]);
const rowW = (row: Change[]) => row.reduce((a, c) => a + chipW(c), 0) + (row.length - 1) * 4;
const rowH = (row: Change[]) => Math.max(...row.map(itemH));

/** Setup-sheet chip colour for a resident's extras (fruit, napkins, jelly…). */
export const EXTRA_BG = '#FEF3C7';

/**
 * What's added to the usual setting (one glass, one coffee mug) at a seat (green), then the
 * resident's extras (yellow). Taking the mug away is shown on the table instead (see noMug).
 */
/** The setup sheet is printed once and reused, so it says who's gone, and when part-timers are here. */
export const GONE_CHIP: Change = { text: 'Gone', bg: '#F3F4F6', dashed: true };
export const HERE_DAYS_BG = '#DBEAFE';

export function setupChanges(r: Resident, meal: string): Change[] {
  // Gone until further notice: their seat is kept, but nothing is set there.
  if (r.status === 'gone') return [{ ...GONE_CHIP }];
  const days: Change[] = r.goneDays.length ? [{ text: `Here ${hereDaysText(r.goneDays)}`, bg: HERE_DAYS_BG }] : [];
  return [...days, ...settingChanges(r, meal)];
}

function settingChanges(r: Resident, meal: string): Change[] {
  const p = prefsOf(r, meal);
  const dr = p?.drinks ?? [];
  // Hot water comes in a pitcher, not a mug.
  // Two halves of the same drink are poured together: one glass instead of two juice
  // glasses, or one to-go cup instead of two.
  const into = pouredInto(dr);
  // The usual setting has one glass. It holds the first drink served in a glass (milk, a full
  // glass of juice, a juice pair poured together), or else RO water / the water glass; every
  // further glass (drinks, an extra glass for water, RO water) adds one.
  const glassDrinks = dr.filter((x) => x.slot === 'drink' && x.drinkware === 'Glass').length + (into === 'Glass' ? 1 : 0);
  const extraGlass = Math.max(0, glassDrinks + dr.filter((x) => x.extraGlass).length + (p?.roWater ? 1 : 0) - 1);
  const juice = dr.filter((x) => x.drinkware === 'Juice glass').length - (into === 'Glass' ? 2 : 0);
  const togo = dr.filter((x) => x.drinkware === 'To-go cup').length - (into === 'To-go cup' ? 1 : 0);
  const pitcher = dr.filter((x) => x.drinkware === 'Milk pitcher').length + (p?.hotWater ? 1 : 0);
  const out: Change[] = [];
  const add = (n: number, word: string) => {
    if (n > 0) out.push({ text: `+${n > 1 ? `${n} ` : ''}${word}`, bg: '#86EFAC' });
  };
  add(extraGlass, extraGlass > 1 ? 'Glasses' : 'Glass');
  add(juice, 'Juice');
  add(togo, 'To-Go');
  add(pitcher, pitcher > 1 ? 'Pitchers' : 'Pitcher');
  // Extras for this meal, as written ("Banana", "Napkins ×2"), in their own colour after the drinkware.
  out.push(...extraChips(r, meal));
  return out;
}

export const takesCreamer = (r: Resident, meal: string) => !!prefsOf(r, meal)?.drinks.some((d) => d.creamer);

/** Seat mark, one length for all: a thin dark grey bar for an arm chair, light grey "Armless", red "No chair" (take it away). */
export const CHAIR_PILL: Record<Chair, { bg: string; border: string; color?: string; text?: string }> = {
  arm: { bg: '#4B5563', border: '1px solid #4B5563' },
  // Light grey with a dark outline and the word: a lighter shade of the arm chair's grey (less of a chair),
  // set apart from it by the outline and text. Red stays the only colour on the edge.
  no_arm: { bg: '#E5E7EB', border: '1.5px solid #111827', color: '#111827', text: 'Armless' },
  none: { bg: '#DC2626', border: '1px solid #111827', color: '#FFFFFF', text: 'No chair' },
};

export interface SeatPill {
  l: number;
  t: number;
  w: number;
  h: number;
  ang: number;
  chair: Chair;
  /** Drawn at this scale (its words too): the sheet's label scale, 1 on most sheets. */
  k?: number;
  /** Round tables: the mark curves along the table's circle (centre relative to l/t, radius, seat direction in radians). */
  arc?: { ox: number; oy: number; r: number; a: number };
}

export interface ChangeLabel {
  /** The table whose seat this is. */
  tableId: string;
  /** The chips in rows, side by side where the seat has room. */
  rows: Change[][];
  l: number;
  t: number;
  w: number;
  h: number;
  ang: number;
  items: Change[];
}

export interface SetupRoom {
  w: number;
  h: number;
  tables: TableDraw[];
  titles: { l: number; t: number; text: string }[];
  dividers: { l: number; h: number }[];
  pills: SeatPill[];
  /** "Mug" markers on the tables, at seats with no coffee or tea. */
  mugs: MugMark[];
  changes: ChangeLabel[];
  /** Drawn at this scale: larger than 1 when the page has room to spare (see setupRoom), less when the sections' chips need more width than it has. */
  scale: number;
}

/** Tables (and their seats) are drawn this much larger than true scale, so seats on one table don't crowd. */
const TG = 1.35;

/** Clear space kept between one table's chips and the next table (and its chips) on the setup sheet. */
export const SETUP_GAP = 12;

type AABB = { x0: number; x1: number; y0: number; y1: number };
const tableAABB = (t: TableDraw): AABB => {
  const a = (t.rotation * Math.PI) / 180;
  const hw = (Math.abs(Math.cos(a)) * t.w + Math.abs(Math.sin(a)) * t.h) / 2;
  const hh = (Math.abs(Math.sin(a)) * t.w + Math.abs(Math.cos(a)) * t.h) / 2;
  const cx = t.l + t.w / 2;
  const cy = t.t + t.h / 2;
  return { x0: cx - hw, x1: cx + hw, y0: cy - hh, y1: cy + hh };
};
const labelAABB = (L: { l: number; t: number; w: number; h: number; bw: number; bh: number }): AABB => {
  const cx = L.l + L.w / 2;
  const cy = L.t + L.h / 2;
  return { x0: cx - L.bw / 2, x1: cx + L.bw / 2, y0: cy - L.bh / 2, y1: cy + L.bh / 2 };
};

/**
 * Setup sheet: each table moves together with its seat pills and change labels. Neighbours in a
 * row whose chips come within SETUP_GAP slide apart sideways (rows and order stay as in the room).
 * Then each section takes the width its tables and chips need, side by side; spare width is shared
 * out. Returns the room's width, which is more than PW only when the sheet must be drawn smaller.
 */
function spreadSetupTables(
  out: SetupRoom,
  labels: { l: number; t: number; w: number; h: number; bw: number; bh: number; tix: number }[],
  pillTix: number[],
  mugTix: number[],
  secOf: number[],
  titles: string[],
  PW: number,
  H: number,
): { w: number; h: number } {
  const n = out.tables.length;
  const move = (i: number, dx: number) => {
    out.tables[i]!.l += dx;
    for (const L of labels) if (L.tix === i) L.l += dx;
    out.pills.forEach((p, k) => {
      if (pillTix[k] === i) p.l += dx;
    });
    out.mugs.forEach((p, k) => {
      if (mugTix[k] === i) p.l += dx;
    });
  };
  const parts = (i: number): AABB[] => [tableAABB(out.tables[i]!), ...labels.filter((L) => L.tix === i).map(labelAABB)];
  const cx = (i: number) => out.tables[i]!.l + out.tables[i]!.w / 2;
  for (let it = 0; it < 200; it++) {
    let moved = false;
    const P = Array.from({ length: n }, (_, i) => parts(i));
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        if (secOf[i] !== secOf[j]) continue;
        for (const a of P[i]!) {
          for (const b of P[j]!) {
            const ox = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) + SETUP_GAP;
            const oy = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) + SETUP_GAP;
            if (ox <= 0 || oy <= 0) continue;
            // Only ever sideways: tables stay in their rows, lined up as in the room.
            const d = (Math.min(ox, 6) / 2) * (cx(i) <= cx(j) ? -1 : 1);
            move(i, d);
            move(j, -d);
            moved = true;
          }
        }
      }
    }
    if (!moved) break;
  }
  const roomH = H;
  // Sections side by side, each as wide as its tables and chips need.
  const PADX = 16;
  const secs = titles.map((_, k) => {
    const ps = out.tables.flatMap((_, i) => (secOf[i] === k ? parts(i) : []));
    return ps.length ? { x0: Math.min(...ps.map((p) => p.x0)), x1: Math.max(...ps.map((p) => p.x1)) } : { x0: 0, x1: 0 };
  });
  const need = secs.reduce((a, e) => a + e.x1 - e.x0 + 2 * PADX, 0);
  const extra = Math.max(0, PW - need) / titles.length;
  out.titles = [];
  out.dividers = [];
  let cur = 0;
  secs.forEach((e, k) => {
    const dx = cur + PADX + extra / 2 - e.x0;
    for (let i = 0; i < n; i++) if (secOf[i] === k) move(i, dx);
    out.titles.push({ l: cur + 12, t: 8, text: titles[k]! });
    if (k > 0) out.dividers.push({ l: cur, h: roomH });
    cur += e.x1 - e.x0 + 2 * PADX + extra;
  });
  return { w: cur, h: roomH };
}

/**
 * Every open section side by side on one 11 × 17 floor plan. Rows line up across
 * sections; a section with fewer rows uses the first and last shared heights.
 */
/** How much larger than its layout a setup sheet may be drawn, tried largest first. */
const SETUP_GROW = [1.6, 1.45, 1.3, 1.15];

export function setupRoom(sections: OpenSection[], allTables: DiningTable[], occupant: Occupant, meal: string, PW: number, PH: number): SetupRoom {
  // Room to spare: lay it out for a smaller page and draw it that much larger (tables, chips and chair
  // marks alike), as large as still fits without anything being squeezed, so nothing is lost in white space.
  for (const z of SETUP_GROW) {
    // Tables grow with everything else (laid out z times larger against the smaller page), so a round
    // table's quarter of edge still fits its chair mark's words.
    const r = buildSetupRoom(sections, allTables, occupant, meal, PW / z, PH / z, TG * z);
    if (r.scale >= 1) return { ...r, scale: z };
  }
  const first = buildSetupRoom(sections, allTables, occupant, meal, PW, PH);
  if (first.scale >= 1) return first;
  // Crowded, so drawn smaller to fit the width: lay it out again with the height it will have once
  // scaled, rows spread as far apart as that allows (not just 1.8×), so the sheet fills the page
  // instead of a strip across the top.
  const r = buildSetupRoom(sections, allTables, occupant, meal, PW, PH / first.scale, TG, Infinity);
  return { ...r, scale: Math.min(r.scale, Math.floor((PH / (r.h + 2)) * 100) / 100) };
}

function buildSetupRoom(sections: OpenSection[], allTables: DiningTable[], occupant: Occupant, meal: string, PW: number, PH: number, tg = TG, stretch = 1.8): SetupRoom {
  const pad = 30;
  const secTables = sections.map((s) => allTables.filter((t) => t.section === s.section));
  // Every seat's chips first, so they all get the sheet's one width before anything is placed.
  const itemsAt = new Map<string, Change[]>();
  for (const t of secTables.flat())
    seatGeom(t.shape).forEach((_, i) => {
      const r = occupant(t.id, i);
      if (r) itemsAt.set(`${t.id}:${i}`, setupChanges(r, meal));
    });
  evenChips([...itemsAt.values()].flat());
  const ay = new Map(allTables.map((t) => [t.id, t.y]));
  if (sections.length > 1) {
    const rowsBySec = secTables.map((ts) => rowsOf(ts)).filter((r) => r.length);
    const nMax = Math.max(...rowsBySec.map((r) => r.length));
    const mid = (row: DiningTable[]) => row.reduce((a, t) => a + t.y, 0) / row.length;
    const full = rowsBySec.filter((r) => r.length === nMax);
    const target: number[] = [];
    for (let i = 0; i < nMax; i++) target.push(full.reduce((a, r) => a + mid(r[i]!), 0) / full.length);
    for (const rows of rowsBySec) {
      rows.forEach((row, i) => {
        const to = target[rows.length === 1 ? Math.floor(nMax / 2) : Math.round((i * (nMax - 1)) / (rows.length - 1))]!;
        const d = to - mid(row);
        for (const t of row) ay.set(t.id, t.y + d);
      });
    }
  }
  const boxes = sections
    .map((s, i) => ({ s, ts: secTables[i]! }))
    .filter((b) => b.ts.length)
    .map((b) => ({
      ...b,
      x0: Math.min(...b.ts.map((t) => t.x - footprint(t)[0])) - pad,
      x1: Math.max(...b.ts.map((t) => t.x + footprint(t)[0])) + pad,
      y0: Math.min(...b.ts.map((t) => ay.get(t.id)! - footprint(t)[1])),
      y1: Math.max(...b.ts.map((t) => ay.get(t.id)! + footprint(t)[1])),
    }));
  const out: SetupRoom = { w: 0, h: 0, tables: [], titles: [], dividers: [], pills: [], mugs: [], changes: [], scale: 1 };
  if (!boxes.length) return out;
  const y0 = Math.min(...boxes.map((b) => b.y0)) - pad - 24;
  const y1 = Math.max(...boxes.map((b) => b.y1)) + pad;
  const totalW = boxes.reduce((a, b) => a + (b.x1 - b.x0), 0);
  const totalH = y1 - y0;
  const sc = Math.min(PW / totalW, PH / totalH);
  // Rows spread apart vertically to fill the page; table sizes and left-to-right spacing stay true.
  const fy = Math.max(sc, Math.min(PH / totalH, sc * stretch));
  const labels: (Omit<ChangeLabel, 'tableId'> & { bw: number; bh: number; tix: number; nx: number; ny: number; out0: number })[] = [];
  const pillTix: number[] = []; // which table each seat pill belongs to
  const mugTix: number[] = []; // and each "Mug" marker
  const secOf: number[] = []; // each table's section (index into boxes)

  let ox = 0;
  boxes.forEach((b, bi) => {
    const offX = ox - b.x0 * sc;
    const offY = -y0 * fy;
    out.titles.push({ l: ox + 12, t: 8, text: b.s.label });
    if (bi > 0) out.dividers.push({ l: ox, h: totalH * fy });
    for (const t of b.ts) {
      const round = t.shape === 'round';
      const tw = (round ? 92 : 182) * sc * tg;
      const th = 92 * sc * tg;
      const cx = offX + t.x * sc;
      const cy = offY + ay.get(t.id)! * fy;
      const a = (t.rotation * Math.PI) / 180;
      const c = Math.cos(a);
      const s = Math.sin(a);
      let creamer = false;
      seatGeom(t.shape).forEach((g, i) => {
        const r = occupant(t.id, i);
        if (!r) return;
        if (takesCreamer(r, meal)) creamer = true;
        const sx = cx + (g[0] * c - g[1] * s) * sc * tg;
        const sy = cy + (g[0] * s + g[1] * c) * sc * tg;
        const nx = g[2] * c - g[3] * s;
        const ny = g[2] * s + g[3] * c;
        const edge = 13 * sc * tg; // seat point → table edge
        const ex = sx - nx * edge;
        const ey = sy - ny * edge;
        // Chair pill centred on the table edge; a red dot on the table inside it when there's no coffee or tea.
        const m = edgeMarks(ex, ey, nx, ny, r.chair, noMug(r, meal), true, 1, round ? { cx, cy } : undefined);
        out.pills.push(m.pill);
        pillTix.push(out.tables.length);
        if (m.mug) {
          out.mugs.push(m.mug);
          mugTix.push(out.tables.length);
        }
        const items = itemsAt.get(`${t.id}:${i}`) ?? [];
        if (!items.length) return;
        const rows = chipRows(items);
        const w = Math.max(...rows.map(rowW));
        const h = rows.reduce((a, row) => a + rowH(row), 0) + (rows.length - 1) * 3;
        // The block runs along the table edge (never upside down), just outside it.
        const la = edgeAngle(nx, ny);
        // Past the chair pill (half of it sticks out of the edge), then a clear gap.
        const gx = ex + nx * (3.5 + tagLead(r.chair) + CHAIR_GAP + h / 2);
        const gy = ey + ny * (3.5 + tagLead(r.chair) + CHAIR_GAP + h / 2);
        const lr = (la * Math.PI) / 180;
        const bw = Math.abs(Math.cos(lr)) * w + Math.abs(Math.sin(lr)) * h;
        const bh = Math.abs(Math.sin(lr)) * w + Math.abs(Math.cos(lr)) * h;
        // nx, ny, out0: the way out from the table, and how far out the block starts (it's never pushed back in).
        // Drinkware nearest the table, the extras box outside it: the stack reads top to bottom, so on
        // a seat whose way out is "up" on the turned block (the top of a table), it's turned around.
        const outUp = nx * Math.sin(lr) - ny * Math.cos(lr) > 0;
        labels.push({ l: gx - w / 2, t: gy - h / 2, w, h, ang: la, bw, bh, items, rows: outUp ? [...rows].reverse() : rows, tix: out.tables.length, nx, ny, out0: gx * nx + gy * ny });
      });
      secOf.push(bi);
      out.tables.push({
        id: t.id,
        number: t.number,
        l: cx - tw / 2,
        t: cy - th / 2,
        w: tw,
        h: th,
        radius: round ? '50%' : `${Math.max(3, Math.round(8 * sc))}px`,
        rotation: t.rotation,
        fontSize: 15,
        bg: creamer ? '#EDE9FE' : '#FFFFFF',
        border: creamer ? '1.5px solid #6D28D9' : '1.5px solid #4B5563',
      });
    }
    ox += (b.x1 - b.x0) * sc;
  });


  // First each table's chips settle: when two label blocks (or a label and another table) touch,
  // slide them apart a few px at a time. Overlaps are found on the blocks as drawn, turned with their
  // table (a 45° table's straight-up box is far bigger than its chips, and pushing those apart threw
  // chips off their seat), and a block is never pushed back toward its own table, onto the chair marks.
  type OBB = { cx: number; cy: number; hw: number; hh: number; ax: [number, number]; ay: [number, number] };
  const obb = (cx: number, cy: number, w: number, h: number, deg: number): OBB => {
    const a = (deg * Math.PI) / 180;
    return { cx, cy, hw: w / 2, hh: h / 2, ax: [Math.cos(a), Math.sin(a)], ay: [-Math.sin(a), Math.cos(a)] };
  };
  const tobb = out.tables.map((t) => obb(t.l + t.w / 2, t.t + t.h / 2, t.w, t.h, t.rotation));
  const lobb = (L: (typeof labels)[number]) => obb(L.l + L.w / 2, L.t + L.h / 2, L.w, L.h, L.ang);
  const G = 4;
  // The smallest move (along one of the two boxes' sides) that leaves a clear gap of G, or null if they don't touch.
  const sep = (A: OBB, B: OBB): { x: number; y: number; d: number } | null => {
    const r = (o: OBB, u: [number, number]) => Math.abs(o.hw * (o.ax[0] * u[0] + o.ax[1] * u[1])) + Math.abs(o.hh * (o.ay[0] * u[0] + o.ay[1] * u[1]));
    let best: { x: number; y: number; d: number } | null = null;
    for (const u of [A.ax, A.ay, B.ax, B.ay]) {
      const dist = (A.cx - B.cx) * u[0] + (A.cy - B.cy) * u[1];
      const over = r(A, u) + r(B, u) + G - Math.abs(dist);
      if (over <= 0) return null;
      if (!best || over < best.d) best = { x: u[0] * (dist < 0 ? -1 : 1), y: u[1] * (dist < 0 ? -1 : 1), d: over };
    }
    return best;
  };
  const nudge = (L: (typeof labels)[number], dx: number, dy: number) => {
    L.l += dx;
    L.t += dy;
    const back = L.out0 - ((L.l + L.w / 2) * L.nx + (L.t + L.h / 2) * L.ny);
    if (back > 0) {
      L.l += L.nx * back;
      L.t += L.ny * back;
    }
  };
  for (let it = 0; it < 80; it++) {
    let moved = false;
    for (let i = 0; i < labels.length; i++) {
      const A = labels[i]!;
      for (let j = i + 1; j < labels.length; j++) {
        const B = labels[j]!;
        const m = sep(lobb(A), lobb(B));
        if (m) {
          const k = Math.min(m.d, 6) / 2;
          nudge(A, m.x * k, m.y * k);
          nudge(B, -m.x * k, -m.y * k);
          moved = true;
        }
      }
      tobb.forEach((B, k) => {
        if (k === A.tix) return; // labels are built outside their own table already
        const m = sep(lobb(A), B);
        if (m) {
          nudge(A, m.x * Math.min(m.d, 6), m.y * Math.min(m.d, 6));
          moved = true;
        }
      });
    }
    if (!moved) break;
  }
  // Then tables (each with its settled chips) slide apart so neighbours keep a clear gap.
  const { w: roomW, h: roomH } = spreadSetupTables(out, labels, pillTix, mugTix, secOf, boxes.map((b) => b.s.label), PW, totalH * fy);
  out.changes = labels.map(({ l, t, w, h, ang, items, rows, tix }) => ({ tableId: out.tables[tix]!.id, l, t, w, h, ang, items, rows }));
  out.w = Math.round(roomW);
  out.scale = Math.min(1, Math.floor(Math.min(PW / roomW, PH / roomH) * 100) / 100);
  out.h = Math.round(roomH);
  return out;
}

// ---- Developer stress test ---------------------------------------------------------------

/**
 * The mockup's "Stress test": a resident with two drinks (half cranberry juice,
 * chocolate milk with an extra glass, no coffee) at every seat. Used by the spacing
 * test and, in dev builds only, by `?stress` in the URL. Not offered to users.
 */
export function stressOccupant(meal: string, opts: { heavy?: boolean } = {}): Occupant {
  const r: Resident = {
    id: '__stress',
    siteId: 'BE',
    first: 'Agatha',
    last: 'H',
    nickname: null,
    chair: 'arm',
    apt: null,
    diabetic: false,
    status: 'here',
    goneDays: [],
    archived: false,
    notes: [{ id: 'sn', text: 'No nuts' }],
    attends: [meal as never],
    onPlan: [meal as never],
    prefs: {
      [meal]: {
        roWater: false,
        hotWater: false,
        portion: 'Full',
        extras: [],
        drinks: [
          { id: 's1', slot: 'drink', beverage: 'Cranberry Juice', tea: null, drinkware: 'Juice glass', amount: 'Half', extraGlass: false, creamer: false },
          { id: 's2', slot: 'drink', beverage: 'Chocolate Milk', tea: null, drinkware: 'Glass', amount: 'Full', extraGlass: true, creamer: false },
        ],
      },
    },
  };
  if (!opts.heavy) return () => r;
  // The test app's Stress test: every seat also has RO water and three extras (one with a kind, one
  // with a backup), and the chairs take turns: arm chair, armless, no chair.
  const heavy: Resident = {
    ...r,
    prefs: {
      [meal]: {
        ...prefsOf(r, meal)!,
        roWater: true,
        extras: [
          { id: 'x1', name: 'Napkins', variant: null, backup: null, count: 2 },
          { id: 'x2', name: 'Jelly', variant: 'Grape', backup: 'Strawberry', count: 2 },
          { id: 'x3', name: 'Fruit', variant: 'Banana', backup: null, count: 1 },
        ],
      },
    },
  };
  const chairs: Resident['chair'][] = ['arm', 'no_arm', 'none'];
  const bySeat = chairs.map((chair) => ({ ...heavy, chair }));
  return (_t, seat) => bySeat[seat % 3]!;
}

/**
 * The test app's "2 drinks" stress test: the real seating, chairs and extras, but every resident has
 * two drinks the server pours (their own first, then sample ones), to check each place's room for two;
 * with `ro`, everyone has RO water too.
 */
export function twoDrinksOccupant(occupant: Occupant, meal: string, beverages: Beverage[], opts: { ro?: boolean } = {}): Occupant {
  const apple: Drink = { id: 's3', slot: 'drink', beverage: 'Apple Juice', tea: null, drinkware: 'Juice glass', amount: 'Half', extraGlass: false, creamer: false };
  const sample = [...prefsOf(stressOccupant(meal)('', 0)!, meal)!.drinks, apple].map((d) => ({ ...d, extraGlass: false }));
  const done = new Map<Resident, Resident>();
  return (t, seat) => {
    const r = occupant(t, seat);
    if (!r) return null;
    let out = done.get(r);
    if (!out) {
      const p: MealPrefs = prefsOf(r, meal) ?? { roWater: false, hotWater: false, portion: 'Full', extras: [], drinks: [] };
      // Coffee is never drawn on the sheets, so it's kept and doesn't count; samples are ones they
      // don't already have (two of the same would be poured together as one pill).
      const isCoffee = (d: Drink) => d.slot === 'coffee' || beverages.find((b) => b.siteId === r.siteId && b.name === d.beverage)?.kind === 'coffee';
      const mine = p.drinks.filter((d) => !isCoffee(d));
      const fill = sample.filter((d) => !mine.some((m) => m.beverage === d.beverage));
      const drinks = [...p.drinks.filter(isCoffee), ...[...mine, ...fill].slice(0, 2)];
      out = { ...r, prefs: { ...r.prefs, [meal]: { ...p, drinks, roWater: opts.ro || p.roWater } } };
      done.set(r, out);
    }
    return out;
  };
}
