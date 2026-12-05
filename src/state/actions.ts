import type { AppData } from '../db/repo';
import { fullName, type SeatAssignment } from '../domain/model';
import { getOpening, type MealName, type SiteId } from '../domain/sites';
import { seatCount } from '../domain/tables';
import { joinEvents } from './eventActions';
import { del, patch, put, type Op } from './ops';

// Domain rules as pure functions: (current data) → row operations. The store
// applies them atomically with undo. Screens call these; they never build ops.

export interface SeatRef {
  siteId: SiteId;
  meal: MealName;
  tableId: string;
  seat: number;
}

const seatKey = (s: SeatRef) => ({ site_id: s.siteId, meal: s.meal, table_id: s.tableId, seat: s.seat });
const seatRow = (s: SeatRef, residentId: string) => ({ ...seatKey(s), resident_id: residentId });

function occupant(data: AppData, s: SeatRef) {
  return data.seating.find((x) => x.siteId === s.siteId && x.meal === s.meal && x.tableId === s.tableId && x.seat === s.seat);
}

function seatOf(data: AppData, siteId: SiteId, meal: MealName, residentId: string) {
  return data.seating.find((x) => x.siteId === siteId && x.meal === meal && x.residentId === residentId);
}

/** Who sits at this seat for now (moved there temporarily from their own seat). */
function tempAt(data: AppData, s: SeatRef) {
  return data.seating.find((x) => x.siteId === s.siteId && x.meal === s.meal && x.temp?.tableId === s.tableId && x.temp.seat === s.seat);
}

const nameOf = (data: AppData, id: string) => {
  const r = data.residents.find((x) => x.id === id);
  return r ? fullName(r) : 'Someone';
};

/** "Section 1 · Table 3" (the section as it's named at that meal), for the change log. */
function tableText(data: AppData, siteId: SiteId, meal: MealName, tableId: string): string {
  const t = data.tables.find((x) => x.id === tableId);
  const site = data.sites.find((x) => x.id === siteId);
  if (!t || !site) return 'a table';
  const sections = getOpening(site, meal).sections;
  const sec = sections.find((o) => o.section === t.section)?.label ?? `Section ${t.section}`;
  return sections.length > 1 ? `${sec} · Table ${t.number}` : `Table ${t.number}`;
}

/** One line in the dining room's seating change log (undone with the change it describes). */
const logLine = (siteId: SiteId, meal: MealName, text: string): Op => put('seat_log', { id: crypto.randomUUID(), at: new Date().toISOString(), site_id: siteId, meal, text });

const homeKey = (s: SeatAssignment) => ({ site_id: s.siteId, meal: s.meal, table_id: s.tableId, seat: s.seat });

function assertSeatExists(data: AppData, s: SeatRef) {
  const t = data.tables.find((x) => x.id === s.tableId);
  if (!t || s.seat < 0 || s.seat >= seatCount(t.shape)) throw new Error(`No seat ${s.seat} at table ${s.tableId}`);
  const opening = data.sites.find((x) => x.id === s.siteId)?.meals.find((m) => m.meal === s.meal);
  if (!opening?.sections.some((o) => o.section === t.section)) throw new Error(`Section ${t.section} isn't open at ${s.meal}`);
}

/** Turn "comes to <meal>" on or off. Off also clears their seat at that meal. */
/**
 * Coffee is the default: someone new to a meal starts with a mug of coffee. At Breakfast
 * it's the separate "Coffee" switch (doesn't count toward the 2); at Dinner and Supper
 * it's their first drink, which can be changed or removed like any other.
 */
export const defaultCoffeeRow = (residentId: string, meal: MealName) => ({
  id: crypto.randomUUID(),
  resident_id: residentId,
  meal,
  slot: meal === 'Breakfast' ? 'coffee' : 'drink',
  sort: 0,
  beverage: 'Coffee',
  tea: null,
  drinkware: 'Mug',
  amount: 'Full',
  extra_glass: 0,
  creamer: 0,
});

export const setAttendance = (residentId: string, meal: MealName, comes: boolean) => (data: AppData): Op[] => {
  const r = data.residents.find((x) => x.id === residentId);
  if (!r) throw new Error(`Unknown resident ${residentId}`);
  // Coming and the meal plan go together: on the plan means they come and are seated.
  const plan = r.onPlan.includes(meal);
  if (r.attends.includes(meal) === comes) return plan === comes ? [] : [comes ? put('meal_plan', { resident_id: residentId, meal }) : del('meal_plan', { resident_id: residentId, meal })];
  if (comes) {
    const ops: Op[] = [put('attendance', { resident_id: residentId, meal }), ...(plan ? [] : [put('meal_plan', { resident_id: residentId, meal })])];
    // Keep existing prefs if they came before; otherwise start with defaults.
    if (!r.prefs[meal]) {
      ops.push(put('meal_pref', { resident_id: residentId, meal, ro_water: 0, hot_water: 0, portion: 'Full' }));
      ops.push(put('drink', defaultCoffeeRow(residentId, meal)));
    }
    // New to this meal: they join its events too (not while archived, away or gone).
    if (!r.archived && r.status === 'here') ops.push(...joinEvents(data, residentId, r.siteId, [meal]));
    return ops;
  }
  const seat = seatOf(data, r.siteId, meal, residentId);
  return [
    ...(seat ? [del('seating', seatKey(seat))] : []), // seat first: the DB refuses the reverse order
    del('attendance', { resident_id: residentId, meal }),
    ...(plan ? [del('meal_plan', { resident_id: residentId, meal })] : []),
  ];
};

/**
 * Put a resident in a seat. If they were seated elsewhere at this meal they move;
 * if the seat was taken, the two swap (the other person goes to the mover's old
 * seat, or is unseated if the mover wasn't seated).
 */
export const seatResident = (target: SeatRef, residentId: string) => (data: AppData): Op[] => {
  assertSeatExists(data, target);
  const r = data.residents.find((x) => x.id === residentId);
  if (!r) throw new Error(`Unknown resident ${residentId}`);
  if (r.archived) throw new Error(`${r.first} ${r.last} is archived`);
  if (!r.attends.includes(target.meal)) throw new Error(`${r.first} ${r.last} doesn't come to ${target.meal}`);

  const from = seatOf(data, target.siteId, target.meal, residentId);
  const other = occupant(data, target);
  if (other?.residentId === residentId && !other.temp) return [];
  // A held seat (its owner sits elsewhere for now) and a seat someone has for now aren't free.
  if (other?.temp && other.residentId !== residentId) throw new Error(`That seat is held for ${nameOf(data, other.residentId)} while they sit elsewhere`);
  const visitor = tempAt(data, target);
  if (visitor && visitor.residentId !== residentId) throw new Error(`${nameOf(data, visitor.residentId)} sits there for now`);
  if (other?.residentId === residentId) return [patch('seating', homeKey(other), { temp_table_id: null, temp_seat: null }), logLine(target.siteId, target.meal, `${fullName(r)} back to their own seat (${tableText(data, target.siteId, target.meal, target.tableId)})`)];

  // Delete before insert so the one-seat-per-resident constraint never trips mid-change.
  const ops: Op[] = [];
  if (from) ops.push(del('seating', seatKey(from)));
  if (other) ops.push(del('seating', seatKey(target)));
  ops.push(put('seating', seatRow(target, residentId)));
  if (other && from) ops.push(put('seating', seatRow(from, other.residentId)));
  const at = (t: string) => tableText(data, target.siteId, target.meal, t);
  const text =
    visitor && from
      ? `${fullName(r)} keeps ${at(target.tableId)} as their seat (their own seat at ${at(from.tableId)} is let go)`
      : other && from
      ? `Swapped ${fullName(r)} (${at(from.tableId)}) and ${nameOf(data, other.residentId)} (${at(target.tableId)})`
      : from
        ? `Moved ${fullName(r)} from ${at(from.temp?.tableId ?? from.tableId)} to ${at(target.tableId)}${from.temp ? ` (their own seat at ${at(from.tableId)} is let go)` : ''}`
        : `Seated ${fullName(r)} at ${at(target.tableId)}${other ? `; ${nameOf(data, other.residentId)} unseated` : ''}`;
  ops.push(logLine(target.siteId, target.meal, text));
  return ops;
};

export const clearSeat = (s: SeatRef) => (data: AppData): Op[] => {
  const o = occupant(data, s);
  return o ? [del('seating', seatKey(s)), logLine(s.siteId, s.meal, `Cleared ${nameOf(data, o.residentId)}'s seat at ${tableText(data, s.siteId, s.meal, s.tableId)}`)] : [];
};

/**
 * Sit somewhere else for now: their own seat stays theirs (held, so no one else can be seated
 * there) until they go back. Moving someone already moved for now moves them again; moving them
 * onto their own seat ends it.
 */
export const moveForNow = (residentId: string, target: SeatRef) => (data: AppData): Op[] => {
  assertSeatExists(data, target);
  const home = seatOf(data, target.siteId, target.meal, residentId);
  if (!home) throw new Error(`${nameOf(data, residentId)} has no seat of their own to hold`);
  if (home.tableId === target.tableId && home.seat === target.seat) return backToOwnSeat(residentId, target.siteId, target.meal)(data);
  if (home.temp?.tableId === target.tableId && home.temp.seat === target.seat) return [];
  const other = occupant(data, target);
  if (other) throw new Error(other.temp ? `That seat is held for ${nameOf(data, other.residentId)}` : `${nameOf(data, other.residentId)} sits there`);
  const visitor = tempAt(data, target);
  if (visitor) throw new Error(`${nameOf(data, visitor.residentId)} sits there for now`);
  const at = (t: string) => tableText(data, target.siteId, target.meal, t);
  return [
    patch('seating', homeKey(home), { temp_table_id: target.tableId, temp_seat: target.seat }),
    logLine(target.siteId, target.meal, `${nameOf(data, residentId)} moved to ${at(target.tableId)} for now (own seat at ${at(home.tableId)} held)`),
  ];
};

/** Back from a temporary seat to their own. */
export const backToOwnSeat = (residentId: string, siteId: SiteId, meal: MealName) => (data: AppData): Op[] => {
  const home = seatOf(data, siteId, meal, residentId);
  if (!home?.temp) return [];
  return [patch('seating', homeKey(home), { temp_table_id: null, temp_seat: null }), logLine(siteId, meal, `${nameOf(data, residentId)} back to their own seat (${tableText(data, siteId, meal, home.tableId)})`)];
};
