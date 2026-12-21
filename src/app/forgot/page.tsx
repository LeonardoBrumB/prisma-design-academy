import { SiteHeader } from "@/components/Shell";
import { ResetForm } from "@/components/PasswordForms";

export const metadata = { title: "Reset password | Prisma" };

export default function Forgot() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto grid max-w-5xl gap-10 px-5 py-14 md:px-8 md:py-24 lg:grid-cols-[1fr_1.1fr]">
        <div>
          <h1 className="font-display text-5xl font-extrabold leading-none tracking-tight md:text-6xl">Reset password</h1>
          <p className="mt-5 max-w-sm text-lg text-soft">Enter your account e-mail. We send a 6-digit code that is valid for 15 minutes and works only once.</p>
          <aside className="mt-8 rounded-2xl border-2 border-dashed border-ink/50 p-5 text-sm text-soft">
            The three demo accounts on the sign-in page have a fixed password and cannot be reset. To try it, ask an admin to create a user with an e-mail ending in @prisma.demo.
          </aside>
        </div>
        <div className="rounded-3xl border-2 border-ink bg-surface p-6 shadow-[8px_8px_0_var(--pink)] md:p-8"><ResetForm /></div>
      </main>
    </>
  );
}
