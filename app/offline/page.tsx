import Link from "next/link";
import { CloudOff, RefreshCw, WifiOff } from "lucide-react";

export const metadata = {
  title: "Offline | Asogli Hall",
};

export default function OfflinePage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f7f8fc] px-5 py-10">
      <div className="w-full max-w-md text-center">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl bg-[#173f35] shadow-[0_18px_50px_rgba(23,63,53,0.2)]">
          <CloudOff className="h-8 w-8 text-[#c8a951]" />
        </div>

        <h1 className="mt-7 text-2xl font-bold tracking-tight text-slate-950">
          You are offline
        </h1>

        <p className="mt-3 text-sm leading-6 text-slate-500">
          Asogli Hall needs a connection to load your allocation, roommate
          preferences and support reports. Reconnect and try again.
        </p>

        <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:justify-center">
          <Link
            href="/"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#173f35] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#12352d]"
          >
            <RefreshCw className="h-4 w-4" />
            Try again
          </Link>

          <Link
            href="/login"
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-bold text-slate-700 transition hover:bg-slate-50"
          >
            <WifiOff className="h-4 w-4" />
            Go to sign in
          </Link>
        </div>

        <p className="mt-8 text-xs text-slate-400">
          Once you are back online, previously visited pages will load again
          normally.
        </p>
      </div>
    </main>
  );
}