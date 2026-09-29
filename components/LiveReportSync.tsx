"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  useRealtimeProblemReportMessages,
  useRealtimeProblemReports,
} from "@/hooks/useRealtime";

type Props = {
  reportId: string;
  showIndicator?: boolean;
};

export default function LiveReportSync({
  reportId,
  showIndicator = true,
}: Props) {
  const router = useRouter();
  const [pulse, setPulse] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  function flash() {
    setPulse(true);
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setPulse(false), 1600);
  }

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  useRealtimeProblemReportMessages(reportId, () => {
    flash();
    router.refresh();
  });

  useRealtimeProblemReports((payload) => {
    const id = (payload.new as Record<string, unknown> | null)?.id;
    if (id === reportId) {
      flash();
      router.refresh();
    }
  });

  if (!showIndicator) return null;

  return (
    <span
      className={[
        "inline-flex items-center gap-2 rounded-full px-2.5 py-1 text-[11px] font-semibold transition",
        pulse
          ? "bg-emerald-50 text-emerald-700"
          : "bg-slate-100 text-slate-500",
      ].join(" ")}
    >
      <span className="relative flex h-1.5 w-1.5">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-50" />
        <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-500" />
      </span>
      {pulse ? "Updated" : "Live"}
    </span>
  );
}