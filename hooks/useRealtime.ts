"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { createClient } from "@/lib/supabase/client";
import type { RealtimeChannel, RealtimePostgresChangesPayload } from "@supabase/supabase-js";

type RealtimeCallback<T> = (payload: RealtimePostgresChangesPayload<T>) => void;

interface UseRealtimeOptions<T> {
  table: string;
  filter?: string;
  event?: "INSERT" | "UPDATE" | "DELETE" | "*";
  callback: RealtimeCallback<T>;
  enabled?: boolean;
}

export function useRealtime<T extends Record<string, unknown>>({
  table,
  filter,
  event = "*",
  callback,
  enabled = true,
}: UseRealtimeOptions<T>) {
  const channelRef = useRef<RealtimeChannel | null>(null);
  const supabase = createClient();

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
        (payload) => callback(payload as RealtimePostgresChangesPayload<T>),
      )
      .subscribe((status) => {
        if (status === "SUBSCRIBED") {
          console.log(`[Realtime] Subscribed to ${table}`);
        } else if (status === "CHANNEL_ERROR") {
          console.error(`[Realtime] Error subscribing to ${table}`);
        }
      });

    channelRef.current = channel;

    return () => {
      if (channelRef.current) {
        supabase.removeChannel(channelRef.current);
        channelRef.current = null;
      }
    };
  }, [table, filter, event, callback, enabled, supabase]);

  const unsubscribe = useCallback(() => {
    if (channelRef.current) {
      supabase.removeChannel(channelRef.current);
      channelRef.current = null;
    }
  }, [supabase]);

  return { unsubscribe };
}

export function useRealtimeBeds(
  callback: (payload: RealtimePostgresChangesPayload<{ id: string; status: string; room_id: string }>) => void,
  enabled = true,
) {
  return useRealtime<{ id: string; status: string; room_id: string }>({
    table: "beds",
    event: "*",
    callback,
    enabled,
  });
}

export function useRealtimeAllocations(
  callback: (payload: RealtimePostgresChangesPayload<{ id: string; student_id: string; bed_id: string; status: string }>) => void,
  enabled = true,
) {
  return useRealtime<{ id: string; student_id: string; bed_id: string; status: string }>({
    table: "allocations",
    event: "*",
    callback,
    enabled,
  });
}

export function useRealtimeProblemReports(
  callback: (payload: RealtimePostgresChangesPayload<Record<string, unknown>>) => void,
  enabled = true,
) {
  return useRealtime<Record<string, unknown>>({
    table: "problem_reports",
    event: "*",
    callback,
    enabled,
  });
}

export function useRealtimeProblemReportMessages(
  reportId: string,
  callback: (payload: RealtimePostgresChangesPayload<Record<string, unknown>>) => void,
  enabled = true,
) {
  return useRealtime<Record<string, unknown>>({
    table: "problem_report_messages",
    filter: `report_id=eq.${reportId}`,
    event: "INSERT",
    callback,
    enabled,
  });
}

export function useRealtimeRooms(
  callback: (payload: RealtimePostgresChangesPayload<Record<string, unknown>>) => void,
  enabled = true,
) {
  return useRealtime<Record<string, unknown>>({
    table: "rooms",
    event: "*",
    callback,
    enabled,
  });
}

export function useRealtimeStudents(
  callback: (payload: RealtimePostgresChangesPayload<Record<string, unknown>>) => void,
  enabled = true,
) {
  return useRealtime<Record<string, unknown>>({
    table: "students",
    event: "*",
    callback,
    enabled,
  });
}