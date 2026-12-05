import type { SeatLogEntry } from '../../domain/model';
import type { MealName } from '../../domain/sites';
import type { PrintItem } from '../../sheets/PrintDialog';
import { PAGE } from '../../sheets/model';
import { sheetDay } from '../../sheets/useSheets';

// The dining room's seating change log, printed: a meal's changes from the last week, newest first,
// grouped by day, on landscape Letter (the server sheets' paper, so it goes in the same print dialog).

export const LOG_DAYS = 7;
const PAD = 40;
const ROW_H = 24;
const DAY_H = 30;
const HEAD_H = 44;

type Line = { kind: 'day'; text: string } | { kind: 'row'; time: string; text: string };

const time = (iso: string) => new Date(iso).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });

/** The lines for a meal's log (a day heading before each day's changes), split into pages. */
function paginate(entries: SeatLogEntry[]): Line[][] {
  const room = PAGE.letter.h - 2 * PAD - HEAD_H;
  const pages: Line[][] = [[]];
  let used = 0;
  let day = '';
  for (const e of entries) {
    const d = sheetDay(new Date(e.at));
    const needs = (d !== day ? DAY_H : 0) + ROW_H;
    if (used + needs > room) {
      pages.push([]);
      used = 0;
      day = ''; // repeat the day heading at the top of a new page
    }
    const page = pages[pages.length - 1]!;
    if (d !== day) {
      page.push({ kind: 'day', text: d });
      used += DAY_H;
      day = d;
    }
    page.push({ kind: 'row', time: time(e.at), text: e.text });
    used += ROW_H;
  }
  return pages;
}

function SeatLogPage({ meal, lines, page, pages }: { meal: MealName; lines: Line[]; page: number; pages: number }) {
  return (
    <div className="sheet-page" style={{ width: PAGE.letter.w, height: PAGE.letter.h, boxSizing: 'border-box', padding: PAD, background: '#FFFFFF', color: '#111827', fontFamily: 'Inter, system-ui, sans-serif' }}>
      <div style={{ height: HEAD_H - 10, marginBottom: 10, display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', borderBottom: '2px solid #111827' }}>
        <span style={{ fontSize: 20, fontWeight: 700 }}>{meal} · Seating changes</span>
        <span style={{ fontSize: 12.5, color: '#4B5563' }}>
          Last {LOG_DAYS} days · printed {sheetDay(new Date())}
          {pages > 1 ? ` · page ${page} of ${pages}` : ''}
        </span>
      </div>
      {lines.length === 0 && <p style={{ fontSize: 14, color: '#4B5563' }}>No seating changes in the last {LOG_DAYS} days.</p>}
      {lines.map((l, i) =>
        l.kind === 'day' ? (
          <div key={i} style={{ height: DAY_H, boxSizing: 'border-box', paddingTop: 10, fontSize: 13, fontWeight: 700, borderBottom: '1px solid #9CA3AF' }}>
            {l.text}
          </div>
        ) : (
          <div key={i} style={{ height: ROW_H, display: 'flex', alignItems: 'center', gap: 14, fontSize: 13, borderBottom: '1px solid #E5E7EB' }}>
            <span style={{ width: 70, flex: 'none', color: '#4B5563', fontVariantNumeric: 'tabular-nums' }}>{l.time}</span>
            <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{l.text}</span>
          </div>
        ),
      )}
    </div>
  );
}

/** A meal's "Seating changes" pages for the Print window (at least one, saying so when there are none). */
export function seatLogItems(log: SeatLogEntry[], siteId: string, meal: MealName): PrintItem[] {
  const since = Date.now() - LOG_DAYS * 864e5;
  const entries = log.filter((e) => e.siteId === siteId && e.meal === meal && new Date(e.at).getTime() >= since);
  const pages = paginate(entries);
  return pages.map((lines, i) => ({
    key: `${meal}-log-${i}`,
    group: meal,
    label: pages.length > 1 ? `Seating changes (${i + 1} of ${pages.length})` : 'Seating changes',
    sub: i === 0 ? `${entries.length} in the last ${LOG_DAYS} days` : undefined,
    ...PAGE.letter,
    render: () => <SeatLogPage meal={meal} lines={lines} page={i + 1} pages={pages.length} />,
  }));
}
