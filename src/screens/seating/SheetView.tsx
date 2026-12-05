import { Fragment, type ReactNode } from 'react';
import { fitPage } from '../../sheets/model';
import type { PageData, SheetRef } from '../../sheets/pages';
import { ScaledPage } from '../../sheets/SheetPage';
import { useFitBox } from '../../ui/useFitBox';

/** The Seating screen's view tabs: the map, then each of the meal's sheets (Setup · Server 1 2 3). */
export function ViewTabs({ sheets, value, onChange }: { sheets: SheetRef[]; value: string; onChange: (key: string) => void }) {
  const servers = sheets.filter((s) => s.kind === 'server');
  const many = servers.length > 1;
  return (
    <div className="segwrap" role="tablist" aria-label="View" style={{ alignItems: 'center' }}>
      <button type="button" role="tab" aria-selected={value === 'map'} className={value === 'map' ? 'seg on' : 'seg'} onClick={() => onChange('map')}>
        Map
      </button>
      {sheets.map((s, i) => {
        const on = s.key === value;
        // The server sheets share one "Server" label so the section numbers read like the map's.
        const firstServer = s.kind === 'server' && sheets[i - 1]?.kind !== 'server';
        return (
          <Fragment key={s.key}>
            {firstServer && many && (
              <span aria-hidden="true" style={{ padding: '0 4px 0 10px', fontSize: 12.5, fontWeight: 600, color: '#6B7280' }}>
                Server
              </span>
            )}
            <button
              type="button"
              role="tab"
              aria-selected={on}
              aria-label={s.label}
              title={s.label}
              className={on ? 'seg on' : 'seg'}
              style={s.kind === 'server' && many ? { minWidth: 36, padding: '0 10px' } : undefined}
              onClick={() => onChange(s.key)}
            >
              {s.kind === 'server' ? (many ? s.section : 'Server') : s.label}
            </button>
          </Fragment>
        );
      })}
    </div>
  );
}

/** One sheet shown as the whole page, exactly as it prints, below the screen's header row. */
export function SheetView({ head, page }: { head: ReactNode; page: PageData }) {
  // The sheet box runs to the bottom of the window (card + page padding below it).
  const [boxRef, box] = useFitBox<HTMLDivElement>(28);
  const PAD = 6;
  return (
    <section className="card" style={{ padding: '10px 12px' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px 12px', marginBottom: 8 }}>{head}</div>
      <div ref={boxRef} style={{ height: box.h || undefined, overflow: 'auto', background: '#E5E7EB', borderRadius: 8, padding: PAD, boxSizing: 'border-box' }}>
        {box.w > 0 && <ScaledPage page={page} k={fitPage(box.w, box.h - 2 * PAD, page.w, page.h)} />}
      </div>
    </section>
  );
}
