"use client";
import type { ReactNode } from "react";
import { addDays, MONTHS, WEEKDAYS, weekdayOf } from "@/lib/schedule";

/** "2027-02" → all dates of that month. */
export function monthDates(month: string): string[] {
  const out: string[] = [];
  for (let d = `${month}-01`; d.startsWith(month); d = addDays(d, 1)) out.push(d);
  return out;
}
export const monthLabel = (month: string) => `${MONTHS[Number(month.slice(5, 7)) - 1]} ${month.slice(0, 4)}`;
export function shiftMonth(month: string, by: number) {
  let y = Number(month.slice(0, 4));
  let m = Number(month.slice(5, 7)) - 1 + by;
  y += Math.floor(m / 12);
  m = ((m % 12) + 12) % 12;
  return `${y}-${String(m + 1).padStart(2, "0")}`;
}

/** A month as a 7-column grid. `cell` draws each day's content; blank cells pad the first week. */
export function MonthGrid({ month, today, selected, onSelect, cell, mini, dayClass, label }: {
  month: string; today: string; selected?: string; onSelect?: (date: string) => void;
  cell?: (date: string) => ReactNode; mini?: boolean; dayClass?: (date: string) => string; label?: (date: string) => string;
}) {
  const dates = monthDates(month);
  const lead = weekdayOf(dates[0]);
  return (
    <div className={mini ? "mini-cal" : undefined}>
      <div className="cal" role="grid" aria-label={monthLabel(month)}>
        {(mini ? ["S", "M", "T", "W", "T", "F", "S"] : WEEKDAYS).map((w, i) => <div key={i} className="cal-head" role="columnheader">{w}</div>)}
        {Array.from({ length: lead }, (_, i) => <div key={`b${i}`} className="cal-cell blank" aria-hidden="true" />)}
        {dates.map((d) => {
          const n = Number(d.slice(8));
          const cls = ["cal-cell", d === today ? "today" : "", d === selected ? "selected" : "", dayClass?.(d) ?? ""].join(" ");
          return (
            <button key={d} className={cls} onClick={() => onSelect?.(d)} aria-pressed={d === selected} aria-label={label?.(d) ?? d}>
              {mini ? n : (
                <>
                  <span className="cal-num"><span>{n}</span>{d === today && <span className="pill pill-open" style={{ fontSize: 10, padding: "1px 6px" }}>TODAY</span>}</span>
                  {cell?.(d)}
                </>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
