"use client";

import { useState, useEffect, useCallback } from "react";
import { createClient } from "@/lib/supabase/client";
import { useRealtimeBeds, useRealtimeAllocations, useRealtimeStudents } from "@/hooks/useRealtime";

type Bed = {
  id: string;
  status: "available" | "occupied" | "maintenance" | "inactive";
  room_id: string;
};

type Room = {
  id: string;
  block_id: string;
};

type Block = {
  id: string;
  code: string;
  name: string;
};

type Student = {
  id: string;
  gender: "male" | "female" | null;
  eligible: boolean;
  access_code_used: boolean;
  is_active: boolean;
};

type Allocation = {
  id: string;
  student_id: string;
  bed_id: string;
  status: "active" | "cancelled" | "transferred";
};

interface DashboardMetrics {
  totalStudents: number;
  activatedStudents: number;
  unactivatedStudents: number;
  genderRecorded: number;
  missingGender: number;
  maleStudents: number;
  femaleStudents: number;
  totalBeds: number;
  occupiedBeds: number;
  availableBeds: number;
  unavailableBeds: number;
  activeAllocationCount: number;
  allocatedEligibleStudents: number;
  unallocatedEligibleStudents: number;
  allocationRate: number;
  occupancy: number;
  activationRate: number;
  genderCompletionRate: number;
  occupiedWithoutAllocation: number;
  allocationsOnNonOccupiedBeds: number;
  studentsWithMultipleActiveAllocations: number;
  integrityIssues: number;
  blockStats: Array<{
    id: string;
    code: string;
    name: string;
    rooms: number;
    beds: number;
    occupied: number;
    available: number;
    unavailable: number;
    occupancy: number;
  }>;
  loading: boolean;
}

export function useRealtimeDashboard(): DashboardMetrics {
  const [metrics, setMetrics] = useState<DashboardMetrics>({
    totalStudents: 0,
    activatedStudents: 0,
    unactivatedStudents: 0,
    genderRecorded: 0,
    missingGender: 0,
    maleStudents: 0,
    femaleStudents: 0,
    totalBeds: 0,
    occupiedBeds: 0,
    availableBeds: 0,
    unavailableBeds: 0,
    activeAllocationCount: 0,
    allocatedEligibleStudents: 0,
    unallocatedEligibleStudents: 0,
    allocationRate: 0,
    occupancy: 0,
    activationRate: 0,
    genderCompletionRate: 0,
    occupiedWithoutAllocation: 0,
    allocationsOnNonOccupiedBeds: 0,
    studentsWithMultipleActiveAllocations: 0,
    integrityIssues: 0,
    blockStats: [],
    loading: true,
  });

  const supabase = createClient();

  const computeMetrics = useCallback(
    async (
      students: Student[],
      beds: Bed[],
      rooms: Room[],
      blocks: Block[],
      allocations: Allocation[],
    ) => {
      const activeEligibleStudents = students.filter(
        (student) => student.is_active && student.eligible,
      );

      const totalStudents = activeEligibleStudents.length;
      const activatedStudents = activeEligibleStudents.filter(
        (student) => student.access_code_used,
      ).length;
      const unactivatedStudents = totalStudents - activatedStudents;

      const genderRecorded = activeEligibleStudents.filter(
        (student) => student.gender !== null,
      ).length;
      const missingGender = totalStudents - genderRecorded;

      const maleStudents = activeEligibleStudents.filter(
        (student) => student.gender === "male",
      ).length;
      const femaleStudents = activeEligibleStudents.filter(
        (student) => student.gender === "female",
      ).length;

      const totalBeds = beds.length;
      const occupiedBeds = beds.filter((bed) => bed.status === "occupied").length;
      const availableBeds = beds.filter((bed) => bed.status === "available").length;
      const unavailableBeds = totalBeds - occupiedBeds - availableBeds;

      const activeAllocations = allocations.filter(
        (allocation) => allocation.status === "active",
      );
      const activeAllocationCount = activeAllocations.length;

      const allocatedStudentIds = new Set(
        activeAllocations.map((allocation) => allocation.student_id),
      );

      const allocatedEligibleStudents = activeEligibleStudents.filter(
        (student) => allocatedStudentIds.has(student.id),
      ).length;

      const unallocatedEligibleStudents = totalStudents - allocatedEligibleStudents;

      const allocationRate =
        totalStudents > 0
          ? Math.round((allocatedEligibleStudents / totalStudents) * 100)
          : 0;

      const occupancy =
        totalBeds > 0 ? Math.round((occupiedBeds / totalBeds) * 100) : 0;

      const activationRate =
        totalStudents > 0
          ? Math.round((activatedStudents / totalStudents) * 100)
          : 0;

      const genderCompletionRate =
        totalStudents > 0
          ? Math.round((genderRecorded / totalStudents) * 100)
          : 0;

      const occupiedWithoutAllocation = beds.filter(
        (bed) =>
          bed.status === "occupied" &&
          !activeAllocations.some((allocation) => allocation.bed_id === bed.id),
      ).length;

      const allocationsOnNonOccupiedBeds = activeAllocations.filter(
        (allocation) => {
          const bed = beds.find((item) => item.id === allocation.bed_id);
          return !bed || bed.status !== "occupied";
        },
      ).length;

      const studentsWithMultipleActiveAllocations = activeEligibleStudents.filter(
        (student) => {
          const count = activeAllocations.filter(
            (allocation) => allocation.student_id === student.id,
          ).length;
          return count > 1;
        },
      ).length;

      const integrityIssues =
        occupiedWithoutAllocation +
        allocationsOnNonOccupiedBeds +
        studentsWithMultipleActiveAllocations;

      const blockStats = blocks.map((block) => {
        const blockRooms = rooms.filter((room) => room.block_id === block.id);
        const roomIds = new Set(blockRooms.map((room) => room.id));
        const blockBeds = beds.filter((bed) => roomIds.has(bed.room_id));

        const occupied = blockBeds.filter((bed) => bed.status === "occupied").length;
        const available = blockBeds.filter((bed) => bed.status === "available").length;
        const unavailable = blockBeds.length - occupied - available;

        return {
          ...block,
          rooms: blockRooms.length,
          beds: blockBeds.length,
          occupied,
          available,
          unavailable,
          occupancy:
            blockBeds.length > 0
              ? Math.round((occupied / blockBeds.length) * 100)
              : 0,
        };
      });

      return {
        totalStudents,
        activatedStudents,
        unactivatedStudents,
        genderRecorded,
        missingGender,
        maleStudents,
        femaleStudents,
        totalBeds,
        occupiedBeds,
        availableBeds,
        unavailableBeds,
        activeAllocationCount,
        allocatedEligibleStudents,
        unallocatedEligibleStudents,
        allocationRate,
        occupancy,
        activationRate,
        genderCompletionRate,
        occupiedWithoutAllocation,
        allocationsOnNonOccupiedBeds,
        studentsWithMultipleActiveAllocations,
        integrityIssues,
        blockStats,
        loading: false,
      };
    },
    [],
  );

  const loadInitialData = useCallback(async () => {
    try {
      const [studentsResult, bedsResult, roomsResult, blocksResult, allocationsResult] =
        await Promise.all([
          supabase
            .from("students")
            .select("id,gender,eligible,access_code_used,is_active"),
          supabase.from("beds").select("id,status,room_id"),
          supabase.from("rooms").select("id,room_code,block_id"),
          supabase.from("blocks").select("id,code,name").order("code"),
          supabase.from("allocations").select("id,student_id,bed_id,status"),
        ]);

      if (studentsResult.error) throw studentsResult.error;
      if (bedsResult.error) throw bedsResult.error;
      if (roomsResult.error) throw roomsResult.error;
      if (blocksResult.error) throw blocksResult.error;
      if (allocationsResult.error) throw allocationsResult.error;

      const computed = await computeMetrics(
        (studentsResult.data ?? []) as Student[],
        (bedsResult.data ?? []) as Bed[],
        (roomsResult.data ?? []) as Room[],
        (blocksResult.data ?? []) as Block[],
        (allocationsResult.data ?? []) as Allocation[],
      );

      setMetrics(computed);
    } catch (err) {
      console.error("Failed to load dashboard metrics:", err);
      setMetrics((prev) => ({ ...prev, loading: false }));
    }
  }, [supabase, computeMetrics]);

  useEffect(() => {
    loadInitialData();
  }, [loadInitialData]);

  useRealtimeStudents(() => {
    loadInitialData();
  });

  useRealtimeBeds(() => {
    loadInitialData();
  });

  useRealtimeAllocations(() => {
    loadInitialData();
  });

  return metrics;
}