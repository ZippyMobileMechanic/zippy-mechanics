import {
  BONUS_HOLIDAY_COPY,
  BONUS_SIGN_ON_COPY,
  BONUS_TERMS_COPY,
  chicagoToday,
  federalHolidays,
  formatHolidayDate,
} from "@/lib/bonus-copy";

/** Bonus program offer shown in both mechanic sections (independent mechanics and dealership techs). */
export function MechanicBonusOffer({ compact = false }: { compact?: boolean }) {
  const year = Number(chicagoToday().slice(0, 4));
  return (
    <div className="notice mechanic-bonus-offer" style={{ marginTop: compact ? 8 : 12 }}>
      <strong>🎁 Mechanic bonuses</strong>
      <div><span className="pill mint no-work-badge"><strong>No work required on holidays</strong></span></div>
      <ul style={{ margin: "6px 0", paddingLeft: 18 }}>
        <li><strong>{BONUS_SIGN_ON_COPY}</strong></li>
        <li>{BONUS_HOLIDAY_COPY}</li>
      </ul>
      <details>
        <summary>See the 11 federal holidays ({year} dates)</summary>
        <ul style={{ margin: "6px 0", paddingLeft: 18 }}>
          {federalHolidays(year).map((h) => (
            <li key={h.date}>{h.name} — {formatHolidayDate(h.date)}</li>
          ))}
        </ul>
        <div className="muted">Paid on the actual holiday date. Only jobs completed before the holiday count toward eligibility, so declining or not taking jobs on a holiday never counts against you. "Active" means at least 5 completed repair jobs in the 30 days before the holiday.</div>
      </details>
      <div className="muted" style={{ marginTop: 6 }}>{BONUS_TERMS_COPY}</div>
    </div>
  );
}
