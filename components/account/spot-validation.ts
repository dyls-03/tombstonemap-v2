import { canonicalCountry } from "../../lib/countries";

export const SPOT_TYPES = ["cliff", "board", "bridge", "platform", "swing", "tree", "roof"] as const;
export const SPOT_VISIBILITIES = ["public", "members", "private"] as const;

export type SpotSubmission = {
  name: string;
  region: string;
  country: string;
  type: (typeof SPOT_TYPES)[number];
  lat: number;
  lng: number;
  heights: number[];
  tags: string[];
  notes: string | null;
  access_notes: string | null;
  visibility: (typeof SPOT_VISIBILITIES)[number];
  required_tier: number;
};

type ValidationResult = { data: SpotSubmission; error?: never } | { error: string; data?: never };

// The database repeats these checks and controls publication, ownership and points.
export function parseSpotSubmission(formData: FormData): ValidationResult {
  const text = (key: string) => typeof formData.get(key) === "string" ? (formData.get(key) as string).trim() : "";
  const name = text("name");
  const region = text("region");
  const country = canonicalCountry(text("country"));
  const type = text("type");
  const visibility = text("visibility");
  const notes = text("notes");
  const accessNotes = text("access_notes");
  if (!name || name.length > 120 || !region || region.length > 100) {
    return { error: "Enter a spot name (up to 120 characters) and region (up to 100 characters)." };
  }
  if (!country) return { error: "Choose a country from the list." };
  if (!SPOT_TYPES.includes(type as SpotSubmission["type"]) || !SPOT_VISIBILITIES.includes(visibility as SpotSubmission["visibility"])) {
    return { error: "Choose a valid spot type and visibility." };
  }
  const lat = Number(text("lat"));
  const lng = Number(text("lng"));
  if (!text("lat") || !text("lng") || !Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lng) || lng < -180 || lng > 180) {
    return { error: "Enter valid latitude (-90 to 90) and longitude (-180 to 180)." };
  }
  const requiredTier = visibility === "members" ? Number(text("required_tier")) : 1;
  if (!Number.isInteger(requiredTier) || requiredTier < 1 || requiredTier > 3) {
    return { error: "Choose member tier 1, 2 or 3." };
  }
  const heights = text("heights") ? text("heights").split(",").map((value) => value.trim()).map((value) => value ? Number(value) : NaN) : [];
  if (heights.length > 16 || heights.some((height) => !Number.isFinite(height) || height <= 0 || height > 200)) {
    return { error: "Enter up to 16 positive heights in metres, separated by commas (maximum 200 metres)." };
  }
  const tags = formData.getAll("tags");
  if (tags.length > SPOT_TYPES.length || tags.some((tag) => typeof tag !== "string" || !SPOT_TYPES.includes(tag as SpotSubmission["type"]))) {
    return { error: "Choose valid spot tags." };
  }
  if (notes.length > 4000 || accessNotes.length > 4000) {
    return { error: "Keep notes and access notes under 4,000 characters each." };
  }
  return { data: {
    name, region, country, type: type as SpotSubmission["type"], lat, lng, heights,
    tags: [...new Set(tags as string[])], notes: notes || null, access_notes: accessNotes || null,
    visibility: visibility as SpotSubmission["visibility"], required_tier: requiredTier,
  } };
}
