import Link from "next/link";

export type AccountSpot = {
  id: string;
  slug: string;
  name: string;
  country: string;
  region: string;
  type: string;
  lat: number;
  lng: number;
  status: string;
  visibility: string;
  required_tier: number;
  created_at: string;
  updated_at: string;
  created_by?: string | null;
  notes: string | null;
  access_notes: string | null;
  heights: number[] | null;
  tags: string[] | null;
};

export const ACCOUNT_SPOT_COLUMNS = "id,slug,name,country,region,type,lat,lng,status,visibility,required_tier,created_at,updated_at,created_by,notes,access_notes,heights,tags";

export function SpotSummary({ spot }: { spot: AccountSpot }) {
  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="break-words text-lg font-semibold">{spot.status === "published" ? <Link href={`/spots/${encodeURIComponent(spot.slug)}`} className="hover:text-cyan-200">{spot.name}</Link> : spot.name}</h3>
          <p className="mt-1 text-sm text-white/55">{spot.region}, {spot.country}</p>
        </div>
        <div className="flex flex-wrap gap-2 text-xs">
          <span className="rounded-full border border-white/15 px-3 py-1 text-white/75">{spot.visibility === "members" ? `Members: tier ${spot.required_tier}+` : spot.visibility === "private" ? "Private" : "Public"}</span>
          <span className="rounded-full border border-cyan-300/20 bg-cyan-300/5 px-3 py-1 text-cyan-200">{spot.status === "archived" ? "Archived / declined" : spot.status}</span>
        </div>
      </div>
      <details className="mt-4 text-sm text-white/60">
        <summary className="cursor-pointer text-white/75 hover:text-cyan-200">Submission details</summary>
        <dl className="mt-3 grid gap-3 sm:grid-cols-2">
          <div><dt className="text-white/40">Coordinates</dt><dd className="mt-1 break-words">{spot.lat}, {spot.lng}</dd></div>
          <div><dt className="text-white/40">Type / heights</dt><dd className="mt-1">{spot.type}{spot.heights?.length ? ` · ${spot.heights.join(", ")} m` : ""}</dd></div>
        </dl>
        {spot.tags?.length ? <p className="mt-3">Additional types: {spot.tags.join(", ")}</p> : null}
        {spot.notes && <p className="mt-3 whitespace-pre-wrap break-words">{spot.notes}</p>}
        {spot.access_notes && <p className="mt-3 whitespace-pre-wrap break-words">Access: {spot.access_notes}</p>}
      </details>
    </>
  );
}
