import Link from "next/link";
import { ArrowLeft, LifeBuoy } from "lucide-react";
import NewProblemReportForm from "./NewProblemReportForm";

export default function NewProblemReportPage() {
  return (
    <main className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-4xl items-center gap-4 px-4 py-4 sm:px-6">
          <Link
            href="/student/support"
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            aria-label="Back"
          >
            <ArrowLeft className="h-5 w-5" />
          </Link>

          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">
              Asogli Hall
            </p>
            <h1 className="text-lg font-bold text-slate-900">
              Report a Problem
            </h1>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
        <div className="mb-8 rounded-3xl bg-slate-900 p-6 text-white">
          <div className="flex items-start gap-4">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/10">
              <LifeBuoy className="h-5 w-5" />
            </div>

            <div>
              <h2 className="text-xl font-bold">
                Tell us what is wrong
              </h2>
              <p className="mt-2 text-sm leading-6 text-slate-300">
                Give enough detail for the hall administration to understand
                and act on the problem. Your current accommodation information
                will be attached automatically.
              </p>
            </div>
          </div>
        </div>

        <NewProblemReportForm />
      </div>
    </main>
  );
}