import countries from "../data/countries.json";

// Pinned English CLDR display names, including the UK nations used by existing
// spots. Keep established spellings (for example Turkey and Cape Verde) so new
// submissions use the same values as the spot browser's exact-match filters.
export const COUNTRY_NAMES: readonly string[] = countries;

function searchText(value: string): string {
  return value.trim().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[.'’]/g, "").replace(/\s+/g, " ").toLowerCase();
}

const aliases: Readonly<Record<string, string>> = {
  UK: "United Kingdom",
  GB: "United Kingdom",
  Britain: "United Kingdom",
  "Great Britain": "United Kingdom",
  USA: "United States",
  US: "United States",
  "United States of America": "United States",
  "Cabo Verde": "Cape Verde",
  "Czech Republic": "Czechia",
  Türkiye: "Turkey",
  Turkiye: "Turkey",
  "Republic of Ireland": "Ireland",
  "Republic of Korea": "South Korea",
  "Viet Nam": "Vietnam",
};

const countryBySearchText = new Map(COUNTRY_NAMES.map((name) => [searchText(name), name]));
for (const [alias, country] of Object.entries(aliases)) countryBySearchText.set(searchText(alias), country);

export function canonicalCountry(value: string): string | null {
  // One original Irish record has its county in the country column. Allow its
  // edit form to select Ireland without adding a city to the country picker.
  if (searchText(value) === "dublin") return "Ireland";
  return countryBySearchText.get(searchText(value)) ?? null;
}

export function matchesCountry(country: string, query: string): boolean {
  const needle = searchText(query);
  return searchText(country).includes(needle)
    || Object.entries(aliases).some(([alias, target]) => target === country && searchText(alias).includes(needle));
}
