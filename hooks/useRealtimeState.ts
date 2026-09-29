"use client";

import { useState, useEffect, useCallback } from "react";
import { createClient } from "@/lib/supabase/client";
import {
  useRealtimeBeds,
  useRealtimeAllocations,
  useRealtimeProblemReports,
} from "./useRealtime";

type Bed = {
  id: string;
  room_id: string;
  bed_number: number;
  bed_code: string;
  status: "available" | "occupied" | "maintenance" | "inactive";
};

type Allocation = {
  id: string;
  student_id: string;
  bed_id: string;
  status: "active" | "cancelled" | "transferred";
};

export function useRealtimeBedAvailability() {
  const [beds, setBeds] = useState<Bed[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const supabase = createClient();

  const loadBeds = useCallback(async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from("beds")
        .select("id, room_id, bed_number, bed_code, status")
        .order("bed_code");

      if (error) throw error;
      setBeds((data ?? []) as Bed[]);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load beds");
    } finally {
      setLoading(false);
    }
  }, [supabase]);

  useEffect(() => {
    loadBeds();
  }, [loadBeds]);

  useRealtimeBeds((payload) => {
    const newBed = payload.new as Bed | null;
    const oldBed = payload.old as Bed | null;

    if (payload.eventType === "INSERT" && newBed) {
      setBeds((prev) => [...prev, newBed].sort((a, b) => a.bed_code.localeCompare(b.bed_code)));
    } else if (payload.eventType === "UPDATE" && newBed) {
      setBeds((prev) =>
        prev.map((bed) => (bed.id === newBed.id ? newBed : bed))
      );
    } else if (payload.eventType === "DELETE" && oldBed) {
      setBeds((prev) => prev.filter((bed) => bed.id !== oldBed.id));
    }
  });

  const getAvailableBeds = useCallback(
    (roomId?: string) => {
      return beds.filter(
        (bed) =>
          bed.status === "available" &&
          (!roomId || bed.room_id === roomId),
      );
    },
    [beds],
  );

  const getBedById = useCallback(
    (id: string) => beds.find((bed) => bed.id === id),
    [beds],
  );

  return { beds, loading, error, refetch: loadBeds, getAvailableBeds, getBedById };
}

export function useRealtimeStudentAllocation(studentId?: string) {
  const [allocation, setAllocation] = useState<Allocation | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const supabase = createClient();

  const loadAllocation = useCallback(async () => {
    if (!studentId) {
      setAllocation(null);
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      const { data, error } = await supabase
        .from("allocations")
        .select("id, student_id, bed_id, status")
        .eq("student_id", studentId)
        .eq("status", "active")
        .maybeSingle();

      if (error) throw error;
      setAllocation((data ?? null) as Allocation | null);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load allocation");
    } finally {
      setLoading(false);
    }
  }, [supabase, studentId]);

  useEffect(() => {
    loadAllocation();
  }, [loadAllocation]);

  useRealtimeAllocations((payload) => {
    const newAlloc = payload.new as Allocation | null;
    const oldAlloc = payload.old as Allocation | null;

    if (!studentId) return;

    if (payload.eventType === "INSERT" && newAlloc?.student_id === studentId) {
      setAllocation(newAlloc);
    } else if (payload.eventType === "UPDATE" && newAlloc?.student_id === studentId) {
      setAllocation(newAlloc);
    } else if (payload.eventType === "DELETE" && oldAlloc?.student_id === studentId) {
      setAllocation(null);
    } else if (
      payload.eventType === "UPDATE" &&
      oldAlloc?.student_id === studentId &&
      newAlloc?.student_id !== studentId
    ) {
      setAllocation(null);
    }
  });

  return { allocation, loading, error, refetch: loadAllocation };
}

export function useRealtimeReportStatus(reportId: string) {
  const [status, setStatus] = useState<string>("submitted");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const supabase = createClient();

  const loadStatus = useCallback(async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from("problem_reports")
        .select("status")
        .eq("id", reportId)
        .maybeSingle();

      if (error) throw error;
      setStatus(data?.status ?? "submitted");
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load report status");
    } finally {
      setLoading(false);
    }
  }, [supabase, reportId]);

  useEffect(() => {
    loadStatus();
  }, [loadStatus]);

  useRealtimeProblemReports((payload) => {
    if (payload.new && (payload.new as Record<string, unknown>).id === reportId) {
      setStatus((payload.new as Record<string, unknown>).status as string);
    }
  });

  return { status, loading, error, refetch: loadStatus };
}