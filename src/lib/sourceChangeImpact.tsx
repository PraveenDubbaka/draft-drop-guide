import { Fragment } from "react";

/** Generic sentence under the Edit Engagement delete card title (replaces the per-year switch sentence). */
export const SOURCE_CHANGE_NOTICE = "Data source/dates have been edited on this engagement, which may lead to the following impacts:";

export type YearSwitch = { year: string; from: string; to: string };
export type ImpactRow = { text: string; note?: string; tag: string; variant: "destructive" | "info" | "warning" };

const joinList = (items: string[]) =>
  items.length <= 1 ? (items[0] ?? "") : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;

/** Names changed years for row copy: Current Year reads "the current year". */
export const impactYearList = (years: string[]) =>
  joinList(years.map(y => (y === "Current Year" ? "the current year" : y)));

/** Impact rows for the changed years; current-year-only rows appear only when Current Year is among them. */
export function impactRows(years: string[]): ImpactRow[] {
  const cy = years.includes("Current Year");
  const rows: (ImpactRow | false)[] = [
    { text: `Already posted adjusting entries for ${impactYearList(years)}`, tag: "Would be deleted", variant: "destructive" },
    { text: "Manually added new accounts, removed from all years", tag: "Would be deleted", variant: "destructive" },
    cy && { text: "Issues, comments and requests raised till date for the current year", note: "Only applicable to current year changes", tag: "Would be deleted", variant: "destructive" },
    cy && { text: "Documents added till date, to a temporary folder", tag: "Will be moved", variant: "info" },
    { text: "Workbook changes (LHS grouping and schedules)", tag: "May be impacted", variant: "warning" },
  ];
  return rows.filter(Boolean) as ImpactRow[];
}

/** Plain-text form of the switch sentence (without the trailing clause). */
export function switchSentenceText(switches: YearSwitch[]): string {
  const parts = switches.map((s, i) => `${s.year}${i === 0 ? " has been switched" : ""} from ${s.from} to ${s.to}`);
  if (parts.length <= 1) return parts[0] ?? "";
  if (parts.length === 2) return `${parts[0]}, and ${parts[1]}`;
  return `${parts.slice(0, -1).join(", ")}, and ${parts[parts.length - 1]}`;
}

/** Same sentence with year and source names in bold, followed by `suffix`. */
export function SwitchSentence({ switches, suffix }: { switches: YearSwitch[]; suffix: string }) {
  const n = switches.length;
  return (
    <>
      {switches.map((s, i) => (
        <Fragment key={s.year}>
          {i > 0 && (n === 2 ? ", and " : i === n - 1 ? ", and " : ", ")}
          <strong>{s.year}</strong>{i === 0 ? " has been switched" : ""} from <strong>{s.from}</strong> to <strong>{s.to}</strong>
        </Fragment>
      ))}
      {suffix}
    </>
  );
}
