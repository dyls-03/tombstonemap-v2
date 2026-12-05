import type { Spot } from "@/types/location";

export default function SpotVisibility({ spot }: { spot: Spot }) {
  if (!spot.visibility || spot.visibility === "public") return null;
  return <p className="mt-3 rounded-xl border border-amber-300/20 bg-amber-300/5 px-3 py-2 text-xs text-amber-200">
    {spot.visibility === "private" ? "Private · owner and administrator" : `Members · tier ${spot.requiredTier ?? 1} and above`}
  </p>;
}
