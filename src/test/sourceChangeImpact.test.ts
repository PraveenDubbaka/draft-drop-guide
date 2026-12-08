import { describe, it, expect } from "vitest";
import { impactRows, switchSentenceText } from "@/lib/sourceChangeImpact";

describe("source change impact", () => {
  it("joins multiple year switches in one sentence", () => {
    expect(switchSentenceText([
      { year: "Current Year", from: "QuickBooks", to: "CSV" },
      { year: "Prior Year 1", from: "CSV", to: "QuickBooks" },
    ])).toBe("Current Year has been switched from QuickBooks to CSV, and Prior Year 1 from CSV to QuickBooks");
  });
  it("prior-year-only change hides current-year rows", () => {
    const rows = impactRows(["Prior Year 1"]);
    expect(rows.map(r => r.text)).toEqual([
      "Already posted adjusting entries for Prior Year 1",
      "Manually added new accounts, removed from all years",
      "Workbook changes (LHS grouping and schedules)",
    ]);
  });
  it("current year change shows issues and documents rows", () => {
    const rows = impactRows(["Current Year", "Prior Year 1"]);
    expect(rows[0].text).toBe("Already posted adjusting entries for the current year and Prior Year 1");
    expect(rows.map(r => r.tag)).toEqual(["Would be deleted", "Would be deleted", "Would be deleted", "Will be moved", "May be impacted"]);
  });
});
