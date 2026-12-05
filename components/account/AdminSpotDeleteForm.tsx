"use client";

import { useActionState } from "react";
import { deleteAdminSpot } from "@/app/admin/actions";

export default function AdminSpotDeleteForm({ spotId }: { spotId: string }) {
  const [state, action, pending] = useActionState(deleteAdminSpot, { error: null });
  return (
    <form action={action} className="mt-5 space-y-4">
      <input type="hidden" name="spot_id" value={spotId} />
      <fieldset disabled={pending} className="space-y-4 disabled:opacity-60">
        <legend className="sr-only">Confirm permanent spot deletion</legend>
        <label className="block text-sm text-white/80">Type DELETE to confirm
          <input name="confirmation" autoComplete="off" pattern="DELETE" maxLength={6} required className="mt-2 block w-full rounded-xl border border-red-300/25 bg-black px-4 py-3 text-white outline-none focus:border-red-200" />
        </label>
        <button className="rounded-xl border border-red-300/30 bg-red-300/10 px-4 py-3 text-sm font-medium text-red-200">{pending ? "Deleting…" : "Permanently delete this spot"}</button>
      </fieldset>
      {state.error && <p role="alert" className="text-sm text-red-200">{state.error}</p>}
    </form>
  );
}
