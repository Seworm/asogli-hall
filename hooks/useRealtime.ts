"use client";

import { useEffect, useCallback, useRef } from "react";
import { createClient } from "@/lib/supabase/client";
import type {
  RealtimeChannel,
  RealtimePostgresChangesPayload,
} from "@supabase/supabase-js";

type Row = Record<string, unknown>;

type ChangeCallback = (payload: RealtimePostgresChangesPayload<Row>) => void;

type UseRealtimeOptions = {
  table: string;
  filter?: string;
  event?: "INSERT" | "UPDATE" | "DELETE" | "*";
  callback: ChangeCallback;
  enabled?: boolean;
};

export function useRealtime({
  table,
  filter,
  event = "*",
  callback,
  enabled = true,
}: UseRealtimeOptions) {
  const channelRef = useRef<RealtimeChannel | null>(null);
  const supabase = createClient();

  const callbackRef = useRef(callback);

  useEffect(() => {
    callbackRef.current = callback;
  }, [callback]);

  useEffect(() => {
    if (!enabled) return;

    const channel = supabase
      .channel(`realtime:${table}:${filter ?? "all"}:${event}`)
      .on(
        "postgres_changes",
        {
          event,
          schema: "public",
          table,
          filter,
        },
        (payload) =>
          callbackRef.current(payload as RealtimePostgresChangesPayload<Row>),
      )
      .subscribe((status) => {
        if (status === "SUBSCRIBED") {
          console.log(`[Realtime] subscribed: ${table}`);
        } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
          console.error(`[Realtime] failed: ${table} (${status})`);
        }
      });

    channelRef.current = channel;

    return () => {
      supabase.removeChannel(channel);
      channelRef.current = null;
    };
  }, [table, filter, event, enabled, supabase]);

  const unsubscribe = useCallback(() => {
    if (channelRef.current) {
      supabase.removeChannel(channelRef.current);
      channelRef.current = null;
    }
  }, [supabase]);

  return { unsubscribe };
}

export function useRealtimeBeds(
  callback: ChangeCallback,
  enabled = true,
) {
  return useRealtime({ table: "beds", event: "*", callback, enabled });
}

export function useRealtimeAllocations(
  callback: ChangeCallback,
  enabled = true,
) {
  return useRealtime({ table: "allocations", event: "*", callback, enabled });
}

export function useRealtimeProblemReports(
  callback: ChangeCallback,
  enabled = true,
) {
  return useRealtime({
    table: "problem_reports",
    event: "*",
    callback,
    enabled,
  });
}

export function useRealtimeProblemReportMessages(
  reportId: string,
  callback: ChangeCallback,
  enabled = true,
) {
  return useRealtime({
    table: "problem_report_messages",
    filter: `report_id=eq.${reportId}`,
    event: "INSERT",
    callback,
    enabled: enabled && Boolean(reportId),
  });
}

export function useRealtimeRooms(
  callback: ChangeCallback,
  enabled = true,
) {
  return useRealtime({ table: "rooms", event: "*", callback, enabled });
}

export function useRealtimeStudents(
  callback: ChangeCallback,
  enabled = true,
) {
  return useRealtime({ table: "students", event: "*", callback, enabled });
}