import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { importResidents, parseResidentsFile } from '../../db/importResidents';
import { isTauri } from '../../db/tauriDb';
import type { Beverage, ExtraOption } from '../../domain/model';
import type { MealName, Site } from '../../domain/sites';
import { act } from '../../state/act';
import { BACKUP_KEEP, backupProblem, localDate, onBackupProblem, runDailyBackup } from '../../state/backup';
import { SCHEMA_VERSION } from '../../db/schema';
import { orderExtraOptions, setBackupDir } from '../../state/settingsActions';
import { getStore, useStore } from '../../state/store';
import { useReorder } from '../../ui/useReorder';
import type { ScreenProps } from '../types';
import { CupDialog, DrinkDialog, ExtraOptionDialog, MealSectionsDialog, RestoreDialog } from './dialogs';

const FALLBACK_DIR = 'Documents\\Boulder Estates Backups';

const chip: React.CSSProperties = { display: 'inline-flex', alignItems: 'center', minHeight: 30, padding: '0 10px', borderRadius: 6, background: '#F3F4F6', border: '1px solid #D1D5DB', fontSize: 13, color: '#111827', cursor: 'pointer', fontFamily: 'inherit' };
/** The page is columns of cards; a narrow window stacks them. */
const column: React.CSSProperties = { display: 'flex', flexDirection: 'column', gap: 16, minWidth: 0 };

/** "One section: the Section 2 tables, called “Section 1”" / "Sections 1, 2, 3", worded like the mockup. */
/** Which tables a meal uses, in plain words: "Sections 1, 2 and 3", or "Section 2's tables, named “Section 1”". */
export function sectionsSummary(sections: { section: number; label: string }[]): string {
  const plain = (s: { section: number; label: string }) => s.label === `Section ${s.section}`;
  const one = (s: { section: number; label: string }) => (plain(s) ? `Section ${s.section}` : `Section ${s.section}’s tables, named “${s.label}”`);
  if (sections.length === 1) return one(sections[0]!);
  if (sections.every(plain)) {
    const n = sections.map((s) => s.section);
    return `Sections ${n.slice(0, -1).join(', ')} and ${n[n.length - 1]}`;
  }
  return sections.map(one).join(' · ');
}

type Open = { kind: 'drink'; drink: Beverage | null } | { kind: 'cup'; cup: string | null } | { kind: 'extra'; option: ExtraOption | null } | { kind: 'meal'; meal: MealName } | { kind: 'restore'; dir: string } | null;

export function SettingsScreen({ site, navigate }: ScreenProps) {
  const data = useStore((s) => s.data);
  const live: Site = data.sites.find((s) => s.id === site.id) ?? site;
  const [open, setOpen] = useState<Open>(null);
  const [defaultDir, setDefaultDir] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const desktop = isTauri();
  const fileInput = useRef<HTMLInputElement>(null);
  const [importNote, setImportNote] = useState<string | null>(null);
  const problem = useSyncExternalStore(onBackupProblem, backupProblem);
  const isMac = navigator.userAgent.includes('Mac');
  const noResidents = !data.residents.some((r) => r.siteId === site.id);

  useEffect(() => {
    void getStore()
      .database.info()
      .then((i) => setDefaultDir(i?.defaultBackupDir ?? null));
  }, []);

  const bevs = data.beverages.filter((b) => b.siteId === site.id);
  const cups = data.drinkware.filter((w) => w.siteId === site.id);
  const extras = data.extraOptions.filter((x) => x.siteId === site.id);
  const dragExtras = useReorder(extras.map((x) => [x.name]), (names, moved) => void act(`Move ${moved}`, orderExtraOptions(site.id, names)));
  const dir = data.settings.backup_dir ?? defaultDir;

  const changeFolder = async () => {
    const { open: pickFolder } = await import('@tauri-apps/plugin-dialog');
    const picked = await pickFolder({ directory: true, title: 'Choose a folder for backups', defaultPath: dir ?? undefined });
    if (typeof picked !== 'string' || picked === dir) return;
    if (!(await act('Change backup folder', setBackupDir(picked)))) return;
    // Back up there now, so a folder that can't be written to shows up straight away.
    try {
      await runDailyBackup(getStore().database, { ...data.settings, backup_dir: picked });
      // A refused folder falls back to the app's own; the warning below says so.
      setNote(backupProblem()?.dir === picked ? null : 'Saved a backup in the new folder.');
    } catch (e) {
      setNote(`Couldn’t save a backup there: ${e instanceof Error ? e.message : String(e)}`);
    }
  };

  // Resident data isn't part of the app; it's loaded once from the user's own file.
  const importFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      const parsed = parseResidentsFile(await file.text());
      let n = 0;
      await getStore().replaceAll(async (db) => {
        n = await importResidents(db, parsed);
      });
      setImportNote(`Imported ${n} residents with their meals, drinks and seats.`);
    } catch (e) {
      setImportNote(e instanceof Error ? e.message : String(e));
    }
  };

  const restore = async (file: { path: string }) => {
    const d = new Date();
    const p = (n: number) => String(n).padStart(2, '0');
    const stamp = `${localDate(d)}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
    await getStore().replaceAll((db) => db.restore(file.path, dir!, stamp, SCHEMA_VERSION).then(() => undefined));
    setNote('Backup restored. Today’s data before the restore is in the backup list.');
  };

  return (
    <div>
      <h1 className="h1" style={{ marginBottom: 16 }}>Settings</h1>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', alignItems: 'start', gap: 16 }}>
        <div style={column}>
        <section className="card" style={{ padding: 18 }}>
          <h2 className="h2" style={{ marginBottom: 6 }}>Drinks</h2>
          <p style={{ margin: '0 0 12px', fontSize: 13, color: '#4B5563' }}>Click one to change it. In brackets: the short name on beverage sheets.</p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 12 }}>
            {bevs.map((b) => (
              <button key={b.name} type="button" style={chip} onClick={() => setOpen({ kind: 'drink', drink: b })}>
                {b.kind !== 'coffee' && b.shortLabel !== b.name ? `${b.name} (${b.shortLabel})` : b.name}
              </button>
            ))}
          </div>
          <button type="button" className="btn sm" onClick={() => setOpen({ kind: 'drink', drink: null })}>
            + Add a drink
          </button>
        </section>

        <section className="card" style={{ padding: 18 }}>
          <h2 className="h2" style={{ marginBottom: 12 }}>Cups</h2>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 12 }}>
            {cups.map((c) => (
              <button key={c.name} type="button" style={chip} onClick={() => setOpen({ kind: 'cup', cup: c.name })}>
                {c.name}
              </button>
            ))}
          </div>
          <button type="button" className="btn sm" onClick={() => setOpen({ kind: 'cup', cup: null })}>
            + Add a cup
          </button>
        </section>
        </div>

        <div style={column}>
        <section className="card" style={{ padding: 18 }}>
          <h2 className="h2" style={{ marginBottom: 6 }}>Extras</h2>
          <p style={{ margin: '0 0 12px', fontSize: 13, color: '#4B5563' }}>Setup sheets list them in this order. Drag to reorder, or click a name to change it.</p>
          <div ref={dragExtras.list} style={{ marginBottom: 12, border: '1px solid #E5E7EB', borderRadius: 8, overflow: 'hidden' }}>
            {extras.map((x, i) => (
              <div key={x.name} data-row={x.name} style={{ display: 'flex', alignItems: 'center', gap: 6, minHeight: 40, padding: '2px 10px 2px 14px', borderTop: i ? '1px solid #EEF0F3' : undefined, ...dragExtras.groupStyle(i) }}>
                {dragExtras.grip(x.name, x.name)}
                <button type="button" className="linkbtn" style={{ flex: 1, minWidth: 0, textAlign: 'left', fontSize: 14, fontWeight: 500, color: '#111827' }} title="Change this extra" onClick={() => setOpen({ kind: 'extra', option: x })}>
                  {x.name}
                </button>
              </div>
            ))}
          </div>
          <button type="button" className="btn sm" onClick={() => setOpen({ kind: 'extra', option: null })}>
            + Add an extra
          </button>
        </section>

        <section className="card" style={{ padding: 18 }}>
          <h2 className="h2" style={{ marginBottom: 6 }}>Room layout</h2>
          <p style={{ margin: '0 0 12px', fontSize: 13, color: '#4B5563' }}>Where the tables stand in each section, and how they're turned.</p>
          <button type="button" className="btn sm" onClick={() => navigate('designer')}>
            Open Room Designer
          </button>
        </section>
        </div>

        <div style={column}>
        <section className="card" style={{ padding: 18 }}>
          <h2 className="h2" style={{ marginBottom: 12 }}>Meals &amp; sections</h2>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
            <tbody>
              {live.meals.map((m, i) => {
                const last = i === live.meals.length - 1;
                const td: React.CSSProperties = { padding: '8px 0', borderBottom: last ? undefined : '1px solid #EEF0F3', verticalAlign: 'middle' };
                return (
                  <tr key={m.meal}>
                    <td style={{ ...td, fontWeight: 600, whiteSpace: 'nowrap', paddingRight: 12 }}>{m.meal}</td>
                    <td style={td}>{sectionsSummary(m.sections)}</td>
                    <td style={{ ...td, textAlign: 'right', paddingLeft: 8 }}>
                      <button type="button" className="btn sm" onClick={() => setOpen({ kind: 'meal', meal: m.meal })} aria-label={`Change ${m.meal} sections`}>
                        Change
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>

        {(noResidents || importNote) && (
          <section className="card" style={{ padding: 18 }}>
            <h2 className="h2" style={{ marginBottom: 6 }}>Import residents</h2>
            <p style={{ margin: '0 0 12px', fontSize: 13, color: '#4B5563' }}>
              Load residents, their drinks and seats from your residents file (.json). Works once, in a new app. To copy everything from another computer, use Restore a backup instead.
            </p>
            {noResidents && (
              <button type="button" className="btn sm" onClick={() => fileInput.current?.click()}>
                Choose file…
              </button>
            )}
            <input ref={fileInput} type="file" accept=".json,application/json" hidden onChange={(e) => void importFile(e.target.files?.[0]).finally(() => (e.target.value = ''))} />
            {importNote && <p style={{ margin: '12px 0 0', fontSize: 13, color: '#374151' }}>{importNote}</p>}
          </section>
        )}

        <section className="card" style={{ padding: 18 }}>
          <h2 className="h2" style={{ marginBottom: 6 }}>Backups</h2>
          <p style={{ margin: '0 0 4px', fontSize: 14 }}>Every day, kept for {BACKUP_KEEP} days.</p>
          <p style={{ margin: '0 0 12px', fontSize: 13, color: '#4B5563', wordBreak: 'break-all' }}>{dir ?? FALLBACK_DIR}</p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            <button type="button" className="btn sm" disabled={!desktop} onClick={() => void changeFolder()}>
              Change folder
            </button>
            <button type="button" className="btn sm" disabled={!desktop || !dir} onClick={() => dir && setOpen({ kind: 'restore', dir })}>
              Restore a backup
            </button>
          </div>
          {!desktop && <p style={{ margin: '12px 0 0', fontSize: 12, color: '#6B7280' }}>Backups work in the installed app.</p>}
          {problem && (
            <div role="alert" style={{ margin: '12px 0 0', padding: '10px 12px', borderRadius: 8, background: '#FEF2F2', border: '1px solid #FECACA', fontSize: 13, color: '#7F1D1D', lineHeight: 1.45 }}>
              <strong>Today’s backup couldn’t be saved in this folder</strong> ({problem.error}).{' '}
              {problem.savedTo ? (
                <>
                  It was saved in the app’s own folder instead:
                  <span style={{ display: 'block', wordBreak: 'break-all', color: '#991B1B', marginTop: 2 }}>{problem.savedTo}</span>
                </>
              ) : (
                'No backup was saved today.'
              )}
              {isMac && (
                <span style={{ display: 'block', marginTop: 6 }}>
                  To use this folder again: System Settings → Privacy &amp; Security → Files and Folders → Boulder Estates Dining → turn on Documents Folder, then restart the app. Or choose another folder.
                </span>
              )}
            </div>
          )}
          {note && <p style={{ margin: '12px 0 0', fontSize: 13, color: '#374151' }}>{note}</p>}
        </section>
        </div>
      </div>

      {open?.kind === 'drink' && <DrinkDialog site={site} drink={open.drink} onClose={() => setOpen(null)} />}
      {open?.kind === 'cup' && <CupDialog site={site} cup={open.cup} onClose={() => setOpen(null)} />}
      {open?.kind === 'extra' && <ExtraOptionDialog site={site} option={open.option} onClose={() => setOpen(null)} />}
      {open?.kind === 'meal' && <MealSectionsDialog site={site} meal={open.meal} onClose={() => setOpen(null)} />}
      {open?.kind === 'restore' && <RestoreDialog dir={open.dir} onRestore={restore} onClose={() => setOpen(null)} />}
    </div>
  );
}
