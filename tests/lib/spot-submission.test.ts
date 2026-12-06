import { describe, expect, it } from "vitest";
import { parseSpotSubmission } from "../../components/account/spot-validation";

function validForm() {
  const form = new FormData();
  for (const [name, value] of Object.entries({ name: "Coastal spot", region: "Cornwall", country: "United Kingdom", type: "cliff", lat: "50.2", lng: "-5.1", visibility: "private", heights: "3, 5.5" })) form.set(name, value);
  return form;
}

describe("spot submission validation", () => {
  it.each(["", "Atlantis", "Engalnd", "<script>"])("rejects an unrecognised country %s", (value) => {
    const form = validForm();
    form.set("country", value);
    expect(parseSpotSubmission(form).error).toBe("Choose a country from the list.");
  });

  it.each([[" england ", "England"], ["USA", "United States"], ["UK", "United Kingdom"], ["Türkiye", "Turkey"], ["curacao", "Curaçao"]])("saves %s with the canonical country name %s", (input, expected) => {
    const form = validForm();
    form.set("country", input);
    expect(parseSpotSubmission(form).data?.country).toBe(expected);
  });

  it("keeps coordinates and optional fields while accepting zero coordinates", () => {
    const form = validForm();
    form.set("lat", "0");
    form.set("lng", "0");
    expect(parseSpotSubmission(form)).toMatchObject({ data: { lat: 0, lng: 0, heights: [3, 5.5], required_tier: 1, notes: null, access_notes: null } });
  });

  it.each(["", "Infinity", "NaN", "91", "-91"])("rejects invalid latitude %s", (value) => {
    const form = validForm();
    form.set("lat", value);
    expect(parseSpotSubmission(form).error).toBeDefined();
  });

  it.each(["", "Infinity", "181", "-181"])("rejects invalid longitude %s", (value) => {
    const form = validForm();
    form.set("lng", value);
    expect(parseSpotSubmission(form).error).toBeDefined();
  });

  it.each(["0", "-1", "3,", "3,,5", "Infinity", "201", Array(17).fill("3").join(",")])("rejects invalid heights %s", (value) => {
    const form = validForm();
    form.set("heights", value);
    expect(parseSpotSubmission(form).error).toBeDefined();
  });

  it("permits only three member tiers and ignores an injected tier for public spots", () => {
    const form = validForm();
    form.set("visibility", "members");
    form.set("required_tier", "4");
    expect(parseSpotSubmission(form).error).toBeDefined();
    form.set("required_tier", "3");
    expect(parseSpotSubmission(form).data?.required_tier).toBe(3);
    form.set("visibility", "public");
    form.set("required_tier", "999");
    expect(parseSpotSubmission(form).data?.required_tier).toBe(1);
  });

  it("does not accept forged visibility or spot types", () => {
    const form = validForm();
    form.set("visibility", "admin");
    expect(parseSpotSubmission(form).error).toBeDefined();
    form.set("visibility", "private");
    form.set("type", "<script>");
    expect(parseSpotSubmission(form).error).toBeDefined();
  });

  it("rejects unknown tags and excessive field lengths", () => {
    const form = validForm();
    form.append("tags", "unknown");
    expect(parseSpotSubmission(form).error).toBeDefined();
    form.delete("tags");
    form.set("notes", "x".repeat(4001));
    expect(parseSpotSubmission(form).error).toBeDefined();
    form.delete("notes");
    form.set("name", "x".repeat(121));
    expect(parseSpotSubmission(form).error).toBeDefined();
  });

  it("does not copy forged account, points or publication fields into the RPC payload", () => {
    const form = validForm();
    form.set("created_by", "another-account");
    form.set("points", "99999");
    form.set("status", "published");
    const { data } = parseSpotSubmission(form);
    expect(data).not.toHaveProperty("created_by");
    expect(data).not.toHaveProperty("points");
    expect(data).not.toHaveProperty("status");
  });
});
