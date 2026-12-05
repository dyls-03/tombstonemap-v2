"use client";

import { useActionState, useState } from "react";
import { submitSpot } from "@/app/spots/new/actions";
import { SPOT_TYPES, type SpotSubmission } from "./spot-validation";

const inputClass = "mt-2 block w-full rounded-xl border border-white/20 bg-black px-4 py-3 text-white outline-none focus:border-cyan-300";

export default function SpotSubmissionForm({ initialSpot, saveAction = submitSpot }: { initialSpot?: SpotSubmission & { id: string }; saveAction?: typeof submitSpot }) {
  const [state, action, pending] = useActionState(saveAction, { error: null });
  const [visibility, setVisibility] = useState<string>(initialSpot?.visibility ?? "private");

  return (
    <form action={action} className="mt-8 space-y-6">
      {initialSpot && <input type="hidden" name="spot_id" value={initialSpot.id} />}
      <fieldset disabled={pending} className="space-y-6 disabled:opacity-60">
        <legend className="sr-only">Spot details</legend>
        <label className="block text-sm text-white/80">Spot name
          <input name="name" defaultValue={initialSpot?.name} required maxLength={120} className={inputClass} autoComplete="off" />
        </label>
        <div className="grid gap-5 sm:grid-cols-2">
          <label className="block text-sm text-white/80">Region
            <input name="region" defaultValue={initialSpot?.region} required maxLength={100} className={inputClass} autoComplete="off" />
          </label>
          <label className="block text-sm text-white/80">Country
            <input name="country" defaultValue={initialSpot?.country} required maxLength={100} className={inputClass} autoComplete="country-name" />
          </label>
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          <label className="block text-sm text-white/80">Latitude
            <input name="lat" defaultValue={initialSpot?.lat} type="number" step="any" min={-90} max={90} required className={inputClass} placeholder="51.5074" />
          </label>
          <label className="block text-sm text-white/80">Longitude
            <input name="lng" defaultValue={initialSpot?.lng} type="number" step="any" min={-180} max={180} required className={inputClass} placeholder="-0.1278" />
          </label>
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          <label className="block text-sm text-white/80">Spot type
            <select name="type" defaultValue={initialSpot?.type ?? "cliff"} className={inputClass}>
              {SPOT_TYPES.map((type) => <option key={type} value={type}>{type}</option>)}
            </select>
          </label>
          <label className="block text-sm text-white/80">Heights in metres (optional)
            <input name="heights" defaultValue={initialSpot?.heights.join(", ")} maxLength={200} className={inputClass} placeholder="3, 5, 8" />
          </label>
        </div>
        <fieldset className="rounded-xl border border-white/10 p-4">
          <legend className="px-2 text-sm text-white/80">Additional types (optional)</legend>
          <div className="flex flex-wrap gap-4">
            {SPOT_TYPES.map((type) => <label key={type} className="flex items-center gap-2 text-sm text-white/70"><input type="checkbox" name="tags" value={type} defaultChecked={initialSpot?.tags.includes(type)} className="accent-cyan-300" />{type}</label>)}
          </div>
        </fieldset>
        <label className="block text-sm text-white/80">Notes (optional)
          <textarea name="notes" defaultValue={initialSpot?.notes ?? ""} maxLength={4000} rows={4} className={inputClass} />
        </label>
        <label className="block text-sm text-white/80">Access notes (optional)
          <textarea name="access_notes" defaultValue={initialSpot?.access_notes ?? ""} maxLength={4000} rows={3} className={inputClass} />
        </label>
        <div className="rounded-2xl border border-cyan-300/20 bg-cyan-300/5 p-5">
          <label className="block text-sm text-white/80">Who can see this spot?
            <select name="visibility" value={visibility} disabled={initialSpot?.visibility === "private"} onChange={(event) => setVisibility(event.target.value)} className={inputClass} aria-describedby="visibility-help">
              <option value="private">Private — owner and administrator</option>
              <option value="public">Public — anyone{initialSpot ? "" : ", after approval"}</option>
              <option value="members">Members — selected tier and above{initialSpot ? "" : ", after approval"}</option>
            </select>
          </label>
          {initialSpot?.visibility === "private" && <input type="hidden" name="visibility" value="private" />}
          {visibility === "members" && <label className="mt-4 block text-sm text-white/80">Minimum member tier
            <select name="required_tier" defaultValue={initialSpot?.required_tier ?? 1} className={inputClass}>
              <option value="1">Tier 1 — all signed-in members</option>
              <option value="2">Tier 2 — 50 contribution points</option>
              <option value="3">Tier 3 — 150 contribution points</option>
            </select>
          </label>}
          <p id="visibility-help" className="mt-4 text-sm leading-relaxed text-white/65">
            {initialSpot?.visibility === "private" ? "Administrator edits cannot publish a private spot. This location stays private to its owner and the administrator." : initialSpot ? "Changes to published spots take effect immediately. Pending submissions remain pending. Contribution points adjust to the saved visibility. Check that any visibility change is appropriate before saving." : visibility === "private" ? "Private spots appear immediately for your account. Administrators can access them for site administration. They earn no points." : "Shared spots are reviewed before appearing on the map. Approved public spots earn 10 points; approved member spots earn 5. Nearby shared submissions may be declined as duplicates."}
          </p>
        </div>
        <p className="text-sm leading-relaxed text-white/55">Only submit information you have permission to share. Do not include anyone’s personal details or imply a location is safe, legal to access, or suitable for jumping.</p>
        <button type="submit" className="rounded-xl border border-cyan-300/30 bg-cyan-300/10 px-5 py-3 font-medium text-cyan-200 disabled:cursor-wait">{pending ? "Saving…" : initialSpot ? "Save spot changes" : visibility === "private" ? "Save private spot" : "Submit for review"}</button>
      </fieldset>
      {state.error && <p role="alert" className="rounded-xl border border-red-400/30 bg-red-400/10 p-4 text-sm text-red-200">{state.error}</p>}
    </form>
  );
}
