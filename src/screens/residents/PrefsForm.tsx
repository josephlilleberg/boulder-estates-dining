import type { ReactNode } from 'react';
import type { AppData } from '../../db/repo';
import { CHAIR_LABEL, fullName, type Chair, type Resident } from '../../domain/model';
import type { MealName, Site } from '../../domain/sites';
import { CORE_DRINKWARE } from '../../state/settingsActions';

// A dining preferences form on one Letter page, to fill in by hand with a resident: blank, or with
// a resident's name and apt # at the top (nothing else from file). Chair, meals attended, diet,
// drinks and extras by meal, and room for allergies and notes.

export const FORM_PAGE = { w: 816, h: 1056 };
const PAD = 44;
const INK = '#111827';
const SOFT = '#4B5563';
const RULE = '#9CA3AF';
const CHAIRS: Chair[] = ['arm', 'no_arm', 'none'];
const NOTE_LINES = 9;

export function PrefsForm({ data, site, resident: r }: { data: AppData; site: Site; resident: Resident | null }) {
  const meals = site.meals.map((m) => m.meal as MealName);
  const beverages = data.beverages.filter((b) => b.siteId === site.id).sort((a, b) => a.sort - b.sort);
  const extras = data.extraOptions.filter((x) => x.siteId === site.id).sort((a, b) => a.sort - b.sort);
  const offered = (allMeals: boolean, meal: MealName) => allMeals || meal === 'Breakfast';

  return (
    <div className="sheet-page" style={{ width: FORM_PAGE.w, height: FORM_PAGE.h, boxSizing: 'border-box', padding: `${PAD - 6}px ${PAD}px`, background: '#FFFFFF', color: INK, fontFamily: 'Inter, system-ui, sans-serif', fontSize: 12, display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', borderBottom: `2px solid ${INK}`, paddingBottom: 8 }}>
        <span style={{ fontSize: 22, fontWeight: 700 }}>Dining preferences</span>
        <span style={{ fontSize: 12, color: SOFT }}>
          Date <Blank w={120} />
        </span>
      </div>

      <div style={{ display: 'flex', gap: 24, alignItems: 'flex-end' }}>
        <Field label="Name" w={360} value={r ? fullName(r) : ''} />
        <Field label="Apt #" w={110} value={r?.apt ?? ''} />
      </div>

      <Row label="Meals">
        {meals.map((m) => (
          <Check key={m} label={m} />
        ))}
      </Row>
      <Row label="Chair">
        {CHAIRS.map((c) => (
          <Check key={c} label={CHAIR_LABEL[c]} />
        ))}
      </Row>
      <Row label="Diet">
        <Check label="Diabetic diet" />
      </Row>

      <Section title="Drinks" hint={`Two drinks and a coffee or tea at each meal. Cups: ${CORE_DRINKWARE.join(', ')} (glass and to-go cup come full or half).`}>
        <table style={TABLE}>
          <thead>
            <tr>
              <th style={{ ...TH, width: 90 }}>Meal</th>
              <th style={TH}>Drink 1</th>
              <th style={TH}>Drink 2</th>
              <th style={TH}>Coffee or tea</th>
            </tr>
          </thead>
          <tbody>
            {meals.map((m) => (
              <tr key={m}>
                <td style={{ ...DRINK_TD, fontWeight: 600 }}>{m}</td>
                <td style={DRINK_TD} />
                <td style={DRINK_TD} />
                <td style={DRINK_TD} />
              </tr>
            ))}
          </tbody>
        </table>
        <div style={{ marginTop: 6, fontSize: 10.5, color: SOFT, lineHeight: 1.45 }}>
          <b style={{ color: INK }}>We serve:</b> {beverages.map((b) => b.name).join(', ')}
        </div>
      </Section>

      {extras.length > 0 && (
        <Section title="Extras" hint="Tick what they'd like and write how many; circle or write the kind.">
          <table style={TABLE}>
            <thead>
              <tr>
                <th style={TH}>Extra</th>
                {meals.map((m) => (
                  <th key={m} style={{ ...TH, width: 92, textAlign: 'center' }}>
                    {m}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {extras.map((x) => (
                <tr key={x.name}>
                  <td style={TD}>
                    <span style={{ fontWeight: 600 }}>{x.name}</span>
                    {x.variants.length > 0 && <span style={{ color: SOFT, fontSize: 10.5 }}> · {x.variants.join(', ')}</span>}
                  </td>
                  {meals.map((m) => {
                    if (!offered(x.allMeals, m)) return <td key={m} style={{ ...TD, background: '#F3F4F6' }} />;
                    return (
                      <td key={m} style={{ ...TD, textAlign: 'center', whiteSpace: 'nowrap' }}>
                        <Box />
                        {x.counted && <span style={{ marginLeft: 6 }}>× ___</span>}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </Section>
      )}

      <Section title="Allergies and notes">
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          {Array.from({ length: NOTE_LINES }, (_, i) => (
            <div key={i} style={{ height: 28, borderBottom: `1px solid ${RULE}` }} />
          ))}
        </div>
      </Section>
    </div>
  );
}

const TABLE = { width: '100%', borderCollapse: 'collapse' as const, fontSize: 12 };
const TH = { textAlign: 'left' as const, fontSize: 11, fontWeight: 600, color: SOFT, padding: '4px 8px', borderBottom: `1.5px solid ${INK}` };
const TD = { padding: '0 8px', height: 30, border: `1px solid ${RULE}`, verticalAlign: 'middle' as const };
/** Taller: room to write a drink and its cup by hand. */
const DRINK_TD = { ...TD, height: 46 };

function Section({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, marginBottom: 6 }}>
        <span style={{ fontSize: 14, fontWeight: 700 }}>{title}</span>
        {hint && <span style={{ fontSize: 10.5, color: SOFT }}>{hint}</span>}
      </div>
      {children}
    </div>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
      <span style={{ width: 60, fontSize: 13, fontWeight: 700 }}>{label}</span>
      {children}
    </div>
  );
}

function Field({ label, w, value }: { label: string; w: number; value: string }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'flex-end', gap: 8, fontSize: 13, fontWeight: 700 }}>
      {label}
      <span style={{ display: 'inline-block', width: w, borderBottom: `1px solid ${INK}`, fontSize: 14, fontWeight: 500, paddingBottom: 2, minHeight: 18 }}>{value}</span>
    </span>
  );
}

const Blank = ({ w }: { w: number }) => <span style={{ display: 'inline-block', width: w, borderBottom: `1px solid ${INK}` }} />;

const Box = () => <span style={{ display: 'inline-block', width: 13, height: 13, boxSizing: 'border-box', border: `1.5px solid ${INK}`, borderRadius: 2, verticalAlign: 'middle' }} />;

function Check({ label }: { label: string }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13 }}>
      <Box />
      {label}
    </span>
  );
}
