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
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      allowed_emails: {
        Row: {
          added_by: string | null
          created_at: string
          email: string
          full_name: string | null
          id: string
          note: string | null
          phone: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          added_by?: string | null
          created_at?: string
          email: string
          full_name?: string | null
          id?: string
          note?: string | null
          phone?: string | null
          updated_at?: string
        }
        Update: {
          added_by?: string | null
          created_at?: string
          email?: string
          full_name?: string | null
          id?: string
          note?: string | null
          phone?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      attempts: {
        Row: {
          answer: string | null
          block: string | null
          correct: boolean
          created_at: string
          exercise_type: string
          expected: string | null
          feedback: string | null
          id: string
          item_id: string | null
          prompt: string
          score: number
          unit_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          answer?: string | null
          block?: string | null
          correct?: boolean
          created_at?: string
          exercise_type: string
          expected?: string | null
          feedback?: string | null
          id?: string
          item_id?: string | null
          prompt: string
          score?: number
          unit_id?: string | null
          user_id: string
        }
        Update: {
          answer?: string | null
          block?: string | null
          correct?: boolean
          created_at?: string
          exercise_type?: string
          expected?: string | null
          feedback?: string | null
          id?: string
          item_id?: string | null
          prompt?: string
          score?: number
          unit_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "attempts_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "learned_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attempts_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "units"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_messages: {
        Row: {
          block: string
          correction: Json | null
          created_at: string
          id: string
          message: NonNullable<Json>
          message_id: string
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          block?: string
          correction?: Json | null
          created_at?: string
          id?: string
          message: NonNullable<Json>
          message_id: string
          role: string
          user_id: string
        }
        Update: {
          block?: string
          correction?: Json | null
          created_at?: string
          id?: string
          message?: NonNullable<Json>
          message_id?: string
          role?: string
          user_id?: string
        }
        Relationships: []
      }
      daily_attempts: {
        Row: {
          answers: NonNullable<Json>
          created_at: string
          form_id: string | null
          id: string
          kind: string
          level: string
          passed: boolean | null
          result_level: string | null
          scores: Json | null
          status: string
          submitted_at: string | null
          user_id: string
          version: string
        }
        ComputedFields: never
        Insert: {
          answers?: NonNullable<Json>
          created_at?: string
          form_id?: string | null
          id?: string
          kind: string
          level: string
          passed?: boolean | null
          result_level?: string | null
          scores?: Json | null
          status?: string
          submitted_at?: string | null
          user_id: string
          version?: string
        }
        Update: {
          answers?: NonNullable<Json>
          created_at?: string
          form_id?: string | null
          id?: string
          kind?: string
          level?: string
          passed?: boolean | null
          result_level?: string | null
          scores?: Json | null
          status?: string
          submitted_at?: string | null
          user_id?: string
          version?: string
        }
        Relationships: []
      }
      learned_items: {
        Row: {
          attempts: number
          block: string
          correct: number
          created_at: string
          example: string | null
          id: string
          last_seen: string | null
          mastery: number
          meaning: string
          term: string
          unit_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          block: string
          correct?: number
          created_at?: string
          example?: string | null
          id?: string
          last_seen?: string | null
          mastery?: number
          meaning: string
          term: string
          unit_id?: string | null
          user_id: string
        }
        Update: {
          attempts?: number
          block?: string
          correct?: number
          created_at?: string
          example?: string | null
          id?: string
          last_seen?: string | null
          mastery?: number
          meaning?: string
          term?: string
          unit_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "learned_items_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "units"
            referencedColumns: ["id"]
          },
        ]
      }
      level_exams: {
        Row: {
          created_at: string
          id: string
          level: string
          passed: boolean
          score: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          level: string
          passed: boolean
          score: number
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          level?: string
          passed?: boolean
          score?: number
          user_id?: string
        }
        Relationships: []
      }
      notes: {
        Row: {
          block: string
          created_at: string
          id: string
          item_id: string | null
          source: string
          source_label: string | null
          text: string
          unit_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          block?: string
          created_at?: string
          id?: string
          item_id?: string | null
          source?: string
          source_label?: string | null
          text: string
          unit_id?: string | null
          user_id: string
        }
        Update: {
          block?: string
          created_at?: string
          id?: string
          item_id?: string | null
          source?: string
          source_label?: string | null
          text?: string
          unit_id?: string | null
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          created_at: string
          daily_context: string
          diagnostic_score: number | null
          display_name: string | null
          goal: string | null
          id: string
          job_description: string | null
          level: string | null
          level_daily: string | null
          level_work: string | null
          onboarded: boolean
          updated_at: string
          work_area: string | null
          work_topics: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          daily_context?: string
          diagnostic_score?: number | null
          display_name?: string | null
          goal?: string | null
          id: string
          job_description?: string | null
          level?: string | null
          level_daily?: string | null
          level_work?: string | null
          onboarded?: boolean
          updated_at?: string
          work_area?: string | null
          work_topics?: NonNullable<Json>
        }
        Update: {
          created_at?: string
          daily_context?: string
          diagnostic_score?: number | null
          display_name?: string | null
          goal?: string | null
          id?: string
          job_description?: string | null
          level?: string | null
          level_daily?: string | null
          level_work?: string | null
          onboarded?: boolean
          updated_at?: string
          work_area?: string | null
          work_topics?: NonNullable<Json>
        }
        Relationships: []
      }
      units: {
        Row: {
          block: string
          content: NonNullable<Json>
          created_at: string
          id: string
          level: string
          progress: number
          score: number | null
          status: string
          title: string
          topic: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          block: string
          content: NonNullable<Json>
          created_at?: string
          id?: string
          level: string
          progress?: number
          score?: number | null
          status?: string
          title: string
          topic: string
          updated_at?: string
          user_id: string
        }
        Update: {
          block?: string
          content?: NonNullable<Json>
          created_at?: string
          id?: string
          level?: string
          progress?: number
          score?: number | null
          status?: string
          title?: string
          topic?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
    }
    Enums: {
      app_role: "admin" | "student"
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
      app_role: ["admin", "student"],
    },
  },
} as const
