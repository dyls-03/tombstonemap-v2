import { describe, expect, it } from "vitest";
import { canonicalCountry, COUNTRY_NAMES, matchesCountry } from "../../lib/countries";
import locations from "../../data/locations.json";

describe("country names", () => {
  it("preserves the spellings used by existing filters and UK nations", () => {
    for (const country of new Set(locations.map((spot) => spot.country))) {
      expect(canonicalCountry(country)).toBe(country === "Dublin" ? "Ireland" : country);
      expect(COUNTRY_NAMES).toContain(canonicalCountry(country));
    }
    expect(COUNTRY_NAMES).not.toContain("Dublin");
    expect(new Set(COUNTRY_NAMES).size).toBe(COUNTRY_NAMES.length);
  });

  it("supports countries with no existing spots", () => {
    expect(COUNTRY_NAMES).toContain("Argentina");
    expect(COUNTRY_NAMES).toContain("South Africa");
    expect(COUNTRY_NAMES.length).toBeGreaterThan(200);
  });

  it("finds partial names, abbreviations and names without accents", () => {
    expect(matchesCountry("United States", "USA")).toBe(true);
    expect(matchesCountry("United Kingdom", "UK")).toBe(true);
    expect(matchesCountry("Northern Ireland", "northern")).toBe(true);
    expect(matchesCountry("Curaçao", "curacao")).toBe(true);
    expect(matchesCountry("Turkey", "Türkiye")).toBe(true);
    expect(matchesCountry("France", "Atlantis")).toBe(false);
  });
});
