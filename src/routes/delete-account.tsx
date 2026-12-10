import { createFileRoute, Link } from "@tanstack/react-router";
import { PublicShell } from "@/components/public-site";

export const Route = createFileRoute("/delete-account")({
  head: () => ({ meta: [{ title: "Delete your account — IlmStation" }, { name: "description", content: "How to delete your IlmStation account and data." }] }),
  component: () => <PublicShell><DeleteAccountPage /></PublicShell>,
});

function DeleteAccountPage() {
  return <main className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
    <p className="text-xs font-bold uppercase text-muted-foreground">IlmStation Limited · ilmStation app</p>
    <h1 className="mt-2 font-serif text-5xl leading-none sm:text-6xl">Delete your account</h1>
    <div className="mt-6 border-t-2 border-foreground pt-2 leading-7">
      <h2 className="mt-8 font-serif text-3xl">Delete it yourself, in the app</h2>
      <ol className="mt-4 list-decimal space-y-2 pl-6">
        <li>Open ilmStation (the app, or <a className="underline" href="https://www.ilmstation.com/app">www.ilmstation.com/app</a>) and sign in.</li>
        <li>Go to <b>You</b> → <b>Settings</b>.</li>
        <li>Tap <b>Delete my account</b>, type <b>DELETE</b> and confirm.</li>
      </ol>
      <p className="mt-4">Your account is removed straight away.</p>

      <h2 className="mt-8 font-serif text-3xl">Or ask us by email</h2>
      <p className="mt-4">Email <a className="underline" href="mailto:support@ilmstation.com?subject=Delete%20my%20account">support@ilmstation.com</a> from the email address on your account, with the subject “Delete my account”. We delete it within 7 days and reply to confirm.</p>

      <h2 className="mt-8 font-serif text-3xl">What is deleted</h2>
      <ul className="mt-4 list-disc space-y-2 pl-6">
        <li>Your profile: name, username, email and photo.</li>
        <li>Your learning progress, quiz results, streaks, coins and badges.</li>
        <li>Your messages, feedback and halaqah posts.</li>
        <li>Children's profiles you manage, if you delete the parent account.</li>
      </ul>

      <h2 className="mt-8 font-serif text-3xl">What we keep</h2>
      <p className="mt-4">Payment records (amount, date and reference) are kept for up to 6 years because the law requires it. They are not used for anything else. Backups are cleared within 30 days.</p>
    </div>
    <p className="mt-10 flex flex-wrap gap-4 border-t-2 border-foreground pt-4 text-sm font-semibold">
      <Link to="/privacy" className="underline">Privacy Policy</Link><Link to="/terms" className="underline">Terms of Use</Link>
    </p>
  </main>;
}
