"use client";
import { useActionState } from "react";
import Link from "next/link";
import { changePassword, requestReset, confirmReset } from "@/lib/actions";
import { Msg } from "./Forms";

const L = ({ t, children }: { t: string; children: React.ReactNode }) => <label className="block text-sm font-bold">{t}<div className="mt-1.5">{children}</div></label>;

export function ChangePasswordForm() {
  const [s, act, pending] = useActionState(changePassword, undefined);
  return (
    <form key={s?.ok ?? "f"} action={act} className="space-y-4">
      <L t="Current password"><input name="current" type="password" autoComplete="current-password" required className="field" /></L>
      <L t="New password (10 characters or more)"><input name="next" type="password" autoComplete="new-password" minLength={10} maxLength={200} required className="field" /></L>
      <L t="Repeat the new password"><input name="again" type="password" autoComplete="new-password" minLength={10} maxLength={200} required className="field" /></L>
      <Msg s={s} />
      <button disabled={pending} className="btn btn-blue btn-pop">{pending ? "Saving..." : "Change password"}</button>
    </form>
  );
}

export function ResetForm() {
  const [a, actA, pendA] = useActionState(requestReset, undefined);
  const [b, actB, pendB] = useActionState(confirmReset, undefined);
  const email = b?.values?.email ?? a?.values?.email;
  const done = !!b?.ok;
  return (
    <div className="space-y-8">
      {!done && (
        <form action={actA} className="space-y-4">
          <L t="Your account e-mail"><input name="email" type="email" autoComplete="username" required defaultValue={email} className="field" /></L>
          {!a?.ok && <Msg s={a} />}
          <button disabled={pendA} className="btn btn-blue btn-pop">{pendA ? "Sending..." : a?.ok ? "Send another code" : "Send code"}</button>
        </form>
      )}
      {a?.ok && !done && (
        <form action={actB} className="space-y-4 border-t-2 border-line pt-8">
          <Msg s={{ ok: a.ok }} />
          {a.code && (
            <p className="rounded-xl border-2 border-dashed border-ink p-4 text-sm">
              <b>Demo mode:</b> this site does not send real e-mails, so the code appears here: <span className="font-display text-2xl font-extrabold tracking-widest">{a.code}</span>
            </p>
          )}
          <input type="hidden" name="email" value={a.values?.email ?? ""} />
          <L t="6-digit code"><input name="code" inputMode="numeric" pattern="\d{6}" maxLength={6} autoComplete="one-time-code" required className="field" /></L>
          <L t="New password (10 characters or more)"><input name="next" type="password" autoComplete="new-password" minLength={10} maxLength={200} required className="field" /></L>
          <Msg s={b?.error ? b : undefined} />
          <button disabled={pendB} className="btn btn-pink btn-pop">{pendB ? "Saving..." : "Reset password"}</button>
        </form>
      )}
      {done && (
        <div className="space-y-4">
          <Msg s={b} />
          <Link href="/login" className="btn btn-blue btn-pop">Go to sign in</Link>
        </div>
      )}
    </div>
  );
}
