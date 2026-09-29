export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      access_login_throttles: {
        Row: {
          attempts: number
          request_key: string
          updated_at: string
          window_started_at: string
        }
        Insert: {
          attempts?: number
          request_key: string
          updated_at?: string
          window_started_at?: string
        }
        Update: {
          attempts?: number
          request_key?: string
          updated_at?: string
          window_started_at?: string
        }
        Relationships: []
      }
      allocations: {
        Row: {
          allocated_at: string
          allocation_number: string
          bed_id: string
          id: string
          status: Database["public"]["Enums"]["allocation_status"]
          student_id: string
          updated_at: string
        }
        Insert: {
          allocated_at?: string
          allocation_number: string
          bed_id: string
          id?: string
          status?: Database["public"]["Enums"]["allocation_status"]
          student_id: string
          updated_at?: string
        }
        Update: {
          allocated_at?: string
          allocation_number?: string
          bed_id?: string
          id?: string
          status?: Database["public"]["Enums"]["allocation_status"]
          student_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "allocations_bed_id_fkey"
            columns: ["bed_id"]
            isOneToOne: false
            referencedRelation: "beds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "allocations_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_logs: {
        Row: {
          action: string
          actor_user_id: string | null
          created_at: string
          details: Json
          entity: string
          entity_id: string | null
          id: number
        }
        Insert: {
          action: string
          actor_user_id?: string | null
          created_at?: string
          details?: Json
          entity: string
          entity_id?: string | null
          id?: never
        }
        Update: {
          action?: string
          actor_user_id?: string | null
          created_at?: string
          details?: Json
          entity?: string
          entity_id?: string | null
          id?: never
        }
        Relationships: []
      }
      beds: {
        Row: {
          bed_number: number
          created_at: string
          id: string
          room_id: string
          status: Database["public"]["Enums"]["bed_status"]
        }
        Insert: {
          bed_number: number
          created_at?: string
          id?: string
          room_id: string
          status?: Database["public"]["Enums"]["bed_status"]
        }
        Update: {
          bed_number?: number
          created_at?: string
          id?: string
          room_id?: string
          status?: Database["public"]["Enums"]["bed_status"]
        }
        Relationships: [
          {
            foreignKeyName: "beds_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      holds: {
        Row: {
          bed_id: string
          created_at: string
          expires_at: string
          id: string
          status: Database["public"]["Enums"]["hold_status"]
          student_id: string
        }
        Insert: {
          bed_id: string
          created_at?: string
          expires_at: string
          id?: string
          status?: Database["public"]["Enums"]["hold_status"]
          student_id: string
        }
        Update: {
          bed_id?: string
          created_at?: string
          expires_at?: string
          id?: string
          status?: Database["public"]["Enums"]["hold_status"]
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "holds_bed_id_fkey"
            columns: ["bed_id"]
            isOneToOne: false
            referencedRelation: "beds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "holds_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          id: string
          role: string
        }
        Insert: {
          created_at?: string
          id: string
          role?: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: string
        }
        Relationships: []
      }
      rooms: {
        Row: {
          active: boolean
          block: string
          bookable: boolean
          capacity: number
          created_at: string
          floor: string | null
          gender: string | null
          gender_rule: string
          id: string
          room_code: string
          room_number: string
          room_type: string | null
          temporarily_locked: boolean
        }
        Insert: {
          active?: boolean
          block: string
          bookable?: boolean
          capacity: number
          created_at?: string
          floor?: string | null
          gender?: string | null
          gender_rule?: string
          id?: string
          room_code: string
          room_number: string
          room_type?: string | null
          temporarily_locked?: boolean
        }
        Update: {
          active?: boolean
          block?: string
          bookable?: boolean
          capacity?: number
          created_at?: string
          floor?: string | null
          gender?: string | null
          gender_rule?: string
          id?: string
          room_code?: string
          room_number?: string
          room_type?: string | null
          temporarily_locked?: boolean
        }
        Relationships: []
      }
      settings: {
        Row: {
          key: string
          updated_at: string
          value: string
        }
        Insert: {
          key: string
          updated_at?: string
          value: string
        }
        Update: {
          key?: string
          updated_at?: string
          value?: string
        }
        Relationships: []
      }
      students: {
        Row: {
          access_code_hash: string | null
          access_code_used: boolean
          activated_at: string | null
          auth_user_id: string | null
          created_at: string
          eligible: boolean
          email: string | null
          gender: string | null
          gender_locked: boolean
          gender_set_at: string | null
          id: string
          level: string | null
          phone_number: string | null
          priority_group: number
          programme: string | null
          student_id: string
          student_name: string
          updated_at: string
        }
        Insert: {
          access_code_hash?: string | null
          access_code_used?: boolean
          activated_at?: string | null
          auth_user_id?: string | null
          created_at?: string
          eligible?: boolean
          email?: string | null
          gender?: string | null
          gender_locked?: boolean
          gender_set_at?: string | null
          id?: string
          level?: string | null
          phone_number?: string | null
          priority_group?: number
          programme?: string | null
          student_id: string
          student_name: string
          updated_at?: string
        }
        Update: {
          access_code_hash?: string | null
          access_code_used?: boolean
          activated_at?: string | null
          auth_user_id?: string | null
          created_at?: string
          eligible?: boolean
          email?: string | null
          gender?: string | null
          gender_locked?: boolean
          gender_set_at?: string | null
          id?: string
          level?: string | null
          phone_number?: string | null
          priority_group?: number
          programme?: string | null
          student_id?: string
          student_name?: string
          updated_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      admin_assign_student: {
        Args: { p_bed_id: string; p_student_id: string }
        Returns: Json
      }
      admin_audit_logs: {
        Args: { p_limit?: number }
        Returns: {
          action: string
          actor_user_id: string
          created_at: string
          details: Json
          entity: string
          entity_id: string
          id: number
        }[]
      }
      admin_available_beds: {
        Args: { p_gender: string }
        Returns: {
          bed_id: string
          bed_number: number
          block: string
          floor: string
          room_code: string
          room_id: string
          room_number: string
        }[]
      }
      admin_dashboard_summary: { Args: never; Returns: Json }
      admin_room_occupants: {
        Args: { p_room_id: string }
        Returns: {
          allocated_at: string
          allocation_number: string
          allocation_status: string
          bed_number: number
          email: string
          gender: string
          level: string
          programme: string
          student_id: string
          student_name: string
        }[]
      }
      admin_rooms: {
        Args: { p_block?: string }
        Returns: {
          active: boolean
          available_beds: number
          block: string
          bookable: boolean
          capacity: number
          floor: string
          occupancy_percent: number
          occupied_beds: number
          room_code: string
          room_gender: string
          room_id: string
          room_number: string
          temporarily_locked: boolean
        }[]
      }
      admin_student_allocations: {
        Args: { p_block?: string; p_gender?: string; p_search?: string }
        Returns: {
          allocated_at: string
          allocation_number: string
          bed_number: number
          block: string
          email: string
          floor: string
          gender: string
          id: string
          level: string
          programme: string
          room_code: string
          room_number: string
          student_id: string
          student_name: string
        }[]
      }
      admin_unallocated_students: {
        Args: { p_search?: string }
        Returns: {
          activated: boolean
          email: string
          gender: string
          level: string
          programme: string
          student_id: string
          student_name: string
        }[]
      }
      authenticate_student_access_code:
        | {
            Args: { p_access_code: string; p_student_id: string }
            Returns: {
              auth_user_id: string
              eligible: boolean
              gender: string
              id: string
              level: string
              programme: string
              student_id: string
              student_name: string
            }[]
          }
        | {
            Args: {
              p_access_code: string
              p_request_key: string
              p_student_id: string
            }
            Returns: Json
          }
      available_rooms_for_current_student: {
        Args: { p_block: string }
        Returns: {
          available_beds: number
          block: string
          capacity: number
          floor: string
          gender: string
          id: string
          occupied_beds: number
          room_code: string
          room_number: string
          room_type: string
        }[]
      }
      cancel_room_hold: { Args: { p_hold_id: string }; Returns: Json }
      cleanup_expired_holds: { Args: never; Returns: undefined }
      confirm_room_allocation: { Args: { p_hold_id: string }; Returns: Json }
      create_room_hold: { Args: { p_room_id: string }; Returns: Json }
      current_role: { Args: never; Returns: string }
      gender_established_room_count: {
        Args: { p_gender: string }
        Returns: number
      }
      generate_student_access_code: { Args: never; Returns: string }
      get_student_phone: { Args: never; Returns: string }
      is_admin: { Args: never; Returns: boolean }
      is_super_admin: { Args: never; Returns: boolean }
      non_locked_rooms_are_full: { Args: never; Returns: boolean }
      reassign_student: {
        Args: { p_allocation_id: string; p_new_bed_id: string }
        Returns: Json
      }
      room_effective_gender: { Args: { p_room_id: string }; Returns: string }
      room_is_available_to_student: {
        Args: {
          p_room: Database["public"]["Tables"]["rooms"]["Row"]
          p_student_gender: string
        }
        Returns: boolean
      }
      set_student_gender: { Args: { p_gender: string }; Returns: string }
      unassign_student: { Args: { p_allocation_id: string }; Returns: Json }
      update_student_phone: { Args: { p_phone: string }; Returns: string }
      verify_student_access: {
        Args: { p_access_code: string; p_student_id: string }
        Returns: Json
      }
    }
    Enums: {
      allocation_status: "ACTIVE" | "CANCELLED" | "REVOKED"
      bed_status: "AVAILABLE" | "OCCUPIED" | "MAINTENANCE"
      hold_status: "ACTIVE" | "EXPIRED" | "CONFIRMED" | "CANCELLED"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      allocation_status: ["ACTIVE", "CANCELLED", "REVOKED"],
      bed_status: ["AVAILABLE", "OCCUPIED", "MAINTENANCE"],
      hold_status: ["ACTIVE", "EXPIRED", "CONFIRMED", "CANCELLED"],
    },
  },
} as const
