import { useEffect, useMemo, useState, type KeyboardEvent } from 'react';
import { seatLabel } from '../../domain/labels';
import { fullName, isGone, type Resident } from '../../domain/model';
import { seatCount } from '../../domain/tables';
import { Segmented } from '../../shell/Segmented';
import { act } from '../../state/act';
import { backToOwnSeat, clearSeat, moveForNow, seatResident, type SeatRef } from '../../state/actions';
import { useStore } from '../../state/store';
import { useFitBox } from '../../ui/useFitBox';
import type { ScreenProps } from '../types';
import { cropOf, frameCrop, detailFacts, detailRows, mealRoster, parseSeatKey, pickerList, pickerPosition, seatingScale, seatKey, seatRoom, shortWhere, type SeatKey, type SeatLabel } from './model';
import { GoneTag, NotSeatedList } from './NotSeatedList';
import { SeatRoomView } from './SeatRoomView';
import { BELOW, DESK, frame, SheetView, side } from './SheetView';
import { seatLogItems } from './SeatLogPage';
import { PrintDialog } from '../../sheets/PrintDialog';
import { PAGE } from '../../sheets/model';
import { SheetPage } from '../../sheets/SheetPage';
import { sheetDay, useAllSheets } from '../../sheets/useSheets';
import { EyeIcon, PencilIcon } from '../../shell/icons';
import { PrintButton } from '../../ui/PrintButton';

// Seating has two modes for a meal, chosen in one row with the meal, then the section or sheet:
// - Edit: the room map, a section at a time (seat people, move them, see who's waiting).
// - Preview: what staff work from, in the same frame: the setup page, then the beverages
//   (one page, or one per section).
// One meal picker drives both, and one Print… offers every meal's sheets.

/** Ctrl/⌘+P sends this so the Seating screen opens its Print window. */
export const OPEN_PRINT = 'be-open-print';

export function SeatingScreen(props: ScreenProps) {
  const { site, meal, opening, onMeal } = props;
  const seatLog = useStore((s) => s.data.seatLog);
  // The day the server sheets are for: today, or one of the next six days. Anyone gone that weekday prints empty.
  const [dayOffset, setDayOffset] = useState(0);
  const today = new Date();
  const day = new Date(today.getFullYear(), today.getMonth(), today.getDate() + dayOffset);
  const all = useAllSheets(site, day);
  const { sheets, page } = all.find((m) => m.meal === meal) ?? all[0]!;
  const [mode, setMode] = useState<'edit' | 'preview'>('edit');
  // The section is shared: a mistake spotted on Section 2's beverages is fixed on Section 2's map.
  const [sectionPick, setSection] = useState(opening.sections[0]?.section ?? 1);
  const tabs = opening.sections;
  // Keep the pick valid when the meal changes (e.g. Dinner S3 → Breakfast).
  const section = tabs.some((t) => t.section === sectionPick) ? sectionPick : (tabs[0]?.section ?? 1);
  const [kind, setKind] = useState<'setup' | 'server'>('setup');
  const ofKind = sheets.filter((s) => s.kind === kind);
  const sheet = ofKind.find((s) => s.section === section) ?? ofKind[0] ?? sheets[0]!;

  const [printing, setPrinting] = useState(false);
  useEffect(() => {
    const open = () => setPrinting(true);
    window.addEventListener(OPEN_PRINT, open);
    return () => window.removeEventListener(OPEN_PRINT, open);
  }, []);

  const head = (
    <>
      <h1 className="h1" style={{ marginRight: 4 }}>
        Seating
      </h1>
      <Segmented label="Meal" options={site.meals.map((m) => ({ value: m.meal, label: m.meal }))} value={meal} onChange={onMeal} />
      <Segmented
        label="Mode"
        strong
        options={[
          { value: 'edit', label: 'Edit', icon: <PencilIcon size={14} /> },
          { value: 'preview', label: 'Preview', icon: <EyeIcon size={14} /> },
        ]}
        value={mode}
        onChange={setMode}
      />
      {/* Then what to look at in that mode: a section, or a sheet. Nothing when there's only one. */}
      {mode === 'edit' && tabs.length > 1 && (
        <Segmented label="Section" role="tablist" options={tabs.map((t) => ({ value: String(t.section), label: t.label }))} value={String(section)} onChange={(v) => setSection(Number(v))} />
      )}
      {mode === 'preview' && sheets.length > 1 && (
        <Segmented
          label="Sheet"
          role="tablist"
          options={sheets.map((s) => ({ value: s.key, label: s.label, apart: s.kind === 'setup' }))}
          value={sheet.key}
          onChange={(k) => {
            const s = sheets.find((x) => x.key === k)!;
            setKind(s.kind === 'setup' ? 'setup' : 'server');
            if (s.section !== undefined) setSection(s.section);
          }}
        />
      )}
      <div style={{ flex: '1 1 0' }} />
      <PrintButton onClick={() => setPrinting(true)} />
      {printing && (
        <PrintDialog
          title="Print"
          subtitle={`Beverages for ${sheetDay(day)}`}
          // Every meal's sheets, then its seating changes from the last week, grouped by meal; the meal
          // on screen starts with its sheets ticked (the changes when asked). The seating map isn't printed.
          items={all.flatMap((m) => [
            ...m.sheets.map((s) => ({ key: `${m.meal}-${s.key}`, group: m.meal, label: s.printLabel, sub: s.sub, ...PAGE[s.paper], render: () => <SheetPage page={m.page(s)} shadow={false} /> })),
            ...seatLogItems(seatLog, site.id, m.meal),
          ])}
          startOn={(i) => i.group === meal && !i.key.includes('-log-')}
          onClose={() => setPrinting(false)}
        />
      )}
    </>
  );
  // The setup sheet is for every day (it marks who's gone), so the day only applies to the beverages.
  const dayPick = sheet.kind !== 'setup' && (
    <select
      aria-label="Beverages for"
      title="The day the sheets are for: anyone gone that day prints as an empty seat"
      value={dayOffset}
      onChange={(ev) => setDayOffset(Number(ev.target.value))}
      style={{ width: '100%', height: 36, margin: '4px 0 8px', padding: '0 10px', border: '1px solid #D1D5DB', borderRadius: 8, fontSize: 13, fontFamily: 'inherit', color: '#111827', background: '#FFFFFF' }}
    >
      {Array.from({ length: 7 }, (_, i) => {
        const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() + i);
        return (
          <option key={i} value={i}>
            {i === 0 ? `Today · ${sheetDay(d)}` : i === 1 ? `Tomorrow · ${sheetDay(d)}` : sheetDay(d)}
          </option>
        );
      })}
    </select>
  );
  // "Section 1" is its seats in Edit and its drinks here, so the card spells out which.
  const sheetName = sheet.kind === 'server' && tabs.length > 1 ? `${sheet.label} beverages` : sheet.label;
  // One frame for both modes: the header stays put and only what's under it changes.
  return (
    <section className="card" style={{ padding: '10px 12px' }}>
      <div className="seathead" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px 10px', marginBottom: 2 }}>{head}</div>
      {mode === 'preview' ? <SheetView title={`${meal} · ${sheetName}`} day={dayPick} page={page(sheet)} onEdit={() => setMode('edit')} editLabel={sheet.section !== undefined && tabs.length > 1 ? `Edit ${sheet.label}` : 'Edit seats'} /> : <SeatMap {...props} section={section} />}
    </section>
  );
}

function SeatMap({ site, meal, opening, onResident, navigate, section }: ScreenProps & { section: number }) {
  const data = useStore((s) => s.data);
  // The map ends where a sheet's preview does (4: the map is drawn that much shorter than its box).
  const [wrapRef, fit] = useFitBox<HTMLDivElement>(BELOW);
  const wrapW = fit.w;

  const tabs = opening.sections;

  // Selection, pop-up and "placing" all belong to one meal; switching meals drops them. Switching
  // sections drops the first two, but whoever is being placed can go to a seat in any section.
  // `forNow`: the one being placed moves temporarily (their own seat stays held).
  const [ui, setUi] = useState<{ meal: string; section: number; sel: SeatKey | null; pop: SeatKey | null; pick: string | null; forNow?: boolean }>({ meal, section, sel: null, pop: null, pick: null });
  const cur = ui.meal !== meal ? { meal, section, sel: null, pop: null, pick: null, forNow: false } : ui.section !== section ? { ...ui, section, sel: null, pop: null } : ui;
  const setCur = (p: Partial<typeof cur>) => setUi({ ...cur, ...p, meal, section });
  // For good: coming back to a section doesn't reopen what was open there.
  useEffect(() => setUi((u) => (u.section === section ? u : { ...u, section, sel: null, pop: null })), [section]);
  const [popQ, setPopQ] = useState('');

  const layoutId = data.layouts.find((l) => l.siteId === site.id && l.active)?.id;
  const openTables = useMemo(
    () => data.tables.filter((t) => t.layoutId === layoutId && tabs.some((o) => o.section === t.section)),
    [data.tables, layoutId, tabs],
  );
  const tables = openTables.filter((t) => t.section === section);
  const roster = useMemo(() => mealRoster(data.residents, data.seating, site.id, meal), [data.residents, data.seating, site.id, meal]);

  const crop = cropOf(tables);
  const sc = seatingScale(crop, fit.w, fit.h);
  // Every section fills the same full-size frame, tables centered.
  const view = crop && fit.w ? frameCrop(crop, sc, fit.w, fit.h) : crop;
  const tempKeys = new Set([...roster.seatOf.values()].flatMap((s) => (s.temp ? [seatKey(s.temp.tableId, s.temp.seat)] : [])));
  const room = seatRoom(tables, sc, view, (k) => roster.bySeat.get(k) ?? null, !!cur.pick, undefined, undefined, { held: (k) => roster.held.get(k) ?? null, temp: (k) => tempKeys.has(k) });
  /** Where someone sits now: their temporary seat, else their own. */
  const nowAt = (id: string) => {
    const s = roster.seatOf.get(id);
    return s ? (s.temp ? seatKey(s.temp.tableId, s.temp.seat) : seatKey(s.tableId, s.seat)) : null;
  };

  const totalSeats = openTables.reduce((n, t) => n + seatCount(t.shape), 0);
  const nAway = roster.coming.filter((r) => roster.seatOf.has(r.id) && isGone(r)).length;
  const seatedAt = (ts: typeof openTables) => ts.reduce((n, t) => n + Array.from({ length: seatCount(t.shape) }, (_, i) => seatKey(t.id, i)).filter((k) => roster.bySeat.has(k)).length, 0);
  const nSeated = seatedAt(openTables);
  const nHeld = openTables.reduce((n, t) => n + Array.from({ length: seatCount(t.shape) }, (_, i) => seatKey(t.id, i)).filter((k) => roster.held.has(k)).length, 0);

  const ref = (k: SeatKey): SeatRef => ({ siteId: site.id, meal, ...parseSeatKey(k) });
  const where = (k: SeatKey) => seatLabel(site, meal, parseSeatKey(k), data.tables);
  const residentById = (id: string) => data.residents.find((r) => r.id === id);

  /** Seat, move or swap: one undo step, named for what happened. */
  const seat = async (target: SeatKey, residentId: string) => {
    const r = residentById(residentId);
    if (!r) return;
    const other = roster.bySeat.get(target);
    const from = roster.seatOf.get(residentId);
    if (other?.id === residentId) return setCur({ pick: null, pop: null, sel: target, forNow: false });
    // Moving for now, or moving someone who's already somewhere for now: their own seat stays held.
    if (from && (cur.forNow || from.temp)) {
      const home = roster.held.get(target)?.id === residentId;
      if (await act(home ? `${fullName(r)} back to their own seat` : `Move ${fullName(r)} for now`, moveForNow(residentId, ref(target)))) setUi({ meal, section, sel: target, pop: null, pick: null });
      return;
    }
    const label = other && from ? `Swap ${fullName(r)} and ${fullName(other)}` : from ? `Move ${fullName(r)}` : `Seat ${fullName(r)}`;
    if (await act(label, seatResident(ref(target), residentId))) setUi({ meal, section, sel: target, pop: null, pick: null });
  };

  const onSeatClick = (lab: SeatLabel) => {
    if (cur.pick) return void seat(lab.key, cur.pick);
    // A held seat: show its resident, where they sit for now.
    if (lab.held && lab.resident) return setCur({ sel: nowAt(lab.resident.id), pop: null });
    if (lab.resident) return setCur({ sel: lab.key, pop: null });
    setPopQ('');
    setCur({ pop: lab.key, sel: null, forNow: false });
  };

  // Esc cancels "placing someone".
  useEffect(() => {
    if (!cur.pick) return;
    const on = (e: globalThis.KeyboardEvent) => e.key === 'Escape' && setUi((u) => ({ ...u, pick: null, forNow: false }));
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, [cur.pick]);

  // ---- Pop-up ----
  const popLab = cur.pop ? room.labels.find((l) => l.key === cur.pop && !l.resident) : undefined;
  const picker = popLab ? pickerList(roster, popQ) : null;
  const popList: Resident[] = picker ? [...picker.waiting, ...picker.others] : [];
  const searching = popQ.trim() !== '';
  const popPos = popLab && picker ? pickerPosition(popLab, room, popList.length, searching, picker.waitingTotal > 5) : null;
  const shortSeat = (r: Resident) => {
    const s = roster.seatOf.get(r.id);
    const t = s && data.tables.find((x) => x.id === s.tableId);
    const label = t && tabs.find((o) => o.section === t.section)?.label;
    return t && label ? shortWhere(label, t.number) : '';
  };
  const popKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') setCur({ pop: null });
    if (e.key === 'Enter' && popList[0] && cur.pop) void seat(cur.pop, popList[0].id);
  };

  // ---- Seat details ----
  const selRes = cur.sel ? roster.bySeat.get(cur.sel) : undefined;
  const pickRes = cur.pick ? residentById(cur.pick) : undefined;
  const pickFrom = pickRes ? nowAt(pickRes.id) : null;
  const selHome = selRes ? roster.seatOf.get(selRes.id) : undefined;
  const popTitle = popLab ? where(popLab.key).replace(/^.*? · (Table)/, '$1') : '';
  const rows = selRes ? detailRows(selRes, meal, data.beverages) : [];
  const facts = selRes ? detailFacts(selRes, meal) : [];

  return (
    <>
        <div style={DESK}>
        <div ref={wrapRef} style={frame(fit.h)}>
          {wrapW > 0 && (
            <SeatRoomView room={room} onDesk selectedKey={cur.sel ?? pickFrom} picking={!!cur.pick} onSeatClick={onSeatClick} onDrop={(rid, k) => void seat(k, rid)}>
              {popLab && popPos && picker && (
                <>
                  <div aria-hidden="true" onClick={() => setCur({ pop: null })} style={{ position: 'absolute', inset: 0, zIndex: 4 }} />
                  <div role="dialog" aria-label={`Who sits at ${popTitle}?`} className="seatpop" style={{ left: popPos.x, top: popPos.y, width: popPos.w }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '2px 2px 8px 4px' }}>
                      <span style={{ fontSize: 13, fontWeight: 700, color: '#111827' }}>{popTitle}</span>
                      <button type="button" className="iconbtn" style={{ width: 26, height: 26 }} aria-label="Close" onClick={() => setCur({ pop: null })}>
                        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                          <path d="M6 6l12 12M18 6L6 18" />
                        </svg>
                      </button>
                    </div>
                    <div className="popsearch">
                      <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="#6B7280" strokeWidth="2" strokeLinecap="round" aria-hidden="true" style={{ flex: 'none' }}>
                        <circle cx="11" cy="11" r="6.5" />
                        <path d="M16 16l4 4" />
                      </svg>
                      <input autoComplete="off" type="text" placeholder="Who sits here?" aria-label="Search residents" autoFocus value={popQ} onChange={(e) => setPopQ(e.target.value)} onKeyDown={popKey} />
                    </div>
                    {picker.waiting.length > 0 && (
                      <div>
                        {searching && picker.others.length > 0 && <div className="pophead">Waiting</div>}
                        {picker.waiting.map((r, i) => (
                          <PopRow key={r.id} name={fullName(r)} where="" first={i === 0} gone={isGone(r)} onClick={() => void seat(popLab.key, r.id)} />
                        ))}
                      </div>
                    )}
                    {picker.others.length > 0 && (
                      <div>
                        <div className="pophead">Seated elsewhere</div>
                        {picker.others.map((r, i) => (
                          <PopRow key={r.id} name={fullName(r)} where={shortSeat(r)} first={!picker.waiting.length && i === 0} gone={isGone(r)} onClick={() => void seat(popLab.key, r.id)} />
                        ))}
                      </div>
                    )}
                    {popList.length === 0 && <p className="popnote">{searching ? 'No one matches.' : 'Everyone is seated. Type a name to move someone here.'}</p>}
                    {!searching && picker.waitingTotal > 5 && <p className="popnote">{picker.waitingTotal - 5} more waiting. Type a name.</p>}
                  </div>
                </>
              )}
            </SeatRoomView>
          )}
        </div>

          <aside style={side(fit.h)}>
        <section className="card" style={{ flex: 'none', padding: 18, ...(pickRes && { background: '#EFF6FF', borderColor: '#BFDBFE' }) }}>
          {pickRes ? (
            <>
              <div style={{ fontSize: 16, fontWeight: 700, color: '#1E3A8A', marginBottom: 4 }}>
                {cur.forNow ? 'Moving' : 'Placing'} {fullName(pickRes)}
                {cur.forNow && ' for now'}
              </div>
              <p style={{ margin: '0 0 10px', fontSize: 13, color: '#1E3A8A', lineHeight: 1.5 }}>{cur.forNow ? 'Click an empty seat, in any section. Their own seat stays held.' : 'Click any seat, in any section.'}</p>
              <button type="button" className="btn sm" onClick={() => setCur({ pick: null, forNow: false })}>
                Cancel
              </button>
            </>
          ) : !selRes || !cur.sel ? (
            <>
              <div style={{ fontSize: 16, fontWeight: 700, color: '#111827', marginBottom: 4 }}>Seat details</div>
              <p style={{ margin: 0, fontSize: 13, color: '#6B7280', lineHeight: 1.5 }}>Click a name for their drinks and notes, or a + to seat someone. Drag a name to move or swap.</p>
            </>
          ) : (
            <>
              <div style={{ fontSize: 12, color: '#6B7280' }}>{where(cur.sel)}</div>
              <h2 style={{ margin: '2px 0 14px', fontSize: 20, fontWeight: 700, color: '#111827', letterSpacing: '-.01em' }}>{fullName(selRes)}</h2>
              {isGone(selRes) && (
                <div style={{ margin: '-8px 0 12px', padding: '6px 10px', border: '1.5px dashed #6B7280', borderRadius: 8, fontSize: 13, color: '#374151' }}>
                  Gone until further notice: the seat stays theirs but prints empty.
                </div>
              )}
              {selHome?.temp && (
                <div style={{ margin: '-8px 0 12px', padding: '6px 10px', borderRadius: 8, background: '#E0F2FE', fontSize: 13, color: '#0C4A6E' }}>
                  Here for now. Their own seat ({where(seatKey(selHome.tableId, selHome.seat))}) is held for them.
                </div>
              )}
              <div className="sdlbl">{meal}</div>
              <div className="sdlist">
                {rows.map((d, i) => (
                  <div key={i} className="sdrow">
                    <span className="sddot" style={{ background: d.dot, borderColor: 'rgba(17,24,39,.35)' }} />
                    <span style={{ flex: 1, minWidth: 0 }}>{d.name}</span>
                    <span className="sdmeta">{d.meta}</span>
                  </div>
                ))}
                {!rows.length && (
                  <div className="sdrow" style={{ color: '#6B7280' }}>
                    Just the usual glass and mug
                  </div>
                )}
              </div>
              {facts.length > 0 && (
                <div className="sdlist" style={{ marginTop: 12 }}>
                  {facts.map((f) => (
                    <div key={f.label} className="sdrow">
                      <span style={{ flex: 1 }}>{f.label}</span>
                      <span className="sdmeta" style={{ color: '#111827' }}>
                        {f.value}
                      </span>
                    </div>
                  ))}
                </div>
              )}
              {selRes.notes.length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 12 }}>
                  {selRes.notes.map((n) => (
                    <div key={n.id} className="sdnote">
                      {n.text}
                    </div>
                  ))}
                </div>
              )}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8, marginTop: 16 }}>
                {selHome?.temp ? (
                  <>
                    <button type="button" className="btn sm" style={{ justifyContent: 'center' }} onClick={() => void act(`${fullName(selRes)} back to their own seat`, backToOwnSeat(selRes.id, site.id, meal)).then((ok) => ok && setCur({ sel: seatKey(selHome.tableId, selHome.seat) }))}>
                      Back to own seat
                    </button>
                    <button type="button" className="btn sm" style={{ justifyContent: 'center' }} title="Make this their seat and let their old one go" onClick={() => void act(`${fullName(selRes)} keeps this seat`, seatResident(ref(cur.sel!), selRes.id))}>
                      Keep this seat
                    </button>
                    <button type="button" className="btn sm" style={{ justifyContent: 'center' }} onClick={() => setCur({ pick: selRes.id, sel: null, pop: null, forNow: true })}>
                      Move again
                    </button>
                  </>
                ) : (
                  <>
                    <button type="button" className="btn sm" style={{ justifyContent: 'center' }} onClick={() => setCur({ pick: selRes.id, sel: null, pop: null, forNow: false })}>
                      Move seat
                    </button>
                    <button type="button" className="btn sm" style={{ justifyContent: 'center' }} title="Sit somewhere else for now; their own seat stays theirs" onClick={() => setCur({ pick: selRes.id, sel: null, pop: null, forNow: true })}>
                      Move for now
                    </button>
                  </>
                )}
                <button
                  type="button"
                  className="btn sm"
                  style={{ justifyContent: 'center' }}
                  onClick={() => {
                    // Their own seat (if they're somewhere for now, that ends too).
                    const k = selHome ? seatKey(selHome.tableId, selHome.seat) : cur.sel!;
                    void act(`Clear ${fullName(selRes)}'s seat`, clearSeat(ref(k))).then((ok) => ok && setUi((u) => ({ ...u, sel: null })));
                  }}
                >
                  Clear seat
                </button>
              </div>
              <button
                type="button"
                className="sdlink"
                onClick={() => {
                  onResident(selRes.id);
                  navigate('residents');
                }}
              >
                Open in Residents <span aria-hidden="true">→</span>
              </button>
            </>
          )}
        </section>
        <NotSeatedList
          residents={roster.waiting}
          counts={
            <>
              {nSeated} seated · {totalSeats - nSeated - nHeld} empty seats{nHeld > 0 && ` · ${nHeld} held`}
              {nAway > 0 && <span title="Gone until further notice: their seats are kept but print empty"> · {nAway} gone</span>}
            </>
          }
          placingId={cur.pick} onPick={(id) => setCur({ pick: id, sel: null, pop: null })} onDrop={(id, k) => void seat(k, id)} />
      </aside>
        </div>
    </>
  );
}

function PopRow({ name, where, first, gone, onClick }: { name: string; where: string; first: boolean; gone?: boolean; onClick: () => void }) {
  return (
    <button type="button" className={first ? 'poprow first' : 'poprow'} onClick={onClick}>
      <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{name}</span>
      {gone && <GoneTag />}
      <span style={{ flex: 'none', fontSize: 11, color: '#6B7280', whiteSpace: 'nowrap' }}>{where}</span>
    </button>
  );
}
