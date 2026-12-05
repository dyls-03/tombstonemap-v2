"use client";

import { useActionState } from "react";
import { moderateSpot } from "@/app/admin/actions";

export default function ModerationForm({ spotId, status }: { spotId: string; status: string }) {
  const [state, action, pending] = useActionState(moderateSpot, { error: null, success: null });
  return (
    <form action={action} className="mt-5 border-t border-white/10 pt-4">
      <input type="hidden" name="spot_id" value={spotId} />
      <fieldset disabled={pending} className="disabled:opacity-50">
        <legend className="sr-only">Moderation decision</legend>
        <label className="block text-sm text-white/65">Review reason (optional, administrator record)
          <textarea name="reason" rows={2} maxLength={1000} className="mt-2 block w-full rounded-xl border border-white/15 bg-black px-3 py-2 text-white outline-none focus:border-cyan-300" />
        </label>
        <div className="mt-3 flex flex-wrap gap-3 text-sm">
          {status === "pending" && <button name="decision" value="approve" className="rounded-xl border border-cyan-300/30 bg-cyan-300/10 px-4 py-2 text-cyan-200">Approve</button>}
          {status === "pending" && <button name="decision" value="reject" className="rounded-xl border border-red-300/20 px-4 py-2 text-red-200">Decline</button>}
          {status === "published" && <button name="decision" value="archive" className="rounded-xl border border-white/20 px-4 py-2 text-white/75">Archive</button>}
          {pending && <span role="status" className="self-center text-white/50">Saving…</span>}
        </div>
      </fieldset>
      {state.error && <p role="alert" className="mt-3 text-sm text-red-200">{state.error}</p>}
      {state.success && <p role="status" className="mt-3 text-sm text-cyan-200">{state.success}</p>}
    </form>
  );
}
