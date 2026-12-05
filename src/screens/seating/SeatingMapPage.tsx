import { isGone, type DiningTable, type Resident } from '../../domain/model';
import { cropOf, frameCrop, seatRoom, type SeatKey } from './model';
import { SeatRoomView } from './SeatRoomView';

// A section's seating map as a printed page (Letter, landscape): the on-screen map drawn as large as
// it fits, with a title, a line on the right ("Fri, Dec 25 · Dinner") and an optional note under it.
// Used by the Seating screen's and an event's Print…. Unlike the screen, empty seats show nothing and
// residents gone until further notice are left off (their seats print empty).

export const MAP_PAGE = { w: 1056, h: 816 };
const PAD = 36;
const HEADER = 48;
const FOOTER = 24;

export function SeatingMapPage({
  tables,
  occupant,
  title,
  right,
  nameOf,
  guestTag,
  tableInfo,
  footer,
}: {
  tables: DiningTable[];
  occupant: (k: SeatKey) => Resident | null;
  title: string;
  right: string;
  nameOf?: (r: Resident) => string;
  guestTag?: (r: Resident) => string | null;
  tableInfo?: Map<string, { text: string; dim: boolean }>;
  footer?: string;
}) {
  const mw = MAP_PAGE.w - 2 * PAD;
  const mh = MAP_PAGE.h - 2 * PAD - HEADER - (footer ? FOOTER : 0);
  const c = cropOf(tables);
  const s = c ? Math.min(2, mw / c.w, mh / c.h) : 1;
  const here = (k: SeatKey) => {
    const r = occupant(k);
    return r && !isGone(r) ? r : null;
  };
  const room = seatRoom(tables, s, c ? frameCrop(c, s, mw, mh) : c, here, false, nameOf, guestTag);
  return (
    <div className="sheet-page" style={{ width: MAP_PAGE.w, height: MAP_PAGE.h, boxSizing: 'border-box', padding: PAD, background: '#FFFFFF', color: '#111827', display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', borderBottom: '2px solid #111827', paddingBottom: 6 }}>
        <span style={{ fontSize: 20, fontWeight: 700 }}>{title}</span>
        <span style={{ fontSize: 13, color: '#4B5563' }}>{right}</span>
      </div>
      <div style={{ display: 'grid', justifyContent: 'center' }}>
        <SeatRoomView room={room} selectedKey={null} picking={false} tableInfo={tableInfo} printed onSeatClick={() => {}} onDrop={() => {}} />
      </div>
      {footer && <div style={{ fontSize: 12, color: '#374151' }}>{footer}</div>}
    </div>
  );
}
