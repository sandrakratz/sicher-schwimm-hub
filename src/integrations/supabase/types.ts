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
      analytics_daily: {
        Row: {
          day: string
          event: string
          events: number
          experiment_key: string
          experiment_version: number
          path: string
          schema_version: number
          source: string
          variant: string
          visitors: number
        }
        Insert: {
          day: string
          event: string
          events: number
          experiment_key?: string
          experiment_version?: number
          path?: string
          schema_version: number
          source: string
          variant?: string
          visitors: number
        }
        Update: {
          day?: string
          event?: string
          events?: number
          experiment_key?: string
          experiment_version?: number
          path?: string
          schema_version?: number
          source?: string
          variant?: string
          visitors?: number
        }
        Relationships: []
      }
      analytics_events: {
        Row: {
          app_build: string | null
          consent_version: number | null
          created_at: string
          device_class: string | null
          event: string
          experiment_key: string | null
          experiment_version: number | null
          id: number
          occurred_at: string
          path: string | null
          props: Json
          referrer_host: string | null
          schema_version: number
          session_id: string | null
          source: string
          variant: string | null
          visitor_id: string | null
        }
        Insert: {
          app_build?: string | null
          consent_version?: number | null
          created_at?: string
          device_class?: string | null
          event: string
          experiment_key?: string | null
          experiment_version?: number | null
          id?: never
          occurred_at?: string
          path?: string | null
          props?: Json
          referrer_host?: string | null
          schema_version: number
          session_id?: string | null
          source: string
          variant?: string | null
          visitor_id?: string | null
        }
        Update: {
          app_build?: string | null
          consent_version?: number | null
          created_at?: string
          device_class?: string | null
          event?: string
          experiment_key?: string | null
          experiment_version?: number | null
          id?: never
          occurred_at?: string
          path?: string | null
          props?: Json
          referrer_host?: string | null
          schema_version?: number
          session_id?: string | null
          source?: string
          variant?: string | null
          visitor_id?: string | null
        }
        Relationships: []
      }
      analytics_experiments: {
        Row: {
          created_at: string
          description: string | null
          ended_at: string | null
          goal_event: string
          goal_filter: Json
          id: number
          key: string
          started_at: string | null
          status: string
          variants: Json
          version: number
        }
        Insert: {
          created_at?: string
          description?: string | null
          ended_at?: string | null
          goal_event: string
          goal_filter?: Json
          id?: never
          key: string
          started_at?: string | null
          status?: string
          variants: Json
          version?: number
        }
        Update: {
          created_at?: string
          description?: string | null
          ended_at?: string | null
          goal_event?: string
          goal_filter?: Json
          id?: never
          key?: string
          started_at?: string | null
          status?: string
          variants?: Json
          version?: number
        }
        Relationships: []
      }
      assignment_rules: {
        Row: {
          area: string
          assignee: string
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          area: string
          assignee: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          area?: string
          assignee?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      audit_logs: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          entity: string
          entity_id: string | null
          id: string
          ip_address: string | null
          metadata: Json | null
        }
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          entity: string
          entity_id?: string | null
          id?: string
          ip_address?: string | null
          metadata?: Json | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          entity?: string
          entity_id?: string | null
          id?: string
          ip_address?: string | null
          metadata?: Json | null
        }
        Relationships: []
      }
      booking_blocklist: {
        Row: {
          active: boolean
          child_dob: string | null
          child_name_norm: string | null
          created_at: string
          created_by: string | null
          email_norm: string | null
          id: string
          reason: string | null
          request_id: string | null
          source: string
          updated_at: string
        }
        Insert: {
          active?: boolean
          child_dob?: string | null
          child_name_norm?: string | null
          created_at?: string
          created_by?: string | null
          email_norm?: string | null
          id?: string
          reason?: string | null
          request_id?: string | null
          source?: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          child_dob?: string | null
          child_name_norm?: string | null
          created_at?: string
          created_by?: string | null
          email_norm?: string | null
          id?: string
          reason?: string | null
          request_id?: string | null
          source?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "booking_blocklist_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "course_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      cancellation_requests: {
        Row: {
          booking_date: string
          child_name: string
          course_name: string
          created_at: string
          email: string
          id: string
          ip_address: unknown
          notes: string | null
          parent_first_name: string
          parent_last_name: string
          phone: string
          reference_number: string
          revocation_text: string
          status: Database["public"]["Enums"]["cancellation_status"]
          updated_at: string
          user_agent: string | null
        }
        Insert: {
          booking_date: string
          child_name: string
          course_name: string
          created_at?: string
          email: string
          id?: string
          ip_address?: unknown
          notes?: string | null
          parent_first_name: string
          parent_last_name: string
          phone: string
          reference_number: string
          revocation_text: string
          status?: Database["public"]["Enums"]["cancellation_status"]
          updated_at?: string
          user_agent?: string | null
        }
        Update: {
          booking_date?: string
          child_name?: string
          course_name?: string
          created_at?: string
          email?: string
          id?: string
          ip_address?: unknown
          notes?: string | null
          parent_first_name?: string
          parent_last_name?: string
          phone?: string
          reference_number?: string
          revocation_text?: string
          status?: Database["public"]["Enums"]["cancellation_status"]
          updated_at?: string
          user_agent?: string | null
        }
        Relationships: []
      }
      course_attendance: {
        Row: {
          created_at: string
          id: string
          note: string | null
          participant_id: string
          recorded_by: string | null
          session_id: string
          status: Database["public"]["Enums"]["attendance_status"]
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          note?: string | null
          participant_id: string
          recorded_by?: string | null
          session_id: string
          status: Database["public"]["Enums"]["attendance_status"]
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          note?: string | null
          participant_id?: string
          recorded_by?: string | null
          session_id?: string
          status?: Database["public"]["Enums"]["attendance_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "course_attendance_participant_id_fkey"
            columns: ["participant_id"]
            isOneToOne: false
            referencedRelation: "course_participants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_attendance_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "course_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      course_participants: {
        Row: {
          achievement: string | null
          badge: string | null
          course_id: string
          created_at: string
          date_of_birth: string | null
          document_issued_at: string | null
          document_no: string | null
          exam_criteria: Json
          exam_date: string | null
          exam_level: string | null
          exam_pass_no: string | null
          block_review_dismissed_at: string | null
          assigned_to: string | null
          cancel_reason: string | null
          cancelled_at: string | null
          belt_blocks: number | null
          exam_recorded_at: string | null
          exam_recorded_by: string | null
          goal_reached: boolean | null
          id: string
          internal_notes: string | null
          is_member: boolean | null
          member_check: string | null
          member_confirmed: boolean
          member_confirmed_at: string | null
          member_confirmed_by: string | null
          notes: string | null
          online_booking: boolean
          paid: boolean
          paid_at: string | null
          paid_by: string | null
          parent_user_id: string | null
          participant_email: string | null
          participant_name: string | null
          participant_phone: string | null
          payer_city: string | null
          payer_street: string | null
          payer_zip: string | null
          payment_due_date: string | null
          payment_method: string | null
          payment_note: string | null
          price_amount: number | null
          push_token: string | null
          request_id: string | null
          request_health_hidden: boolean
          status: Database["public"]["Enums"]["enrollment_status"]
          transfer_reason: string | null
          transferred_at: string | null
          transferred_from_participant_id: string | null
          transferred_to_course_id: string | null
          updated_at: string
          user_id: string | null
        }
        Insert: {
          achievement?: string | null
          badge?: string | null
          course_id: string
          created_at?: string
          date_of_birth?: string | null
          document_issued_at?: string | null
          document_no?: string | null
          exam_criteria?: Json
          exam_date?: string | null
          exam_level?: string | null
          exam_pass_no?: string | null
          block_review_dismissed_at?: string | null
          assigned_to?: string | null
          cancel_reason?: string | null
          cancelled_at?: string | null
          belt_blocks?: number | null
          exam_recorded_at?: string | null
          exam_recorded_by?: string | null
          goal_reached?: boolean | null
          id?: string
          internal_notes?: string | null
          is_member?: boolean | null
          member_check?: string | null
          member_confirmed?: boolean
          member_confirmed_at?: string | null
          member_confirmed_by?: string | null
          notes?: string | null
          online_booking?: boolean
          paid?: boolean
          paid_at?: string | null
          paid_by?: string | null
          parent_user_id?: string | null
          participant_email?: string | null
          participant_name?: string | null
          participant_phone?: string | null
          payer_city?: string | null
          payer_street?: string | null
          payer_zip?: string | null
          payment_due_date?: string | null
          payment_method?: string | null
          payment_note?: string | null
          price_amount?: number | null
          push_token?: string | null
          request_id?: string | null
          request_health_hidden?: boolean
          status?: Database["public"]["Enums"]["enrollment_status"]
          transfer_reason?: string | null
          transferred_at?: string | null
          transferred_from_participant_id?: string | null
          transferred_to_course_id?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          achievement?: string | null
          badge?: string | null
          course_id?: string
          created_at?: string
          date_of_birth?: string | null
          document_issued_at?: string | null
          document_no?: string | null
          exam_criteria?: Json
          exam_date?: string | null
          exam_level?: string | null
          exam_pass_no?: string | null
          block_review_dismissed_at?: string | null
          assigned_to?: string | null
          cancel_reason?: string | null
          cancelled_at?: string | null
          belt_blocks?: number | null
          exam_recorded_at?: string | null
          exam_recorded_by?: string | null
          goal_reached?: boolean | null
          id?: string
          internal_notes?: string | null
          is_member?: boolean | null
          member_check?: string | null
          member_confirmed?: boolean
          member_confirmed_at?: string | null
          member_confirmed_by?: string | null
          notes?: string | null
          online_booking?: boolean
          paid?: boolean
          paid_at?: string | null
          paid_by?: string | null
          parent_user_id?: string | null
          participant_email?: string | null
          participant_name?: string | null
          participant_phone?: string | null
          payer_city?: string | null
          payer_street?: string | null
          payer_zip?: string | null
          payment_due_date?: string | null
          payment_method?: string | null
          payment_note?: string | null
          price_amount?: number | null
          push_token?: string | null
          request_id?: string | null
          request_health_hidden?: boolean
          status?: Database["public"]["Enums"]["enrollment_status"]
          transfer_reason?: string | null
          transferred_at?: string | null
          transferred_from_participant_id?: string | null
          transferred_to_course_id?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "course_participants_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_participants_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "course_requests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_participants_transferred_from_participant_id_fkey"
            columns: ["transferred_from_participant_id"]
            isOneToOne: false
            referencedRelation: "course_participants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_participants_transferred_to_course_id_fkey"
            columns: ["transferred_to_course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      course_programs: {
        Row: {
          billed_hours: number | null
          age_range: string | null
          bookable: boolean
          course_info: string | null
          created_at: string
          description: string | null
          duration: string | null
          id: string
          is_public: boolean
          location: string | null
          max_age_years: number | null
          min_age_years: number | null
          min_swim_level: number | null
          weekday: number | null
          name: string
          payment_due_days: number
          price_member: number | null
          price_non_member: number | null
          requirements: string | null
          slug: string
          sort_order: number
          target_group: string | null
          updated_at: string
          waitlist_offer_days: number
          waitlist_open: boolean
        }
        Insert: {
          billed_hours?: number | null
          age_range?: string | null
          bookable?: boolean
          course_info?: string | null
          created_at?: string
          description?: string | null
          duration?: string | null
          id?: string
          is_public?: boolean
          location?: string | null
          max_age_years?: number | null
          min_age_years?: number | null
          min_swim_level?: number | null
          weekday?: number | null
          name: string
          payment_due_days?: number
          price_member?: number | null
          price_non_member?: number | null
          requirements?: string | null
          slug: string
          sort_order?: number
          target_group?: string | null
          updated_at?: string
          waitlist_offer_days?: number
          waitlist_open?: boolean
        }
        Update: {
          billed_hours?: number | null
          age_range?: string | null
          bookable?: boolean
          course_info?: string | null
          created_at?: string
          description?: string | null
          duration?: string | null
          id?: string
          is_public?: boolean
          location?: string | null
          max_age_years?: number | null
          min_age_years?: number | null
          min_swim_level?: number | null
          weekday?: number | null
          name?: string
          payment_due_days?: number
          price_member?: number | null
          price_non_member?: number | null
          requirements?: string | null
          slug?: string
          sort_order?: number
          target_group?: string | null
          updated_at?: string
          waitlist_offer_days?: number
          waitlist_open?: boolean
        }
        Relationships: []
      }
      course_requests: {
        Row: {
          admin_notes: string | null
          assigned_course_id: string | null
          child_dob: string | null
          child_name: string | null
          contact_permission: boolean
          created_at: string
          desired_course: string | null
          gdpr_consent: boolean
          health_info: string | null
          id: string
          membership_id: string | null
          message: string | null
          parent_email: string
          parent_name: string
          parent_phone: string | null
          profile_id: string | null
          referred_sharky: boolean
          referred_sharky_at: string | null
          status: Database["public"]["Enums"]["request_status"]
          swimming_level: string | null
          updated_at: string
          waitlist_archived_at: string | null
        }
        Insert: {
          admin_notes?: string | null
          assigned_course_id?: string | null
          child_dob?: string | null
          child_name?: string | null
          contact_permission?: boolean
          created_at?: string
          desired_course?: string | null
          gdpr_consent?: boolean
          health_info?: string | null
          id?: string
          membership_id?: string | null
          message?: string | null
          parent_email: string
          parent_name: string
          parent_phone?: string | null
          profile_id?: string | null
          referred_sharky?: boolean
          referred_sharky_at?: string | null
          status?: Database["public"]["Enums"]["request_status"]
          swimming_level?: string | null
          updated_at?: string
          waitlist_archived_at?: string | null
        }
        Update: {
          admin_notes?: string | null
          assigned_course_id?: string | null
          child_dob?: string | null
          child_name?: string | null
          contact_permission?: boolean
          created_at?: string
          desired_course?: string | null
          gdpr_consent?: boolean
          health_info?: string | null
          id?: string
          membership_id?: string | null
          message?: string | null
          parent_email?: string
          parent_name?: string
          parent_phone?: string | null
          profile_id?: string | null
          referred_sharky?: boolean
          referred_sharky_at?: string | null
          status?: Database["public"]["Enums"]["request_status"]
          swimming_level?: string | null
          updated_at?: string
          waitlist_archived_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "course_requests_assigned_course_id_fkey"
            columns: ["assigned_course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_requests_membership_id_fkey"
            columns: ["membership_id"]
            isOneToOne: false
            referencedRelation: "memberships"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_requests_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      course_session_assignments: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          session_id: string
          trainer_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          session_id: string
          trainer_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          session_id?: string
          trainer_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "course_session_assignments_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "course_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      course_session_availability: {
        Row: {
          available: boolean
          created_at: string
          id: string
          note: string | null
          session_id: string
          trainer_id: string
          updated_at: string
        }
        Insert: {
          available: boolean
          created_at?: string
          id?: string
          note?: string | null
          session_id: string
          trainer_id: string
          updated_at?: string
        }
        Update: {
          available?: boolean
          created_at?: string
          id?: string
          note?: string | null
          session_id?: string
          trainer_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "course_session_availability_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "course_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      course_sessions: {
        Row: {
          assigned_trainer_id: string | null
          course_id: string
          created_at: string
          end_time: string | null
          id: string
          note: string | null
          session_date: string
          session_index: number
          start_time: string | null
          updated_at: string
        }
        Insert: {
          assigned_trainer_id?: string | null
          course_id: string
          created_at?: string
          end_time?: string | null
          id?: string
          note?: string | null
          session_date: string
          session_index: number
          start_time?: string | null
          updated_at?: string
        }
        Update: {
          assigned_trainer_id?: string | null
          course_id?: string
          created_at?: string
          end_time?: string | null
          id?: string
          note?: string | null
          session_date?: string
          session_index?: number
          start_time?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "course_sessions_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      courses: {
        Row: {
          billed_hours: number | null
          age_range: string | null
          archived_at: string | null
          course_info: string | null
          created_at: string
          description: string | null
          duration: string | null
          ends_on: string | null
          id: string
          is_public: boolean
          lanes: number | null
          location: string | null
          max_participants: number | null
          min_participants: number | null
          name: string
          offer_days_override: number | null
          payment_due_days: number
          price_member: number | null
          price_non_member: number | null
          program_id: string | null
          schedule: string | null
          session_breaks: Json
          slug: string
          start_tentative: boolean
          starts_on: string | null
          status: Database["public"]["Enums"]["course_status"]
          target_group: string | null
          tentative_note: string | null
          time_notice: string | null
          trainer_id: string | null
          trainers_needed: number
          unit_count: number | null
          updated_at: string
        }
        Insert: {
          billed_hours?: number | null
          age_range?: string | null
          archived_at?: string | null
          course_info?: string | null
          created_at?: string
          description?: string | null
          duration?: string | null
          ends_on?: string | null
          id?: string
          is_public?: boolean
          lanes?: number | null
          location?: string | null
          max_participants?: number | null
          min_participants?: number | null
          name: string
          offer_days_override?: number | null
          payment_due_days?: number
          price_member?: number | null
          price_non_member?: number | null
          program_id?: string | null
          schedule?: string | null
          session_breaks?: Json
          slug: string
          start_tentative?: boolean
          starts_on?: string | null
          status?: Database["public"]["Enums"]["course_status"]
          target_group?: string | null
          tentative_note?: string | null
          time_notice?: string | null
          trainer_id?: string | null
          trainers_needed?: number
          unit_count?: number | null
          updated_at?: string
        }
        Update: {
          billed_hours?: number | null
          age_range?: string | null
          archived_at?: string | null
          course_info?: string | null
          created_at?: string
          description?: string | null
          duration?: string | null
          ends_on?: string | null
          id?: string
          is_public?: boolean
          lanes?: number | null
          location?: string | null
          max_participants?: number | null
          min_participants?: number | null
          name?: string
          offer_days_override?: number | null
          payment_due_days?: number
          price_member?: number | null
          price_non_member?: number | null
          program_id?: string | null
          schedule?: string | null
          session_breaks?: Json
          slug?: string
          start_tentative?: boolean
          starts_on?: string | null
          status?: Database["public"]["Enums"]["course_status"]
          target_group?: string | null
          tentative_note?: string | null
          time_notice?: string | null
          trainer_id?: string | null
          trainers_needed?: number
          unit_count?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "courses_program_id_fkey"
            columns: ["program_id"]
            isOneToOne: false
            referencedRelation: "course_programs"
            referencedColumns: ["id"]
          },
        ]
      }
      documents: {
        Row: {
          created_at: string
          description: string | null
          file_url: string | null
          id: string
          title: string
          updated_at: string
          version: string | null
          visibility: Database["public"]["Enums"]["visibility"]
        }
        Insert: {
          created_at?: string
          description?: string | null
          file_url?: string | null
          id?: string
          title: string
          updated_at?: string
          version?: string | null
          visibility?: Database["public"]["Enums"]["visibility"]
        }
        Update: {
          created_at?: string
          description?: string | null
          file_url?: string | null
          id?: string
          title?: string
          updated_at?: string
          version?: string | null
          visibility?: Database["public"]["Enums"]["visibility"]
        }
        Relationships: []
      }
      digest_optout: {
        Row: {
          created_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          user_id?: string
        }
        Relationships: []
      }
      email_send_log: {
        Row: {
          body_html: string | null
          body_text: string | null
          created_at: string
          error_message: string | null
          id: string
          message_id: string | null
          metadata: Json | null
          recipient_email: string
          sender_user_id: string | null
          status: string
          subject: string | null
          template_name: string
        }
        Insert: {
          body_html?: string | null
          body_text?: string | null
          created_at?: string
          error_message?: string | null
          id?: string
          message_id?: string | null
          metadata?: Json | null
          recipient_email: string
          sender_user_id?: string | null
          status: string
          subject?: string | null
          template_name: string
        }
        Update: {
          body_html?: string | null
          body_text?: string | null
          created_at?: string
          error_message?: string | null
          id?: string
          message_id?: string | null
          metadata?: Json | null
          recipient_email?: string
          sender_user_id?: string | null
          status?: string
          subject?: string | null
          template_name?: string
        }
        Relationships: []
      }
      email_send_state: {
        Row: {
          auth_email_ttl_minutes: number
          batch_size: number
          id: number
          retry_after_until: string | null
          send_delay_ms: number
          transactional_email_ttl_minutes: number
          updated_at: string
        }
        Insert: {
          auth_email_ttl_minutes?: number
          batch_size?: number
          id?: number
          retry_after_until?: string | null
          send_delay_ms?: number
          transactional_email_ttl_minutes?: number
          updated_at?: string
        }
        Update: {
          auth_email_ttl_minutes?: number
          batch_size?: number
          id?: number
          retry_after_until?: string | null
          send_delay_ms?: number
          transactional_email_ttl_minutes?: number
          updated_at?: string
        }
        Relationships: []
      }
      email_unsubscribe_tokens: {
        Row: {
          created_at: string
          email: string
          id: string
          token: string
          used_at: string | null
        }
        Insert: {
          created_at?: string
          email: string
          id?: string
          token: string
          used_at?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          token?: string
          used_at?: string | null
        }
        Relationships: []
      }
      event_helper_groups: {
        Row: {
          created_at: string
          ends_at: string | null
          event_id: string
          filled_at: string | null
          id: string
          name: string
          needed_count: number
          note: string | null
          sort_order: number
          starts_at: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          ends_at?: string | null
          event_id: string
          filled_at?: string | null
          id?: string
          name: string
          needed_count?: number
          note?: string | null
          sort_order?: number
          starts_at?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          ends_at?: string | null
          event_id?: string
          filled_at?: string | null
          id?: string
          name?: string
          needed_count?: number
          note?: string | null
          sort_order?: number
          starts_at?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_helper_groups_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
        ]
      }
      event_shift_signups: {
        Row: {
          available: boolean
          created_at: string
          ends_at: string | null
          event_id: string
          group_id: string | null
          helper_name: string | null
          id: string
          note: string | null
          starts_at: string | null
          trainer_id: string
          updated_at: string
        }
        Insert: {
          available?: boolean
          created_at?: string
          ends_at?: string | null
          event_id: string
          group_id?: string | null
          helper_name?: string | null
          id?: string
          note?: string | null
          starts_at?: string | null
          trainer_id: string
          updated_at?: string
        }
        Update: {
          available?: boolean
          created_at?: string
          ends_at?: string | null
          event_id?: string
          group_id?: string | null
          helper_name?: string | null
          id?: string
          note?: string | null
          starts_at?: string | null
          trainer_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_shift_signups_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_shift_signups_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "event_helper_groups"
            referencedColumns: ["id"]
          },
        ]
      }
      events: {
        Row: {
          created_at: string
          description: string | null
          ends_at: string | null
          id: string
          image_alt: string | null
          image_mime: string | null
          image_url: string | null
          location: string | null
          signup_enabled: boolean
          signup_note: string | null
          starts_at: string
          title: string
          updated_at: string
          visibility: Database["public"]["Enums"]["visibility"]
        }
        Insert: {
          created_at?: string
          description?: string | null
          ends_at?: string | null
          id?: string
          image_alt?: string | null
          image_mime?: string | null
          image_url?: string | null
          location?: string | null
          signup_enabled?: boolean
          signup_note?: string | null
          starts_at: string
          title: string
          updated_at?: string
          visibility?: Database["public"]["Enums"]["visibility"]
        }
        Update: {
          created_at?: string
          description?: string | null
          ends_at?: string | null
          id?: string
          image_alt?: string | null
          image_mime?: string | null
          image_url?: string | null
          location?: string | null
          signup_enabled?: boolean
          signup_note?: string | null
          starts_at?: string
          title?: string
          updated_at?: string
          visibility?: Database["public"]["Enums"]["visibility"]
        }
        Relationships: []
      }
      majority_confirmations: {
        Row: {
          child_index: number | null
          confirmed_at: string | null
          confirmed_data: Json | null
          created_at: string
          date_of_birth: string | null
          email: string | null
          first_name: string
          id: string
          last_name: string
          membership_id: string
          status: string
          token: string
          user_id: string | null
          wants_termination: boolean
        }
        Insert: {
          child_index?: number | null
          confirmed_at?: string | null
          confirmed_data?: Json | null
          created_at?: string
          date_of_birth?: string | null
          email?: string | null
          first_name: string
          id?: string
          last_name: string
          membership_id: string
          status?: string
          token?: string
          user_id?: string | null
          wants_termination?: boolean
        }
        Update: {
          child_index?: number | null
          confirmed_at?: string | null
          confirmed_data?: Json | null
          created_at?: string
          date_of_birth?: string | null
          email?: string | null
          first_name?: string
          id?: string
          last_name?: string
          membership_id?: string
          status?: string
          token?: string
          user_id?: string | null
          wants_termination?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "majority_confirmations_membership_id_fkey"
            columns: ["membership_id"]
            isOneToOne: false
            referencedRelation: "memberships"
            referencedColumns: ["id"]
          },
        ]
      }
      memberships: {
        Row: {
          accepted_privacy: boolean
          accepted_rules: boolean
          accepted_statutes: boolean
          address_city: string | null
          address_street: string | null
          address_zip: string | null
          approved_at: string | null
          approved_by: string | null
          consent_at: string | null
          created_at: string
          date_of_birth: string | null
          email: string
          family_members: Json | null
          first_name: string
          guardian_email: string | null
          guardian_name: string | null
          guardian_phone: string | null
          id: string
          last_name: string
          member_email: string | null
          member_phone: string | null
          membership_type: Database["public"]["Enums"]["membership_type"]
          minor_consents: Json | null
          notes: string | null
          payer_role: string | null
          phone: string | null
          sepa_account_holder: string | null
          sepa_bank_name: string | null
          sepa_bic: string | null
          sepa_iban: string | null
          sepa_mandate_accepted: boolean
          sepa_signature_date: string | null
          sepa_signature_place: string | null
          status: Database["public"]["Enums"]["membership_status"]
          updated_at: string
          user_id: string | null
        }
        Insert: {
          accepted_privacy?: boolean
          accepted_rules?: boolean
          accepted_statutes?: boolean
          address_city?: string | null
          address_street?: string | null
          address_zip?: string | null
          approved_at?: string | null
          approved_by?: string | null
          consent_at?: string | null
          created_at?: string
          date_of_birth?: string | null
          email: string
          family_members?: Json | null
          first_name: string
          guardian_email?: string | null
          guardian_name?: string | null
          guardian_phone?: string | null
          id?: string
          last_name: string
          member_email?: string | null
          member_phone?: string | null
          membership_type: Database["public"]["Enums"]["membership_type"]
          minor_consents?: Json | null
          notes?: string | null
          payer_role?: string | null
          phone?: string | null
          sepa_account_holder?: string | null
          sepa_bank_name?: string | null
          sepa_bic?: string | null
          sepa_iban?: string | null
          sepa_mandate_accepted?: boolean
          sepa_signature_date?: string | null
          sepa_signature_place?: string | null
          status?: Database["public"]["Enums"]["membership_status"]
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          accepted_privacy?: boolean
          accepted_rules?: boolean
          accepted_statutes?: boolean
          address_city?: string | null
          address_street?: string | null
          address_zip?: string | null
          approved_at?: string | null
          approved_by?: string | null
          consent_at?: string | null
          created_at?: string
          date_of_birth?: string | null
          email?: string
          family_members?: Json | null
          first_name?: string
          guardian_email?: string | null
          guardian_name?: string | null
          guardian_phone?: string | null
          id?: string
          last_name?: string
          member_email?: string | null
          member_phone?: string | null
          membership_type?: Database["public"]["Enums"]["membership_type"]
          minor_consents?: Json | null
          notes?: string | null
          payer_role?: string | null
          phone?: string | null
          sepa_account_holder?: string | null
          sepa_bank_name?: string | null
          sepa_bic?: string | null
          sepa_iban?: string | null
          sepa_mandate_accepted?: boolean
          sepa_signature_date?: string | null
          sepa_signature_place?: string | null
          status?: Database["public"]["Enums"]["membership_status"]
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      messages: {
        Row: {
          body: string
          category: string
          created_at: string
          from_email: string
          from_name: string
          from_user_id: string | null
          id: string
          internal_notes: string | null
          assigned_to: string | null
          status: string
          subject: string | null
          updated_at: string
        }
        Insert: {
          body: string
          category?: string
          created_at?: string
          from_email: string
          from_name: string
          from_user_id?: string | null
          id?: string
          internal_notes?: string | null
          assigned_to?: string | null
          status?: string
          subject?: string | null
          updated_at?: string
        }
        Update: {
          body?: string
          category?: string
          created_at?: string
          from_email?: string
          from_name?: string
          from_user_id?: string | null
          id?: string
          internal_notes?: string | null
          assigned_to?: string | null
          status?: string
          subject?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      news: {
        Row: {
          author_id: string | null
          category: string
          content: string | null
          created_at: string
          excerpt: string | null
          id: string
          image_alt: string | null
          image_mime: string | null
          image_url: string | null
          published: boolean
          published_at: string | null
          slug: string
          title: string
          updated_at: string
          visibility: Database["public"]["Enums"]["visibility"]
        }
        Insert: {
          author_id?: string | null
          category?: string
          content?: string | null
          created_at?: string
          excerpt?: string | null
          id?: string
          image_alt?: string | null
          image_mime?: string | null
          image_url?: string | null
          published?: boolean
          published_at?: string | null
          slug: string
          title: string
          updated_at?: string
          visibility?: Database["public"]["Enums"]["visibility"]
        }
        Update: {
          author_id?: string | null
          category?: string
          content?: string | null
          created_at?: string
          excerpt?: string | null
          id?: string
          image_alt?: string | null
          image_mime?: string | null
          image_url?: string | null
          published?: boolean
          published_at?: string | null
          slug?: string
          title?: string
          updated_at?: string
          visibility?: Database["public"]["Enums"]["visibility"]
        }
        Relationships: []
      }
      offer_deadline_settings: {
        Row: {
          days_far: number
          days_near: number
          far_weeks: number
          id: boolean
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          days_far?: number
          days_near?: number
          far_weeks?: number
          id?: boolean
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          days_far?: number
          days_near?: number
          far_weeks?: number
          id?: boolean
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      profiles: {
        Row: {
          address_city: string | null
          address_street: string | null
          address_zip: string | null
          created_at: string
          date_of_birth: string | null
          email: string
          first_name: string | null
          id: string
          last_name: string | null
          phone: string | null
          status: Database["public"]["Enums"]["account_status"]
          updated_at: string
        }
        Insert: {
          address_city?: string | null
          address_street?: string | null
          address_zip?: string | null
          created_at?: string
          date_of_birth?: string | null
          email: string
          first_name?: string | null
          id: string
          last_name?: string | null
          phone?: string | null
          status?: Database["public"]["Enums"]["account_status"]
          updated_at?: string
        }
        Update: {
          address_city?: string | null
          address_street?: string | null
          address_zip?: string | null
          created_at?: string
          date_of_birth?: string | null
          email?: string
          first_name?: string | null
          id?: string
          last_name?: string | null
          phone?: string | null
          status?: Database["public"]["Enums"]["account_status"]
          updated_at?: string
        }
        Relationships: []
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          id: string
          p256dh: string
          participant_id: string
          updated_at: string
          user_agent: string | null
        }
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          id?: string
          p256dh: string
          participant_id: string
          updated_at?: string
          user_agent?: string | null
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          id?: string
          p256dh?: string
          participant_id?: string
          updated_at?: string
          user_agent?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "push_subscriptions_participant_id_fkey"
            columns: ["participant_id"]
            isOneToOne: false
            referencedRelation: "course_participants"
            referencedColumns: ["id"]
          },
        ]
      }
      suppressed_emails: {
        Row: {
          created_at: string
          email: string
          id: string
          metadata: Json | null
          reason: string
        }
        Insert: {
          created_at?: string
          email: string
          id?: string
          metadata?: Json | null
          reason: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          metadata?: Json | null
          reason?: string
        }
        Relationships: []
      }
      trainer_payout_items: {
        Row: {
          amount: number
          course_name: string
          hourly_rate: number
          hours_billed: number
          id: string
          payout_id: string
          program_name: string | null
          session_date: string
          session_id: string
          trainer_id: string
        }
        Insert: {
          amount: number
          course_name: string
          hourly_rate: number
          hours_billed: number
          id?: string
          payout_id: string
          program_name?: string | null
          session_date: string
          session_id: string
          trainer_id: string
        }
        Update: {
          amount?: number
          course_name?: string
          hourly_rate?: number
          hours_billed?: number
          id?: string
          payout_id?: string
          program_name?: string | null
          session_date?: string
          session_id?: string
          trainer_id?: string
        }
        Relationships: []
      }
      trainer_payouts: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          note: string | null
          paid_on: string
          total_amount: number
          trainer_id: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          note?: string | null
          paid_on: string
          total_amount: number
          trainer_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          note?: string | null
          paid_on?: string
          total_amount?: number
          trainer_id?: string
        }
        Relationships: []
      }
      trainer_rates: {
        Row: {
          created_at: string
          created_by: string | null
          hourly_rate: number
          id: string
          program_id: string | null
          trainer_id: string
          valid_from: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          hourly_rate: number
          id?: string
          program_id?: string | null
          trainer_id: string
          valid_from?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          hourly_rate?: number
          id?: string
          program_id?: string | null
          trainer_id?: string
          valid_from?: string
        }
        Relationships: []
      }
      trainer_payout_details: {
        Row: {
          account_holder: string
          created_at: string
          iban: string
          updated_at: string
          user_id: string
        }
        Insert: {
          account_holder: string
          created_at?: string
          iban: string
          updated_at?: string
          user_id: string
        }
        Update: {
          account_holder?: string
          created_at?: string
          iban?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      trainer_session_attendance: {
        Row: {
          confirmed_at: string | null
          confirmed_by: string | null
          created_at: string
          id: string
          note: string | null
          present: boolean
          recorded_at: string
          recorded_by: string | null
          session_id: string
          trainer_id: string
          updated_at: string
        }
        Insert: {
          confirmed_at?: string | null
          confirmed_by?: string | null
          created_at?: string
          id?: string
          note?: string | null
          present?: boolean
          recorded_at?: string
          recorded_by?: string | null
          session_id: string
          trainer_id: string
          updated_at?: string
        }
        Update: {
          confirmed_at?: string | null
          confirmed_by?: string | null
          created_at?: string
          id?: string
          note?: string | null
          present?: boolean
          recorded_at?: string
          recorded_by?: string | null
          session_id?: string
          trainer_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "trainer_session_attendance_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "course_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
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
      waitlist_entries: {
        Row: {
          admin_notes: string | null
          available_from: string | null
          assigned_to: string | null
          follow_up_on: string | null
          child_dob: string | null
          child_name: string | null
          course_id: string | null
          created_at: string
          block_review_dismissed_at: string | null
          decline_count: number
          followup_expires_at: string | null
          followup_token: string | null
          gdpr_consent: boolean
          id: string
          is_member: boolean | null
          member_claimed: boolean
          last_decline_reason: string | null
          membership_id: string | null
          notes: string | null
          offer_course_id: string | null
          offer_expires_at: string | null
          offer_token: string | null
          offered_at: string | null
          parent_email: string
          parent_name: string
          parent_phone: string | null
          parent_user_id: string | null
          profile_id: string | null
          program_id: string | null
          request_id: string | null
          responded_at: string | null
          status: string
          updated_at: string
        }
        Insert: {
          admin_notes?: string | null
          available_from?: string | null
          assigned_to?: string | null
          follow_up_on?: string | null
          child_dob?: string | null
          child_name?: string | null
          course_id?: string | null
          created_at?: string
          block_review_dismissed_at?: string | null
          decline_count?: number
          followup_expires_at?: string | null
          followup_token?: string | null
          gdpr_consent?: boolean
          id?: string
          is_member?: boolean | null
          member_claimed?: boolean
          last_decline_reason?: string | null
          membership_id?: string | null
          notes?: string | null
          offer_course_id?: string | null
          offer_expires_at?: string | null
          offer_token?: string | null
          offered_at?: string | null
          parent_email: string
          parent_name: string
          parent_phone?: string | null
          parent_user_id?: string | null
          profile_id?: string | null
          program_id?: string | null
          request_id?: string | null
          responded_at?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          admin_notes?: string | null
          available_from?: string | null
          assigned_to?: string | null
          follow_up_on?: string | null
          child_dob?: string | null
          child_name?: string | null
          course_id?: string | null
          created_at?: string
          block_review_dismissed_at?: string | null
          decline_count?: number
          followup_expires_at?: string | null
          followup_token?: string | null
          gdpr_consent?: boolean
          id?: string
          is_member?: boolean | null
          member_claimed?: boolean
          last_decline_reason?: string | null
          membership_id?: string | null
          notes?: string | null
          offer_course_id?: string | null
          offer_expires_at?: string | null
          offer_token?: string | null
          offered_at?: string | null
          parent_email?: string
          parent_name?: string
          parent_phone?: string | null
          parent_user_id?: string | null
          profile_id?: string | null
          program_id?: string | null
          request_id?: string | null
          responded_at?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "waitlist_entries_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "waitlist_entries_membership_id_fkey"
            columns: ["membership_id"]
            isOneToOne: false
            referencedRelation: "memberships"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "waitlist_entries_offer_course_id_fkey"
            columns: ["offer_course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "waitlist_entries_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "waitlist_entries_program_id_fkey"
            columns: ["program_id"]
            isOneToOne: false
            referencedRelation: "course_programs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "waitlist_entries_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "course_requests"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      analytics_dashboard: {
        Args: { p_from: string; p_to: string; p_versions: Json }
        Returns: Json
      }
      can_help: { Args: { _user_id: string }; Returns: boolean }
      generate_course_document_no: { Args: never; Returns: string }
      has_active_membership: { Args: { _user_id: string }; Returns: boolean }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      run_analytics_rollup: { Args: { p_dry_run?: boolean }; Returns: Json }
      is_staff: { Args: { _user_id: string }; Returns: boolean }
      is_trainer_of_course: {
        Args: { _course_id: string; _trainer_id: string }
        Returns: boolean
      }
      is_trainer_of_profile: {
        Args: { _profile_id: string; _trainer_id: string }
        Returns: boolean
      }
    }
    Enums: {
      account_status: "pending" | "active" | "disabled" | "archived"
      app_role: "admin" | "board" | "trainer" | "member" | "parent"
      attendance_status: "present" | "excused" | "absent"
      cancellation_status: "eingegangen" | "in_bearbeitung" | "abgeschlossen"
      course_status:
        | "planned"
        | "open"
        | "waiting_list"
        | "fully_booked"
        | "completed"
      enrollment_status: "confirmed" | "waiting" | "cancelled"
      membership_status: "pending" | "active" | "suspended" | "terminated"
      membership_type: "children_youth" | "adult" | "family" | "supporting"
      request_status:
        | "new"
        | "under_review"
        | "contacted"
        | "accepted"
        | "waiting_list"
        | "rejected"
      visibility: "public" | "members" | "trainers" | "admin"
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
      account_status: ["pending", "active", "disabled", "archived"],
      app_role: ["admin", "board", "trainer", "member", "parent"],
      attendance_status: ["present", "excused", "absent"],
      cancellation_status: ["eingegangen", "in_bearbeitung", "abgeschlossen"],
      course_status: [
        "planned",
        "open",
        "waiting_list",
        "fully_booked",
        "completed",
      ],
      enrollment_status: ["confirmed", "waiting", "cancelled"],
      membership_status: ["pending", "active", "suspended", "terminated"],
      membership_type: ["children_youth", "adult", "family", "supporting"],
      request_status: [
        "new",
        "under_review",
        "contacted",
        "accepted",
        "waiting_list",
        "rejected",
      ],
      visibility: ["public", "members", "trainers", "admin"],
    },
  },
} as const
