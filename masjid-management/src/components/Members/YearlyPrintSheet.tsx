import { createPortal } from 'react-dom';
import BrandMark from '../BrandMark';
import type { Contact, YearlyScheduleMember } from '../../services/api';

// The yearly food time table as one printed A4 page (or "Save as PDF" from the
// same print dialog) - the layout of the Excel sheet the committee used to
// share: Sl No, the home's name, its day in each month, and its phone. A month
// with two turns is shaded, as in the sheet. Swaps are shown as they stand
// (a day swapped away is left out, a day swapped in is shown).
//
// Rendered into <body> beside #root, hidden on screen; the print rules hide
// #root and show only this sheet (the same approach as TransactionReceipt).
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// Who to call, as Settings > Help shows them. A contact with no number yet (Nil) gets a blank line to write it by hand.
const GROUPS: { key: Contact['group_key']; label: string }[] = [
  { key: 'muaddin', label: 'Muaddin' },
  { key: 'committee', label: 'Masjid committee' },
  { key: 'query', label: 'About this app' },
];

export default function YearlyPrintSheet({ year, members, phones, contacts }: { year: number; members: YearlyScheduleMember[]; phones: Map<string, string>; contacts: Contact[] }) {
  const groups = GROUPS.map((g) => ({ ...g, list: contacts.filter((c) => c.group_key === g.key) })).filter((g) => g.list.length);
  const anyPhone = members.some((m) => phones.get(String(m.id)));
  return createPortal(
    <div className="yearly-print-sheet" aria-hidden="true">
      <header className="yp-head">
        <span className="yp-mark"><BrandMark size={46} /></span>
        <span className="yp-title">
          <b>Food Time Table - {year}</b>
          <small>Masjid Rahma</small>
        </span>
      </header>
      <table className="yp-table">
        <thead>
          <tr>
            <th className="yp-no">Sl No</th>
            <th className="yp-name">Name</th>
            {MONTHS.map((m) => <th key={m}>{m}</th>)}
            {anyPhone && <th className="yp-phone">Phone No</th>}
          </tr>
        </thead>
        <tbody>
          {members.map((m, i) => (
            <tr key={m.id}>
              <td className="yp-no">{i + 1}</td>
              <td className="yp-name">{m.name}</td>
              {m.months.map((entries, mi) => {
                const days = entries.filter((e) => e.swapped !== 'away').map((e) => e.day);
                return <td key={mi} className={days.length > 1 ? 'yp-two' : undefined}>{days.length ? days.join(',') : ''}</td>;
              })}
              {anyPhone && <td className="yp-phone">{phones.get(String(m.id)) || ''}</td>}
            </tr>
          ))}
        </tbody>
      </table>
      {groups.length > 0 && (
        <section className="yp-contacts">
          {groups.map((g) => (
            <div key={g.key} className="yp-contact-box">
              <b>{g.label}</b>
              {g.list.map((c) => (
                <span key={c.id} className="yp-contact"><span>{c.name}</span>{c.phone ? <strong>{c.phone}</strong> : <i className="yp-blank" />}</span>
              ))}
            </div>
          ))}
        </section>
      )}
      <footer className="yp-foot">
        <span><i className="yp-two-key" /> two turns in the month</span>
        <span>Printed {new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
      </footer>
    </div>,
    document.body,
  );
}
