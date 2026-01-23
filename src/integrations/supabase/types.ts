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
    PostgrestVersion: "12.2.3 (519615d)"
  }
  public: {
    Tables: {
      debug_logs: {
        Row: {
          created_at: string | null
          id: number
          message: string | null
        }
        Insert: {
          created_at?: string | null
          id?: number
          message?: string | null
        }
        Update: {
          created_at?: string | null
          id?: number
          message?: string | null
        }
        Relationships: []
      }
      document_types: {
        Row: {
          description: string
          is_renewable: boolean
          name: Database["public"]["Enums"]["document_name_enum"]
        }
        Insert: {
          description: string
          is_renewable?: boolean
          name: Database["public"]["Enums"]["document_name_enum"]
        }
        Update: {
          description?: string
          is_renewable?: boolean
          name?: Database["public"]["Enums"]["document_name_enum"]
        }
        Relationships: []
      }
      dpay_breakdown_rules: {
        Row: {
          default_payment_decision: Database["public"]["Enums"]["dpay_payment_decision_enum"]
          reason: Database["public"]["Enums"]["trip_breakdown_reason_enum"]
          ui_helper_text: string | null
        }
        Insert: {
          default_payment_decision: Database["public"]["Enums"]["dpay_payment_decision_enum"]
          reason: Database["public"]["Enums"]["trip_breakdown_reason_enum"]
          ui_helper_text?: string | null
        }
        Update: {
          default_payment_decision?: Database["public"]["Enums"]["dpay_payment_decision_enum"]
          reason?: Database["public"]["Enums"]["trip_breakdown_reason_enum"]
          ui_helper_text?: string | null
        }
        Relationships: []
      }
      dpay_cancellation_rules: {
        Row: {
          default_payment_decision: Database["public"]["Enums"]["dpay_payment_decision_enum"]
          reason: Database["public"]["Enums"]["trip_cancellation_reason_enum"]
          ui_helper_text: string | null
        }
        Insert: {
          default_payment_decision?: Database["public"]["Enums"]["dpay_payment_decision_enum"]
          reason: Database["public"]["Enums"]["trip_cancellation_reason_enum"]
          ui_helper_text?: string | null
        }
        Update: {
          default_payment_decision?: Database["public"]["Enums"]["dpay_payment_decision_enum"]
          reason?: Database["public"]["Enums"]["trip_cancellation_reason_enum"]
          ui_helper_text?: string | null
        }
        Relationships: []
      }
      dpay_route_rules: {
        Row: {
          batta_amount: number
          effective_from_date: string
          halt_batta_amount: number
          helper_batta_amount: number | null
          helper_halt_batta_amount: number | null
          helper_salary_component: number | null
          helper_total_payment: number | null
          id: string
          salary_component: number
          service_id: string
          status: Database["public"]["Enums"]["dpay_rule_status_enum"]
          total_payment: number
        }
        Insert: {
          batta_amount: number
          effective_from_date: string
          halt_batta_amount?: number
          helper_batta_amount?: number | null
          helper_halt_batta_amount?: number | null
          helper_salary_component?: number | null
          helper_total_payment?: number | null
          id?: string
          salary_component: number
          service_id: string
          status?: Database["public"]["Enums"]["dpay_rule_status_enum"]
          total_payment: number
        }
        Update: {
          batta_amount?: number
          effective_from_date?: string
          halt_batta_amount?: number
          helper_batta_amount?: number | null
          helper_halt_batta_amount?: number | null
          helper_salary_component?: number | null
          helper_total_payment?: number | null
          id?: string
          salary_component?: number
          service_id?: string
          status?: Database["public"]["Enums"]["dpay_rule_status_enum"]
          total_payment?: number
        }
        Relationships: [
          {
            foreignKeyName: "dpay_route_rules_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["service_id"]
          },
        ]
      }
      dpay_settlement_details: {
        Row: {
          advance_deducted: number | null
          id: string
          net_amount_paid: number
          pair_key: string | null
          penalty_deducted: number | null
          settlement_id: string
          staff_id: string
          staff_type: Database["public"]["Enums"]["trip_staff_type_enum"]
        }
        Insert: {
          advance_deducted?: number | null
          id?: string
          net_amount_paid: number
          pair_key?: string | null
          penalty_deducted?: number | null
          settlement_id: string
          staff_id: string
          staff_type: Database["public"]["Enums"]["trip_staff_type_enum"]
        }
        Update: {
          advance_deducted?: number | null
          id?: string
          net_amount_paid?: number
          pair_key?: string | null
          penalty_deducted?: number | null
          settlement_id?: string
          staff_id?: string
          staff_type?: Database["public"]["Enums"]["trip_staff_type_enum"]
        }
        Relationships: [
          {
            foreignKeyName: "dpay_settlement_details_settlement_id_fkey"
            columns: ["settlement_id"]
            isOneToOne: false
            referencedRelation: "dpay_settlements"
            referencedColumns: ["settlement_id"]
          },
        ]
      }
      dpay_settlements: {
        Row: {
          processed_by_admin_id: string | null
          remarks: string | null
          settlement_date: string
          settlement_id: string
          settlement_type: Database["public"]["Enums"]["dpay_settlement_type_enum"]
          staff_type: Database["public"]["Enums"]["trip_staff_type_enum"]
          status: Database["public"]["Enums"]["dpay_settlement_status_enum"]
          total_amount: number
        }
        Insert: {
          processed_by_admin_id?: string | null
          remarks?: string | null
          settlement_date?: string
          settlement_id?: string
          settlement_type: Database["public"]["Enums"]["dpay_settlement_type_enum"]
          staff_type: Database["public"]["Enums"]["trip_staff_type_enum"]
          status?: Database["public"]["Enums"]["dpay_settlement_status_enum"]
          total_amount: number
        }
        Update: {
          processed_by_admin_id?: string | null
          remarks?: string | null
          settlement_date?: string
          settlement_id?: string
          settlement_type?: Database["public"]["Enums"]["dpay_settlement_type_enum"]
          staff_type?: Database["public"]["Enums"]["trip_staff_type_enum"]
          status?: Database["public"]["Enums"]["dpay_settlement_status_enum"]
          total_amount?: number
        }
        Relationships: [
          {
            foreignKeyName: "dpay_settlements_processed_by_admin_id_fkey"
            columns: ["processed_by_admin_id"]
            isOneToOne: false
            referencedRelation: "ops_team"
            referencedColumns: ["id"]
          },
        ]
      }
      dpay_staff_rules: {
        Row: {
          description: string
          end_date: string | null
          extra_amount: number
          id: string
          service_ids: string[] | null
          staff_id: string
          staff_type: Database["public"]["Enums"]["trip_staff_type_enum"]
          start_date: string
          status: Database["public"]["Enums"]["dpay_rule_status_enum"]
        }
        Insert: {
          description: string
          end_date?: string | null
          extra_amount: number
          id?: string
          service_ids?: string[] | null
          staff_id: string
          staff_type: Database["public"]["Enums"]["trip_staff_type_enum"]
          start_date: string
          status?: Database["public"]["Enums"]["dpay_rule_status_enum"]
        }
        Update: {
          description?: string
          end_date?: string | null
          extra_amount?: number
          id?: string
          service_ids?: string[] | null
          staff_id?: string
          staff_type?: Database["public"]["Enums"]["trip_staff_type_enum"]
          start_date?: string
          status?: Database["public"]["Enums"]["dpay_rule_status_enum"]
        }
        Relationships: []
      }
      dpay_transactions: {
        Row: {
          amount: number
          notes: string | null
          parent_transaction_id: string | null
          settlement_detail_id: string | null
          settlement_id: string | null
          staff_id: string
          staff_type: Database["public"]["Enums"]["trip_staff_type_enum"]
          status: Database["public"]["Enums"]["dpay_transaction_status_enum"]
          transaction_date: string
          transaction_id: string
          transaction_type: Database["public"]["Enums"]["dpay_transaction_type_enum"]
          trip_id: string | null
        }
        Insert: {
          amount: number
          notes?: string | null
          parent_transaction_id?: string | null
          settlement_detail_id?: string | null
          settlement_id?: string | null
          staff_id: string
          staff_type: Database["public"]["Enums"]["trip_staff_type_enum"]
          status?: Database["public"]["Enums"]["dpay_transaction_status_enum"]
          transaction_date?: string
          transaction_id?: string
          transaction_type: Database["public"]["Enums"]["dpay_transaction_type_enum"]
          trip_id?: string | null
        }
        Update: {
          amount?: number
          notes?: string | null
          parent_transaction_id?: string | null
          settlement_detail_id?: string | null
          settlement_id?: string | null
          staff_id?: string
          staff_type?: Database["public"]["Enums"]["trip_staff_type_enum"]
          status?: Database["public"]["Enums"]["dpay_transaction_status_enum"]
          transaction_date?: string
          transaction_id?: string
          transaction_type?: Database["public"]["Enums"]["dpay_transaction_type_enum"]
          trip_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "dpay_transactions_parent_transaction_id_fkey"
            columns: ["parent_transaction_id"]
            isOneToOne: false
            referencedRelation: "dpay_transactions"
            referencedColumns: ["transaction_id"]
          },
          {
            foreignKeyName: "dpay_transactions_settlement_detail_id_fkey"
            columns: ["settlement_detail_id"]
            isOneToOne: false
            referencedRelation: "dpay_settlement_details"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dpay_transactions_trip_id_fkey"
            columns: ["trip_id"]
            isOneToOne: false
            referencedRelation: "trips"
            referencedColumns: ["trip_id"]
          },
          {
            foreignKeyName: "fk_settlement_id"
            columns: ["settlement_id"]
            isOneToOne: false
            referencedRelation: "dpay_settlements"
            referencedColumns: ["settlement_id"]
          },
        ]
      }
      driver_payment_option_meta: {
        Row: {
          description: string
          label: string
          option_key: Database["public"]["Enums"]["driver_payment_option_enum"]
        }
        Insert: {
          description: string
          label: string
          option_key: Database["public"]["Enums"]["driver_payment_option_enum"]
        }
        Update: {
          description?: string
          label?: string
          option_key?: Database["public"]["Enums"]["driver_payment_option_enum"]
        }
        Relationships: []
      }
      drivers: {
        Row: {
          bank_account_number: string | null
          bank_name: string | null
          created_at: string | null
          date_of_birth: string | null
          date_of_joining: string | null
          driver_id: string
          full_name: string
          ifsc_code: string | null
          license_class: string | null
          license_expiry_date: string
          license_number: string
          license_scan_url: string | null
          payment_option: Database["public"]["Enums"]["driver_payment_option_enum"]
          permanent_address: string | null
          phone_number: string
          photo_url: string | null
          status: Database["public"]["Enums"]["driver_status_enum"]
        }
        Insert: {
          bank_account_number?: string | null
          bank_name?: string | null
          created_at?: string | null
          date_of_birth?: string | null
          date_of_joining?: string | null
          driver_id: string
          full_name: string
          ifsc_code?: string | null
          license_class?: string | null
          license_expiry_date: string
          license_number: string
          license_scan_url?: string | null
          payment_option?: Database["public"]["Enums"]["driver_payment_option_enum"]
          permanent_address?: string | null
          phone_number: string
          photo_url?: string | null
          status?: Database["public"]["Enums"]["driver_status_enum"]
        }
        Update: {
          bank_account_number?: string | null
          bank_name?: string | null
          created_at?: string | null
          date_of_birth?: string | null
          date_of_joining?: string | null
          driver_id?: string
          full_name?: string
          ifsc_code?: string | null
          license_class?: string | null
          license_expiry_date?: string
          license_number?: string
          license_scan_url?: string | null
          payment_option?: Database["public"]["Enums"]["driver_payment_option_enum"]
          permanent_address?: string | null
          phone_number?: string
          photo_url?: string | null
          status?: Database["public"]["Enums"]["driver_status_enum"]
        }
        Relationships: []
      }
      fuel_entries: {
        Row: {
          created_at: string | null
          entry_datetime: string
          entry_id: string
          fuel_source: Database["public"]["Enums"]["fuel_source_enum"] | null
          is_full_tank: boolean
          liters_filled: number
          odometer_reading: number | null
          price_per_litre: number
          processing_trip_cycle_end: string | null
          Remarks: string | null
          status: Database["public"]["Enums"]["fuel_entry_status_enum"]
          vehicle_number: string
          Verified: boolean | null
        }
        Insert: {
          created_at?: string | null
          entry_datetime: string
          entry_id?: string
          fuel_source?: Database["public"]["Enums"]["fuel_source_enum"] | null
          is_full_tank?: boolean
          liters_filled: number
          odometer_reading?: number | null
          price_per_litre: number
          processing_trip_cycle_end?: string | null
          Remarks?: string | null
          status?: Database["public"]["Enums"]["fuel_entry_status_enum"]
          vehicle_number: string
          Verified?: boolean | null
        }
        Update: {
          created_at?: string | null
          entry_datetime?: string
          entry_id?: string
          fuel_source?: Database["public"]["Enums"]["fuel_source_enum"] | null
          is_full_tank?: boolean
          liters_filled?: number
          odometer_reading?: number | null
          price_per_litre?: number
          processing_trip_cycle_end?: string | null
          Remarks?: string | null
          status?: Database["public"]["Enums"]["fuel_entry_status_enum"]
          vehicle_number?: string
          Verified?: boolean | null
        }
        Relationships: [
          {
            foreignKeyName: "fuel_entries_vehicle_number_fkey"
            columns: ["vehicle_number"]
            isOneToOne: false
            referencedRelation: "vehicles"
            referencedColumns: ["vehicle_number"]
          },
        ]
      }
      helpers: {
        Row: {
          aadhar_card_number: string | null
          aadhar_scan_url: string | null
          bank_account_number: string | null
          bank_name: string | null
          created_at: string | null
          date_of_birth: string | null
          date_of_joining: string | null
          full_name: string
          helper_id: string
          ifsc_code: string | null
          payment_option: Database["public"]["Enums"]["driver_payment_option_enum"]
          permanent_address: string | null
          phone_number: string
          photo_url: string | null
          status: Database["public"]["Enums"]["helper_status_enum"]
        }
        Insert: {
          aadhar_card_number?: string | null
          aadhar_scan_url?: string | null
          bank_account_number?: string | null
          bank_name?: string | null
          created_at?: string | null
          date_of_birth?: string | null
          date_of_joining?: string | null
          full_name: string
          helper_id: string
          ifsc_code?: string | null
          payment_option?: Database["public"]["Enums"]["driver_payment_option_enum"]
          permanent_address?: string | null
          phone_number: string
          photo_url?: string | null
          status?: Database["public"]["Enums"]["helper_status_enum"]
        }
        Update: {
          aadhar_card_number?: string | null
          aadhar_scan_url?: string | null
          bank_account_number?: string | null
          bank_name?: string | null
          created_at?: string | null
          date_of_birth?: string | null
          date_of_joining?: string | null
          full_name?: string
          helper_id?: string
          ifsc_code?: string | null
          payment_option?: Database["public"]["Enums"]["driver_payment_option_enum"]
          permanent_address?: string | null
          phone_number?: string
          photo_url?: string | null
          status?: Database["public"]["Enums"]["helper_status_enum"]
        }
        Relationships: []
      }
      inspection_form_items: {
        Row: {
          form_version_id: string
          item_id: string
          item_name: string
          item_type: Database["public"]["Enums"]["inspection_form_item_type_enum"]
          options: Json | null
          position: number
          rules: Json | null
          section_id: string
        }
        Insert: {
          form_version_id: string
          item_id: string
          item_name: string
          item_type: Database["public"]["Enums"]["inspection_form_item_type_enum"]
          options?: Json | null
          position: number
          rules?: Json | null
          section_id: string
        }
        Update: {
          form_version_id?: string
          item_id?: string
          item_name?: string
          item_type?: Database["public"]["Enums"]["inspection_form_item_type_enum"]
          options?: Json | null
          position?: number
          rules?: Json | null
          section_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "inspection_form_items_form_version_id_fkey"
            columns: ["form_version_id"]
            isOneToOne: false
            referencedRelation: "inspection_forms"
            referencedColumns: ["form_version_id"]
          },
          {
            foreignKeyName: "inspection_form_items_section_id_fkey"
            columns: ["section_id"]
            isOneToOne: false
            referencedRelation: "inspection_form_sections"
            referencedColumns: ["id"]
          },
        ]
      }
      inspection_form_sections: {
        Row: {
          form_version_id: string
          id: string
          name: string
          position: number
        }
        Insert: {
          form_version_id: string
          id?: string
          name: string
          position: number
        }
        Update: {
          form_version_id?: string
          id?: string
          name?: string
          position?: number
        }
        Relationships: [
          {
            foreignKeyName: "inspection_form_sections_form_version_id_fkey"
            columns: ["form_version_id"]
            isOneToOne: false
            referencedRelation: "inspection_forms"
            referencedColumns: ["form_version_id"]
          },
        ]
      }
      inspection_forms: {
        Row: {
          created_at: string
          created_by: string | null
          description: string | null
          form_id: string
          form_tags: string[] | null
          form_version_id: string
          name: string
          status: Database["public"]["Enums"]["inspection_form_status_enum"]
          version: number
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          form_id: string
          form_tags?: string[] | null
          form_version_id: string
          name: string
          status?: Database["public"]["Enums"]["inspection_form_status_enum"]
          version: number
        }
        Update: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          form_id?: string
          form_tags?: string[] | null
          form_version_id?: string
          name?: string
          status?: Database["public"]["Enums"]["inspection_form_status_enum"]
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "inspection_forms_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "ops_team"
            referencedColumns: ["id"]
          },
        ]
      }
      inspection_item_results: {
        Row: {
          id: string
          item_id: string
          notes: string | null
          photo_urls: string[] | null
          result_status: Database["public"]["Enums"]["inspection_item_result_status_enum"]
          result_value: Json | null
          submission_id: string
        }
        Insert: {
          id?: string
          item_id: string
          notes?: string | null
          photo_urls?: string[] | null
          result_status: Database["public"]["Enums"]["inspection_item_result_status_enum"]
          result_value?: Json | null
          submission_id: string
        }
        Update: {
          id?: string
          item_id?: string
          notes?: string | null
          photo_urls?: string[] | null
          result_status?: Database["public"]["Enums"]["inspection_item_result_status_enum"]
          result_value?: Json | null
          submission_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "inspection_item_results_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "inspection_form_items"
            referencedColumns: ["item_id"]
          },
          {
            foreignKeyName: "inspection_item_results_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "inspection_submissions"
            referencedColumns: ["submission_id"]
          },
        ]
      }
      inspection_scheduling_rules: {
        Row: {
          configuration: Json
          created_at: string
          created_by: string | null
          is_active: boolean
          rule_id: string
          rule_name: string
          rule_type: Database["public"]["Enums"]["inspection_rule_type_enum"]
        }
        Insert: {
          configuration: Json
          created_at?: string
          created_by?: string | null
          is_active?: boolean
          rule_id?: string
          rule_name: string
          rule_type?: Database["public"]["Enums"]["inspection_rule_type_enum"]
        }
        Update: {
          configuration?: Json
          created_at?: string
          created_by?: string | null
          is_active?: boolean
          rule_id?: string
          rule_name?: string
          rule_type?: Database["public"]["Enums"]["inspection_rule_type_enum"]
        }
        Relationships: [
          {
            foreignKeyName: "inspection_scheduling_rules_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "ops_team"
            referencedColumns: ["id"]
          },
        ]
      }
      inspection_submissions: {
        Row: {
          completed_at: string | null
          completed_by: string | null
          form_version_id: string
          meter_reading: number | null
          status: Database["public"]["Enums"]["inspection_submission_status_enum"]
          submission_id: string
          trip_id: string | null
          vehicle_number: string
        }
        Insert: {
          completed_at?: string | null
          completed_by?: string | null
          form_version_id: string
          meter_reading?: number | null
          status: Database["public"]["Enums"]["inspection_submission_status_enum"]
          submission_id?: string
          trip_id?: string | null
          vehicle_number: string
        }
        Update: {
          completed_at?: string | null
          completed_by?: string | null
          form_version_id?: string
          meter_reading?: number | null
          status?: Database["public"]["Enums"]["inspection_submission_status_enum"]
          submission_id?: string
          trip_id?: string | null
          vehicle_number?: string
        }
        Relationships: [
          {
            foreignKeyName: "inspection_submissions_completed_by_fkey"
            columns: ["completed_by"]
            isOneToOne: false
            referencedRelation: "ops_team"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inspection_submissions_form_version_id_fkey"
            columns: ["form_version_id"]
            isOneToOne: false
            referencedRelation: "inspection_forms"
            referencedColumns: ["form_version_id"]
          },
          {
            foreignKeyName: "inspection_submissions_trip_id_fkey"
            columns: ["trip_id"]
            isOneToOne: false
            referencedRelation: "trips"
            referencedColumns: ["trip_id"]
          },
          {
            foreignKeyName: "inspection_submissions_vehicle_number_fkey"
            columns: ["vehicle_number"]
            isOneToOne: false
            referencedRelation: "vehicles"
            referencedColumns: ["vehicle_number"]
          },
        ]
      }
      inspection_tags: {
        Row: {
          created_at: string
          created_by: string | null
          description: string | null
          is_active: boolean
          tag_name: string
          tag_value: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          is_active?: boolean
          tag_name: string
          tag_value: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          is_active?: boolean
          tag_name?: string
          tag_value?: string
        }
        Relationships: [
          {
            foreignKeyName: "inspection_tags_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "ops_team"
            referencedColumns: ["id"]
          },
        ]
      }
      inspection_workflow_actions: {
        Row: {
          action_config: Json | null
          action_id: string
          action_order: number
          action_type: Database["public"]["Enums"]["inspection_workflow_action_type_enum"]
          workflow_id: string
        }
        Insert: {
          action_config?: Json | null
          action_id?: string
          action_order?: number
          action_type: Database["public"]["Enums"]["inspection_workflow_action_type_enum"]
          workflow_id: string
        }
        Update: {
          action_config?: Json | null
          action_id?: string
          action_order?: number
          action_type?: Database["public"]["Enums"]["inspection_workflow_action_type_enum"]
          workflow_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "inspection_workflow_actions_workflow_id_fkey"
            columns: ["workflow_id"]
            isOneToOne: false
            referencedRelation: "inspection_workflows"
            referencedColumns: ["workflow_id"]
          },
        ]
      }
      inspection_workflows: {
        Row: {
          created_at: string
          created_by: string | null
          description: string | null
          form_version_id: string
          is_active: boolean
          trigger_config: Json | null
          trigger_type: Database["public"]["Enums"]["inspection_workflow_trigger_type_enum"]
          workflow_id: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          form_version_id: string
          is_active?: boolean
          trigger_config?: Json | null
          trigger_type: Database["public"]["Enums"]["inspection_workflow_trigger_type_enum"]
          workflow_id?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          form_version_id?: string
          is_active?: boolean
          trigger_config?: Json | null
          trigger_type?: Database["public"]["Enums"]["inspection_workflow_trigger_type_enum"]
          workflow_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "inspection_workflows_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "ops_team"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inspection_workflows_form_version_id_fkey"
            columns: ["form_version_id"]
            isOneToOne: false
            referencedRelation: "inspection_forms"
            referencedColumns: ["form_version_id"]
          },
        ]
      }
      issue_categories: {
        Row: {
          default_priority_id: string | null
          id: string
          name: string
          requires_odometer: boolean
        }
        Insert: {
          default_priority_id?: string | null
          id?: string
          name: string
          requires_odometer?: boolean
        }
        Update: {
          default_priority_id?: string | null
          id?: string
          name?: string
          requires_odometer?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "issue_categories_default_priority_id_fkey"
            columns: ["default_priority_id"]
            isOneToOne: false
            referencedRelation: "issue_priorities"
            referencedColumns: ["id"]
          },
        ]
      }
      issue_comments: {
        Row: {
          comment_text: string
          commenter_staff_id: string
          commenter_staff_type: Database["public"]["Enums"]["trip_staff_type_enum"]
          created_at: string
          id: string
          issue_id: string
        }
        Insert: {
          comment_text: string
          commenter_staff_id: string
          commenter_staff_type: Database["public"]["Enums"]["trip_staff_type_enum"]
          created_at?: string
          id?: string
          issue_id: string
        }
        Update: {
          comment_text?: string
          commenter_staff_id?: string
          commenter_staff_type?: Database["public"]["Enums"]["trip_staff_type_enum"]
          created_at?: string
          id?: string
          issue_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "issue_comments_issue_id_fkey"
            columns: ["issue_id"]
            isOneToOne: false
            referencedRelation: "issues"
            referencedColumns: ["id"]
          },
        ]
      }
      issue_priorities: {
        Row: {
          color_hex: string | null
          description: string | null
          id: string
          name: string
          position: number
        }
        Insert: {
          color_hex?: string | null
          description?: string | null
          id?: string
          name: string
          position: number
        }
        Update: {
          color_hex?: string | null
          description?: string | null
          id?: string
          name?: string
          position?: number
        }
        Relationships: []
      }
      issues: {
        Row: {
          assignee_id: string | null
          attached_media: string[] | null
          category_id: string | null
          closed_at: string | null
          closed_by_id: string | null
          closing_remarks: string | null
          due_date: string | null
          id: string
          issue_number: number
          odometer_at_creation: number | null
          odometer_at_resolution: number | null
          priority_id: string | null
          reopened_at: string | null
          reopened_by_id: string | null
          reported_at: string
          reported_by_staff_id: string
          reported_by_staff_type: Database["public"]["Enums"]["trip_staff_type_enum"]
          resolved_at: string | null
          resolved_by_id: string | null
          source: Database["public"]["Enums"]["issue_source_enum"]
          source_item_id: string | null
          source_submission_id: string | null
          status: Database["public"]["Enums"]["issue_status_enum"]
          summary: string
          vehicle_number: string
          work_order_id: string | null
        }
        Insert: {
          assignee_id?: string | null
          attached_media?: string[] | null
          category_id?: string | null
          closed_at?: string | null
          closed_by_id?: string | null
          closing_remarks?: string | null
          due_date?: string | null
          id?: string
          issue_number?: number
          odometer_at_creation?: number | null
          odometer_at_resolution?: number | null
          priority_id?: string | null
          reopened_at?: string | null
          reopened_by_id?: string | null
          reported_at?: string
          reported_by_staff_id: string
          reported_by_staff_type?: Database["public"]["Enums"]["trip_staff_type_enum"]
          resolved_at?: string | null
          resolved_by_id?: string | null
          source: Database["public"]["Enums"]["issue_source_enum"]
          source_item_id?: string | null
          source_submission_id?: string | null
          status?: Database["public"]["Enums"]["issue_status_enum"]
          summary: string
          vehicle_number: string
          work_order_id?: string | null
        }
        Update: {
          assignee_id?: string | null
          attached_media?: string[] | null
          category_id?: string | null
          closed_at?: string | null
          closed_by_id?: string | null
          closing_remarks?: string | null
          due_date?: string | null
          id?: string
          issue_number?: number
          odometer_at_creation?: number | null
          odometer_at_resolution?: number | null
          priority_id?: string | null
          reopened_at?: string | null
          reopened_by_id?: string | null
          reported_at?: string
          reported_by_staff_id?: string
          reported_by_staff_type?: Database["public"]["Enums"]["trip_staff_type_enum"]
          resolved_at?: string | null
          resolved_by_id?: string | null
          source?: Database["public"]["Enums"]["issue_source_enum"]
          source_item_id?: string | null
          source_submission_id?: string | null
          status?: Database["public"]["Enums"]["issue_status_enum"]
          summary?: string
          vehicle_number?: string
          work_order_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "issues_assignee_id_fkey"
            columns: ["assignee_id"]
            isOneToOne: false
            referencedRelation: "ops_team"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "issues_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "issue_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "issues_closed_by_id_fkey"
            columns: ["closed_by_id"]
            isOneToOne: false
            referencedRelation: "ops_team"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "issues_priority_id_fkey"
            columns: ["priority_id"]
            isOneToOne: false
            referencedRelation: "issue_priorities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "issues_reopened_by_id_fkey"
            columns: ["reopened_by_id"]
            isOneToOne: false
            referencedRelation: "ops_team"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "issues_resolved_by_id_fkey"
            columns: ["resolved_by_id"]
            isOneToOne: false
            referencedRelation: "ops_team"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "issues_source_item_id_fkey"
            columns: ["source_item_id"]
            isOneToOne: false
            referencedRelation: "inspection_form_items"
            referencedColumns: ["item_id"]
          },
          {
            foreignKeyName: "issues_source_submission_id_fkey"
            columns: ["source_submission_id"]
            isOneToOne: false
            referencedRelation: "inspection_submissions"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "issues_vehicle_number_fkey"
            columns: ["vehicle_number"]
            isOneToOne: false
            referencedRelation: "vehicles"
            referencedColumns: ["vehicle_number"]
          },
          {
            foreignKeyName: "issues_vehicle_number_fkey_new"
            columns: ["vehicle_number"]
            isOneToOne: false
            referencedRelation: "vehicles"
            referencedColumns: ["vehicle_number"]
          },
        ]
      }
      odometer_readings: {
        Row: {
          created_at: string
          date_entered: string
          fuel_entry_id: string | null
          id: string
          inspection_submission_id: string | null
          odometer_reading: number
          source: Database["public"]["Enums"]["odometer_source_enum"]
          vehicle_number: string
        }
        Insert: {
          created_at?: string
          date_entered?: string
          fuel_entry_id?: string | null
          id?: string
          inspection_submission_id?: string | null
          odometer_reading: number
          source: Database["public"]["Enums"]["odometer_source_enum"]
          vehicle_number: string
        }
        Update: {
          created_at?: string
          date_entered?: string
          fuel_entry_id?: string | null
          id?: string
          inspection_submission_id?: string | null
          odometer_reading?: number
          source?: Database["public"]["Enums"]["odometer_source_enum"]
          vehicle_number?: string
        }
        Relationships: [
          {
            foreignKeyName: "odometer_readings_fuel_entry_id_fkey"
            columns: ["fuel_entry_id"]
            isOneToOne: false
            referencedRelation: "fuel_entries"
            referencedColumns: ["entry_id"]
          },
          {
            foreignKeyName: "odometer_readings_inspection_submission_id_fkey"
            columns: ["inspection_submission_id"]
            isOneToOne: false
            referencedRelation: "inspection_submissions"
            referencedColumns: ["submission_id"]
          },
          {
            foreignKeyName: "odometer_readings_vehicle_number_fkey"
            columns: ["vehicle_number"]
            isOneToOne: false
            referencedRelation: "vehicles"
            referencedColumns: ["vehicle_number"]
          },
        ]
      }
      ops_team: {
        Row: {
          created_at: string | null
          email: string
          id: string
          name: string
          parking_location_id: string | null
          phone_number: string
          role: Database["public"]["Enums"]["ops_role"]
          user_id: string | null
        }
        Insert: {
          created_at?: string | null
          email: string
          id: string
          name: string
          parking_location_id?: string | null
          phone_number: string
          role?: Database["public"]["Enums"]["ops_role"]
          user_id?: string | null
        }
        Update: {
          created_at?: string | null
          email?: string
          id?: string
          name?: string
          parking_location_id?: string | null
          phone_number?: string
          role?: Database["public"]["Enums"]["ops_role"]
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_parking_location"
            columns: ["parking_location_id"]
            isOneToOne: false
            referencedRelation: "parking_locations"
            referencedColumns: ["parking_id"]
          },
        ]
      }
      page_views: {
        Row: {
          id: number
          page_name: string
          user_name: string | null
          viewed_at: string | null
        }
        Insert: {
          id?: number
          page_name: string
          user_name?: string | null
          viewed_at?: string | null
        }
        Update: {
          id?: number
          page_name?: string
          user_name?: string | null
          viewed_at?: string | null
        }
        Relationships: []
      }
      parking_locations: {
        Row: {
          city: Database["public"]["Enums"]["city_enum"]
          created_at: string | null
          lat: number | null
          long: number | null
          parking_fee_per_day: number | null
          parking_id: string
          parking_name: string
        }
        Insert: {
          city: Database["public"]["Enums"]["city_enum"]
          created_at?: string | null
          lat?: number | null
          long?: number | null
          parking_fee_per_day?: number | null
          parking_id: string
          parking_name: string
        }
        Update: {
          city?: Database["public"]["Enums"]["city_enum"]
          created_at?: string | null
          lat?: number | null
          long?: number | null
          parking_fee_per_day?: number | null
          parking_id?: string
          parking_name?: string
        }
        Relationships: []
      }
      redbus_ratings: {
        Row: {
          created_at: string
          id: string
          number_of_ratings: number
          rating: number
          rating_date: string
          service_id: string
          srp: number | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          number_of_ratings: number
          rating: number
          rating_date: string
          service_id: string
          srp?: number | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          number_of_ratings?: number
          rating?: number
          rating_date?: string
          service_id?: string
          srp?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "redbus_ratings_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["service_id"]
          },
        ]
      }
      schedule_stops: {
        Row: {
          address: string | null
          city: string | null
          departure_time: string | null
          id: string
          is_boarding: boolean | null
          is_dropping: boolean | null
          latitude: number | null
          longitude: number | null
          point_name: string
          point_type: string | null
          schedule_id: string
          sequence_order: number
        }
        Insert: {
          address?: string | null
          city?: string | null
          departure_time?: string | null
          id?: string
          is_boarding?: boolean | null
          is_dropping?: boolean | null
          latitude?: number | null
          longitude?: number | null
          point_name: string
          point_type?: string | null
          schedule_id: string
          sequence_order: number
        }
        Update: {
          address?: string | null
          city?: string | null
          departure_time?: string | null
          id?: string
          is_boarding?: boolean | null
          is_dropping?: boolean | null
          latitude?: number | null
          longitude?: number | null
          point_name?: string
          point_type?: string | null
          schedule_id?: string
          sequence_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "schedule_stops_schedule_id_fkey"
            columns: ["schedule_id"]
            isOneToOne: false
            referencedRelation: "service_schedules"
            referencedColumns: ["id"]
          },
        ]
      }
      service_mg_versions: {
        Row: {
          created_at: string
          created_by: string | null
          effective_end_date: string | null
          effective_start_date: string
          fuel_mileage: number | null
          id: string
          mg_data: Json
          no_of_seats: number
          service_id: string
          status: Database["public"]["Enums"]["mg_version_status_enum"]
          total_kms: number | null
          total_mg_cost: number | null
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          effective_end_date?: string | null
          effective_start_date: string
          fuel_mileage?: number | null
          id?: string
          mg_data: Json
          no_of_seats: number
          service_id: string
          status?: Database["public"]["Enums"]["mg_version_status_enum"]
          total_kms?: number | null
          total_mg_cost?: number | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          effective_end_date?: string | null
          effective_start_date?: string
          fuel_mileage?: number | null
          id?: string
          mg_data?: Json
          no_of_seats?: number
          service_id?: string
          status?: Database["public"]["Enums"]["mg_version_status_enum"]
          total_kms?: number | null
          total_mg_cost?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "service_mg_versions_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "ops_team"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_mg_versions_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["service_id"]
          },
        ]
      }
      service_schedules: {
        Row: {
          effective_end_date: string | null
          effective_start_date: string
          id: string
          service_id: string
          status: string
          version: number
        }
        Insert: {
          effective_end_date?: string | null
          effective_start_date: string
          id?: string
          service_id: string
          status?: string
          version: number
        }
        Update: {
          effective_end_date?: string | null
          effective_start_date?: string
          id?: string
          service_id?: string
          status?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "service_schedules_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["service_id"]
          },
        ]
      }
      services: {
        Row: {
          count_of_ratings: number | null
          created_at: string | null
          destination_city: string
          destination_city_id: string | null
          max_drivers: number
          max_helpers: number | null
          no_of_seats: number | null
          pair_service_id: string | null
          parking_location_id: string | null
          redbus_avg_rating: number | null
          redbus_from_city_id: number | null
          redbus_route_id: string | null
          redbus_srp: number | null
          redbus_to_city_id: number | null
          rule_id: string | null
          scheduled_distance_gps: number | null
          scheduled_distance_odometer: number | null
          service_id: string
          service_name: string
          source_city: string
          source_city_id: string | null
          status: Database["public"]["Enums"]["service_status_enum"]
        }
        Insert: {
          count_of_ratings?: number | null
          created_at?: string | null
          destination_city: string
          destination_city_id?: string | null
          max_drivers?: number
          max_helpers?: number | null
          no_of_seats?: number | null
          pair_service_id?: string | null
          parking_location_id?: string | null
          redbus_avg_rating?: number | null
          redbus_from_city_id?: number | null
          redbus_route_id?: string | null
          redbus_srp?: number | null
          redbus_to_city_id?: number | null
          rule_id?: string | null
          scheduled_distance_gps?: number | null
          scheduled_distance_odometer?: number | null
          service_id: string
          service_name: string
          source_city: string
          source_city_id?: string | null
          status?: Database["public"]["Enums"]["service_status_enum"]
        }
        Update: {
          count_of_ratings?: number | null
          created_at?: string | null
          destination_city?: string
          destination_city_id?: string | null
          max_drivers?: number
          max_helpers?: number | null
          no_of_seats?: number | null
          pair_service_id?: string | null
          parking_location_id?: string | null
          redbus_avg_rating?: number | null
          redbus_from_city_id?: number | null
          redbus_route_id?: string | null
          redbus_srp?: number | null
          redbus_to_city_id?: number | null
          rule_id?: string | null
          scheduled_distance_gps?: number | null
          scheduled_distance_odometer?: number | null
          service_id?: string
          service_name?: string
          source_city?: string
          source_city_id?: string | null
          status?: Database["public"]["Enums"]["service_status_enum"]
        }
        Relationships: [
          {
            foreignKeyName: "services_parking_location_id_fkey"
            columns: ["parking_location_id"]
            isOneToOne: false
            referencedRelation: "parking_locations"
            referencedColumns: ["parking_id"]
          },
          {
            foreignKeyName: "services_rule_id_fkey"
            columns: ["rule_id"]
            isOneToOne: false
            referencedRelation: "inspection_scheduling_rules"
            referencedColumns: ["rule_id"]
          },
        ]
      }
      trip_events: {
        Row: {
          created_by_admin_id: string | null
          event_timestamp: string
          event_type: Database["public"]["Enums"]["trip_event_type_enum"]
          id: string
          notes: string | null
          payment_decision: Database["public"]["Enums"]["dpay_payment_decision_enum"]
          reason: string
          trip_id: string
        }
        Insert: {
          created_by_admin_id?: string | null
          event_timestamp?: string
          event_type: Database["public"]["Enums"]["trip_event_type_enum"]
          id?: string
          notes?: string | null
          payment_decision: Database["public"]["Enums"]["dpay_payment_decision_enum"]
          reason: string
          trip_id: string
        }
        Update: {
          created_by_admin_id?: string | null
          event_timestamp?: string
          event_type?: Database["public"]["Enums"]["trip_event_type_enum"]
          id?: string
          notes?: string | null
          payment_decision?: Database["public"]["Enums"]["dpay_payment_decision_enum"]
          reason?: string
          trip_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "trip_events_created_by_admin_id_fkey"
            columns: ["created_by_admin_id"]
            isOneToOne: false
            referencedRelation: "ops_team"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trip_events_trip_id_fkey"
            columns: ["trip_id"]
            isOneToOne: false
            referencedRelation: "trips"
            referencedColumns: ["trip_id"]
          },
        ]
      }
      trip_staff_assignments: {
        Row: {
          slot_number: number
          staff_id: string
          staff_type: Database["public"]["Enums"]["trip_staff_type_enum"]
          trip_id: string
        }
        Insert: {
          slot_number?: number
          staff_id: string
          staff_type: Database["public"]["Enums"]["trip_staff_type_enum"]
          trip_id: string
        }
        Update: {
          slot_number?: number
          staff_id?: string
          staff_type?: Database["public"]["Enums"]["trip_staff_type_enum"]
          trip_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "trip_drivers_trip_id_fkey"
            columns: ["trip_id"]
            isOneToOne: false
            referencedRelation: "trips"
            referencedColumns: ["trip_id"]
          },
        ]
      }
      trip_stop_events: {
        Row: {
          actual_time: string | null
          address: string | null
          city: string | null
          id: string
          latitude: number | null
          longitude: number | null
          point_name: string
          point_type: Database["public"]["Enums"]["trip_point_type_enum"] | null
          punctuality_status: Database["public"]["Enums"]["punctuality_status_enum"]
          scheduled_time: string | null
          sequence_order: number
          trip_id: string
        }
        Insert: {
          actual_time?: string | null
          address?: string | null
          city?: string | null
          id?: string
          latitude?: number | null
          longitude?: number | null
          point_name: string
          point_type?:
            | Database["public"]["Enums"]["trip_point_type_enum"]
            | null
          punctuality_status?: Database["public"]["Enums"]["punctuality_status_enum"]
          scheduled_time?: string | null
          sequence_order: number
          trip_id: string
        }
        Update: {
          actual_time?: string | null
          address?: string | null
          city?: string | null
          id?: string
          latitude?: number | null
          longitude?: number | null
          point_name?: string
          point_type?:
            | Database["public"]["Enums"]["trip_point_type_enum"]
            | null
          punctuality_status?: Database["public"]["Enums"]["punctuality_status_enum"]
          scheduled_time?: string | null
          sequence_order?: number
          trip_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "trip_stop_events_trip_id_fkey"
            columns: ["trip_id"]
            isOneToOne: false
            referencedRelation: "trips"
            referencedColumns: ["trip_id"]
          },
        ]
      }
      trips: {
        Row: {
          arrival_datetime: string | null
          calculated_mileage: number | null
          created_at: string | null
          departure_datetime: string
          end_odometer: number | null
          pre_trip_inspection_completed: boolean | null
          processing_fuel_entry_id: string | null
          seats_booked: number | null
          service_id: string
          start_odometer: number | null
          total_revenue: number | null
          trip_id: string
          trip_status: Database["public"]["Enums"]["trip_status_enum"]
          vehicle_number: string | null
        }
        Insert: {
          arrival_datetime?: string | null
          calculated_mileage?: number | null
          created_at?: string | null
          departure_datetime: string
          end_odometer?: number | null
          pre_trip_inspection_completed?: boolean | null
          processing_fuel_entry_id?: string | null
          seats_booked?: number | null
          service_id: string
          start_odometer?: number | null
          total_revenue?: number | null
          trip_id: string
          trip_status?: Database["public"]["Enums"]["trip_status_enum"]
          vehicle_number?: string | null
        }
        Update: {
          arrival_datetime?: string | null
          calculated_mileage?: number | null
          created_at?: string | null
          departure_datetime?: string
          end_odometer?: number | null
          pre_trip_inspection_completed?: boolean | null
          processing_fuel_entry_id?: string | null
          seats_booked?: number | null
          service_id?: string
          start_odometer?: number | null
          total_revenue?: number | null
          trip_id?: string
          trip_status?: Database["public"]["Enums"]["trip_status_enum"]
          vehicle_number?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "trips_processing_fuel_entry_id_fkey"
            columns: ["processing_fuel_entry_id"]
            isOneToOne: false
            referencedRelation: "fuel_entries"
            referencedColumns: ["entry_id"]
          },
          {
            foreignKeyName: "trips_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["service_id"]
          },
          {
            foreignKeyName: "trips_vehicle_number_fkey"
            columns: ["vehicle_number"]
            isOneToOne: false
            referencedRelation: "vehicles"
            referencedColumns: ["vehicle_number"]
          },
        ]
      }
      vehicle_documents: {
        Row: {
          assigned_to: string | null
          document_number: string | null
          document_type: Database["public"]["Enums"]["document_name_enum"]
          expiry_date: string | null
          file_url: string | null
          id: string
          issue_date: string | null
          remarks: string | null
          renewal_cost: number | null
          status: Database["public"]["Enums"]["document_status_enum_new"]
          vehicle_number: string
          vendor_name: string | null
        }
        Insert: {
          assigned_to?: string | null
          document_number?: string | null
          document_type: Database["public"]["Enums"]["document_name_enum"]
          expiry_date?: string | null
          file_url?: string | null
          id?: string
          issue_date?: string | null
          remarks?: string | null
          renewal_cost?: number | null
          status?: Database["public"]["Enums"]["document_status_enum_new"]
          vehicle_number: string
          vendor_name?: string | null
        }
        Update: {
          assigned_to?: string | null
          document_number?: string | null
          document_type?: Database["public"]["Enums"]["document_name_enum"]
          expiry_date?: string | null
          file_url?: string | null
          id?: string
          issue_date?: string | null
          remarks?: string | null
          renewal_cost?: number | null
          status?: Database["public"]["Enums"]["document_status_enum_new"]
          vehicle_number?: string
          vendor_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "vehicle_documents_assigned_to_fkey"
            columns: ["assigned_to"]
            isOneToOne: false
            referencedRelation: "ops_team"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vehicle_documents_document_type_fkey"
            columns: ["document_type"]
            isOneToOne: false
            referencedRelation: "document_types"
            referencedColumns: ["name"]
          },
          {
            foreignKeyName: "vehicle_documents_vehicle_number_fkey"
            columns: ["vehicle_number"]
            isOneToOne: false
            referencedRelation: "vehicles"
            referencedColumns: ["vehicle_number"]
          },
        ]
      }
      vehicles: {
        Row: {
          body_type: Database["public"]["Enums"]["body_type_enum"]
          chassis_number: string
          created_at: string | null
          current_odometer: number
          engine_number: string | null
          fleet_manager_id: string | null
          fuel_card_number: string | null
          fuel_tank_capacity: number | null
          gps_id: string | null
          inspection_tags: string[] | null
          make_model: Database["public"]["Enums"]["make_model_enum"]
          owner_name: string | null
          ownership: Database["public"]["Enums"]["ownership_type"]
          parking_location_id: string | null
          product_type: Database["public"]["Enums"]["product_type_enum"]
          registration_date: string | null
          seat_capacity: number | null
          status: Database["public"]["Enums"]["vehicle_status"]
          type: Database["public"]["Enums"]["vehicle_type"]
          vehicle_number: string
        }
        Insert: {
          body_type: Database["public"]["Enums"]["body_type_enum"]
          chassis_number: string
          created_at?: string | null
          current_odometer: number
          engine_number?: string | null
          fleet_manager_id?: string | null
          fuel_card_number?: string | null
          fuel_tank_capacity?: number | null
          gps_id?: string | null
          inspection_tags?: string[] | null
          make_model: Database["public"]["Enums"]["make_model_enum"]
          owner_name?: string | null
          ownership: Database["public"]["Enums"]["ownership_type"]
          parking_location_id?: string | null
          product_type: Database["public"]["Enums"]["product_type_enum"]
          registration_date?: string | null
          seat_capacity?: number | null
          status: Database["public"]["Enums"]["vehicle_status"]
          type: Database["public"]["Enums"]["vehicle_type"]
          vehicle_number: string
        }
        Update: {
          body_type?: Database["public"]["Enums"]["body_type_enum"]
          chassis_number?: string
          created_at?: string | null
          current_odometer?: number
          engine_number?: string | null
          fleet_manager_id?: string | null
          fuel_card_number?: string | null
          fuel_tank_capacity?: number | null
          gps_id?: string | null
          inspection_tags?: string[] | null
          make_model?: Database["public"]["Enums"]["make_model_enum"]
          owner_name?: string | null
          ownership?: Database["public"]["Enums"]["ownership_type"]
          parking_location_id?: string | null
          product_type?: Database["public"]["Enums"]["product_type_enum"]
          registration_date?: string | null
          seat_capacity?: number | null
          status?: Database["public"]["Enums"]["vehicle_status"]
          type?: Database["public"]["Enums"]["vehicle_type"]
          vehicle_number?: string
        }
        Relationships: [
          {
            foreignKeyName: "vehicles_fleet_manager_id_fkey"
            columns: ["fleet_manager_id"]
            isOneToOne: false
            referencedRelation: "ops_team"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vehicles_parking_location_id_fkey"
            columns: ["parking_location_id"]
            isOneToOne: false
            referencedRelation: "parking_locations"
            referencedColumns: ["parking_id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      assign_trip_inspections: {
        Args: {
          p_service_id: string
          p_trip_id: string
          p_vehicle_number: string
        }
        Returns: Json
      }
      bulk_update_daily_trips: { Args: { updates_data: Json }; Returns: string }
      calculate_staff_payments: {
        Args: {
          p_service_id: string
          p_staff_assignments: Json
          p_trip_id: string
        }
        Returns: Json
      }
      call_fetch_redbus_ratings: { Args: never; Returns: undefined }
      check_driver_limit: {
        Args: { p_date: string; p_driver_id: string }
        Returns: boolean
      }
      check_user_access: {
        Args: {
          resource_id?: string
          resource_type?: string
          user_uuid: string
        }
        Returns: boolean
      }
      check_workflow_trigger_new: {
        Args: { p_submission_id: string; p_workflow: Record<string, unknown> }
        Returns: boolean
      }
      create_driver_complaint_issues: {
        Args: { p_submission_id: string }
        Returns: Json
      }
      create_new_mg_version:
        | {
            Args: {
              p_new_mg_data: Json
              p_new_start_date: string
              p_no_of_seats: number
              p_service_id: string
            }
            Returns: string
          }
        | {
            Args: {
              p_new_mg_data: Json
              p_new_start_date: string
              p_service_id: string
            }
            Returns: string
          }
      create_new_schedule_version: {
        Args: {
          p_new_start_date: string
          p_new_stops: Json
          p_service_id: string
        }
        Returns: string
      }
      create_return_trips_for_date: {
        Args: { trip_date: string }
        Returns: string
      }
      delete_vehicle_document: { Args: { p_id: string }; Returns: boolean }
      determine_item_status: {
        Args: { p_item_id: string; p_item_type: string; p_result_value: Json }
        Returns: Database["public"]["Enums"]["inspection_item_result_status_enum"]
      }
      evaluate_inspection_results: {
        Args: { p_submission_id: string }
        Returns: undefined
      }
      execute_action_by_type: {
        Args: { p_action: Record<string, unknown>; p_submission_id: string }
        Returns: Json
      }
      execute_change_vehicle_status_action: {
        Args: { p_action_config: Json; p_vehicle_number: string }
        Returns: Json
      }
      execute_create_issue_action: {
        Args: { p_action_config: Json; p_submission: Record<string, unknown> }
        Returns: Json
      }
      execute_send_email_action: {
        Args: { p_action_config: Json; p_submission: Record<string, unknown> }
        Returns: Json
      }
      execute_workflow_actions: {
        Args: { p_form_version_id: string; p_submission_id: string }
        Returns: Json
      }
      finalize_settlement_batch: {
        Args: { settlement_plan: Json }
        Returns: string
      }
      fix_existing_transaction_dates: {
        Args: never
        Returns: {
          fixed_count: number
          sample_data: string
        }[]
      }
      get_app_enums: { Args: never; Returns: Json }
      get_document_statistics: {
        Args: never
        Returns: {
          active_documents: number
          expired_documents: number
          expiring_soon: number
          total_documents: number
          total_renewal_cost: number
        }[]
      }
      get_document_types: {
        Args: never
        Returns: {
          description: string
          is_renewable: boolean
          name: Database["public"]["Enums"]["document_name_enum"]
        }[]
      }
      get_driver_settlement_details: {
        Args: {
          driver_id_in: string
          end_date_in: string
          payout_type_in: Database["public"]["Enums"]["dpay_settlement_type_enum"]
          start_date_in: string
        }
        Returns: Json
      }
      get_fleet_utilization: {
        Args: { end_date: string; start_date: string; vehicle_ids: string[] }
        Returns: Json
      }
      get_my_role: { Args: never; Returns: string }
      get_next_issue_number: { Args: never; Returns: number }
      get_payout_data_for_review: {
        Args: {
          end_date_in: string
          payout_type_in: string
          staff_type_in: string
          start_date_in: string
        }
        Returns: Json
      }
      get_ratings_report: {
        Args: {
          p_end_date: string
          p_service_ids: string[]
          p_start_date: string
        }
        Returns: {
          rating_data: Json
          service_id: string
          service_name: string
        }[]
      }
      get_service_points: {
        Args: { service_id_param: string }
        Returns: {
          boarding_point: string
          departure_time: string
          is_van_pickup: boolean
        }[]
      }
      get_settlement_csv_data: {
        Args: { settlement_id_in: string }
        Returns: Json
      }
      get_settlement_summary: {
        Args: { settlement_id_in: string }
        Returns: Json
      }
      get_staff_settlement_breakdown: {
        Args: {
          settlement_id_in: string
          staff_id_in: string
          staff_type_in: Database["public"]["Enums"]["trip_staff_type_enum"]
        }
        Returns: Json
      }
      get_trips_for_ops_view:
        | {
            Args: { end_date_param: string; start_date_param: string }
            Returns: {
              arrival_datetime: string
              departure_datetime: string
              driver_names: string
              helper_names: string
              service_id: string
              service_name: string
              trip_id: string
              trip_status: Database["public"]["Enums"]["trip_status_enum"]
              vehicle_number: string
            }[]
          }
        | { Args: { target_date: string }; Returns: Json }
      get_trips_with_staff: {
        Args: { p_filters?: Json; p_limit?: number; p_offset?: number }
        Returns: Json
      }
      get_user_parking_location: {
        Args: { user_uuid: string }
        Returns: string
      }
      get_vehicle_documents: {
        Args: never
        Returns: {
          assigned_to: string
          document_number: string
          document_type: Database["public"]["Enums"]["document_name_enum"]
          expiry_date: string
          file_url: string
          id: string
          issue_date: string
          remarks: string
          renewal_cost: number
          status: Database["public"]["Enums"]["document_status_enum_new"]
          vehicle_number: string
          vendor_name: string
        }[]
      }
      get_vehicle_documents_filtered: {
        Args: {
          p_document_type?: Database["public"]["Enums"]["document_name_enum"]
          p_expiry_filter?: string
          p_status?: Database["public"]["Enums"]["document_status_enum_new"]
          p_vehicle_number?: string
        }
        Returns: {
          assigned_to: string
          days_until_expiry: number
          document_number: string
          document_type: Database["public"]["Enums"]["document_name_enum"]
          expiry_date: string
          file_url: string
          id: string
          issue_date: string
          remarks: string
          renewal_cost: number
          status: Database["public"]["Enums"]["document_status_enum_new"]
          vehicle_number: string
          vendor_name: string
        }[]
      }
      get_vehicles: {
        Args: never
        Returns: {
          body_type: Database["public"]["Enums"]["body_type_enum"]
          chassis_number: string
          created_at: string | null
          current_odometer: number
          engine_number: string | null
          fleet_manager_id: string | null
          fuel_card_number: string | null
          fuel_tank_capacity: number | null
          gps_id: string | null
          inspection_tags: string[] | null
          make_model: Database["public"]["Enums"]["make_model_enum"]
          owner_name: string | null
          ownership: Database["public"]["Enums"]["ownership_type"]
          parking_location_id: string | null
          product_type: Database["public"]["Enums"]["product_type_enum"]
          registration_date: string | null
          seat_capacity: number | null
          status: Database["public"]["Enums"]["vehicle_status"]
          type: Database["public"]["Enums"]["vehicle_type"]
          vehicle_number: string
        }[]
        SetofOptions: {
          from: "*"
          to: "vehicles"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      get_vehicles_list: {
        Args: never
        Returns: {
          vehicle_number: string
        }[]
      }
      insert_vehicle_document: {
        Args: {
          p_assigned_to?: string
          p_document_number?: string
          p_document_type: Database["public"]["Enums"]["document_name_enum"]
          p_expiry_date?: string
          p_file_url?: string
          p_issue_date?: string
          p_remarks?: string
          p_renewal_cost?: number
          p_status?: Database["public"]["Enums"]["document_status_enum_new"]
          p_vehicle_number: string
          p_vendor_name?: string
        }
        Returns: string
      }
      is_admin_or_fleet_manager: {
        Args: { user_uuid: string }
        Returns: boolean
      }
      log_debug: { Args: { message: string }; Returns: undefined }
      process_driver_complaints: {
        Args: { p_submission_id: string }
        Returns: undefined
      }
      process_fuel_cycle: { Args: { end_entry_id: string }; Returns: string }
      save_item_results: {
        Args: { p_item_results: Json; p_submission_id: string }
        Returns: undefined
      }
      save_odometer_from_submission: {
        Args: { p_submission_id: string }
        Returns: undefined
      }
      save_submission_records: {
        Args: {
          p_form_version_id: string
          p_submitted_at: string
          p_submitted_by: string
          p_trip_id?: string
          p_vehicle_number: string
        }
        Returns: string
      }
      save_submissions: {
        Args: {
          p_form_version_id: string
          p_item_results: Json
          p_submitted_at: string
          p_submitted_by: string
          p_trip_id?: string
          p_vehicle_number: string
        }
        Returns: Json
      }
      set_document_statuses: { Args: never; Returns: undefined }
      test_enum_values: { Args: never; Returns: Json }
      update_document_statuses: { Args: never; Returns: undefined }
      update_trip_simple: {
        Args: {
          p_trip_id: string
          p_trip_status?: string
          p_vehicle_number?: string
        }
        Returns: Json
      }
      update_vehicle_document: {
        Args: {
          p_assigned_to?: string
          p_document_number?: string
          p_document_type?: Database["public"]["Enums"]["document_name_enum"]
          p_expiry_date?: string
          p_file_url?: string
          p_id: string
          p_issue_date?: string
          p_remarks?: string
          p_renewal_cost?: number
          p_status?: Database["public"]["Enums"]["document_status_enum_new"]
          p_vehicle_number?: string
          p_vendor_name?: string
        }
        Returns: boolean
      }
      upsert_trip_with_related:
        | { Args: { trip_data: Json }; Returns: string }
        | {
            Args: { p_trip: Json; p_trip_drivers?: Json; p_trip_events?: Json }
            Returns: {
              arrival_datetime: string | null
              calculated_mileage: number | null
              created_at: string | null
              departure_datetime: string
              end_odometer: number | null
              pre_trip_inspection_completed: boolean | null
              processing_fuel_entry_id: string | null
              seats_booked: number | null
              service_id: string
              start_odometer: number | null
              total_revenue: number | null
              trip_id: string
              trip_status: Database["public"]["Enums"]["trip_status_enum"]
              vehicle_number: string | null
            }
            SetofOptions: {
              from: "*"
              to: "trips"
              isOneToOne: true
              isSetofReturn: false
            }
          }
      upsert_trip_with_staff: {
        Args: {
          p_trip: Json
          p_trip_events?: Json
          p_trip_staff_assignments?: Json
        }
        Returns: string
      }
    }
    Enums: {
      body_type_enum: "Prakash" | "MG" | "Tata Starbus"
      city_enum:
        | "Hyderabad"
        | "Bangalore"
        | "Tirupati"
        | "Pune"
        | "Nagpur"
        | "Guntur"
        | "Vijayawada"
        | "Eluru"
      document_name_enum:
        | "REGISTRATION_CERTIFICATE"
        | "FITNESS_CERTIFICATE"
        | "STATE_REGISTRATION"
        | "PERMIT"
        | "STATE_TAX"
        | "INSURANCE"
        | "AITP_AUTHORISATION"
        | "AITP_PERMIT"
        | "PUC"
        | "CHASSIS_PURCHASE_INVOICE"
        | "BODY_BUILDING_INVOICE"
        | "BODY_BUILDING_DOCUMENTS"
      document_status_enum:
        | "Pending"
        | "Active"
        | "Expiring_Soon"
        | "Expired"
        | "Archived"
        | "Expiring Soon"
      document_status_enum_new:
        | "Active"
        | "Expired"
        | "Expiring Soon"
        | "Pending"
        | "Archived"
      dpay_payment_decision_enum:
        | "NO_PAYMENT"
        | "ONLY_HALT_BATTA"
        | "FULL_PAYMENT"
      dpay_rule_status_enum: "Active" | "Inactive"
      dpay_settlement_status_enum: "Generated" | "Uploaded_To_Bank" | "Paid"
      dpay_settlement_type_enum: "Weekly_Batta" | "Monthly_Salary"
      dpay_transaction_status_enum: "Unsettled" | "Settled"
      dpay_transaction_type_enum:
        | "Batta_Earned"
        | "Salary_Earned"
        | "Added_Salary"
        | "Halt_Batta_Earned"
        | "Incentive"
        | "Advance_Given"
        | "Penalty_Deduction"
        | "Advance_Repayment"
        | "Penalty_Repayment"
      driver_payment_option_enum:
        | "BATTA_AND_SALARY"
        | "ONLY_BATTA"
        | "ONLY_SALARY"
      driver_status_enum: "Active" | "Fired" | "Inactive" | "Resigned"
      fuel_entry_status_enum: "Pending" | "Processed" | "Error"
      fuel_source_enum: "Nayara" | "HPCL" | "Others" | "INDIAN OIL JADCHERLA"
      helper_status_enum: "Active" | "Fired" | "Inactive" | "Resigned"
      inspection_form_item_type_enum:
        | "Pass/Fail"
        | "Text"
        | "Number"
        | "Dropdown"
        | "DateTime"
        | "Signature"
        | "Odometer"
        | "Percentage"
        | "Fraction"
        | "Photo"
        | "Complaints"
      inspection_form_status_enum: "Draft" | "Published" | "Archived"
      inspection_item_result_status_enum: "Pass" | "Fail" | "N/A"
      inspection_rule_type_enum: "trip-based" | "meter-based" | "time-based"
      inspection_submission_status_enum:
        | "Scheduled"
        | "In-Progress"
        | "Completed"
        | "Cancelled"
        | "Skipped"
      inspection_workflow_action_type_enum:
        | "InspectionChangeVehicleStatusAction"
        | "InspectionCreateIssueAction"
        | "InspectionSendEmailAction"
      inspection_workflow_trigger_type_enum:
        | "InspectionAnyItemFailedTrigger"
        | "InspectionFormSubmittedTrigger"
        | "InspectionAnyItemPassedTrigger"
      issue_source_enum: "Inspection" | "Manual_Entry"
      issue_status_enum:
        | "Open"
        | "In_Progress"
        | "Resolved"
        | "Closed"
        | "Reopened"
      make_model_enum: "Ashok Leyland" | "Bharat Benz" | "Tata 40S"
      mg_version_status_enum: "Active" | "Archived"
      odometer_source_enum: "Fuel_Entry" | "Inspection"
      ops_role: "Admin" | "Parking Incharge" | "Fleet Manager"
      ownership_type: "Owned" | "Leased"
      product_type_enum:
        | "Sleeper with Washroom (34)"
        | "Seater/Sleeper with Washroom (46)"
        | "Seater/Sleeper without Washroom (48)"
      punctuality_status_enum:
        | "Pending"
        | "On Time"
        | "Delayed"
        | "Early"
        | "Skipped"
      service_status_enum: "Active" | "Inactive"
      trip_breakdown_reason_enum: "ACCIDENT" | "MECHANICAL_FAILURE" | "OTHERS"
      trip_cancellation_reason_enum:
        | "CANCELLED_BY_INTRCITY"
        | "CANCELLED_BY_TWILIGHT_FOR_MAINTENANCE"
        | "CANCELLED_BY_TWILIGHT_FOR_PERSONAL_USE"
      trip_event_type_enum: "Cancellation" | "Breakdown"
      trip_point_type_enum:
        | "van_pickup"
        | "boarding_point"
        | "bio"
        | "rest"
        | "van_dropoff"
        | "dropping_point"
      trip_staff_type_enum: "Driver" | "Helper" | "OpsTeam"
      trip_status_enum:
        | "Scheduled"
        | "In-Progress"
        | "Completed"
        | "Cancelled"
        | "Breakdown"
      vehicle_status:
        | "Active"
        | "Maintenance"
        | "Docs Pending"
        | "Accident"
        | "Sold"
      vehicle_type: "Bus" | "Pickup Van"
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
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
      body_type_enum: ["Prakash", "MG", "Tata Starbus"],
      city_enum: [
        "Hyderabad",
        "Bangalore",
        "Tirupati",
        "Pune",
        "Nagpur",
        "Guntur",
        "Vijayawada",
        "Eluru",
      ],
      document_name_enum: [
        "REGISTRATION_CERTIFICATE",
        "FITNESS_CERTIFICATE",
        "STATE_REGISTRATION",
        "PERMIT",
        "STATE_TAX",
        "INSURANCE",
        "AITP_AUTHORISATION",
        "AITP_PERMIT",
        "PUC",
        "CHASSIS_PURCHASE_INVOICE",
        "BODY_BUILDING_INVOICE",
        "BODY_BUILDING_DOCUMENTS",
      ],
      document_status_enum: [
        "Pending",
        "Active",
        "Expiring_Soon",
        "Expired",
        "Archived",
        "Expiring Soon",
      ],
      document_status_enum_new: [
        "Active",
        "Expired",
        "Expiring Soon",
        "Pending",
        "Archived",
      ],
      dpay_payment_decision_enum: [
        "NO_PAYMENT",
        "ONLY_HALT_BATTA",
        "FULL_PAYMENT",
      ],
      dpay_rule_status_enum: ["Active", "Inactive"],
      dpay_settlement_status_enum: ["Generated", "Uploaded_To_Bank", "Paid"],
      dpay_settlement_type_enum: ["Weekly_Batta", "Monthly_Salary"],
      dpay_transaction_status_enum: ["Unsettled", "Settled"],
      dpay_transaction_type_enum: [
        "Batta_Earned",
        "Salary_Earned",
        "Added_Salary",
        "Halt_Batta_Earned",
        "Incentive",
        "Advance_Given",
        "Penalty_Deduction",
        "Advance_Repayment",
        "Penalty_Repayment",
      ],
      driver_payment_option_enum: [
        "BATTA_AND_SALARY",
        "ONLY_BATTA",
        "ONLY_SALARY",
      ],
      driver_status_enum: ["Active", "Fired", "Inactive", "Resigned"],
      fuel_entry_status_enum: ["Pending", "Processed", "Error"],
      fuel_source_enum: ["Nayara", "HPCL", "Others", "INDIAN OIL JADCHERLA"],
      helper_status_enum: ["Active", "Fired", "Inactive", "Resigned"],
      inspection_form_item_type_enum: [
        "Pass/Fail",
        "Text",
        "Number",
        "Dropdown",
        "DateTime",
        "Signature",
        "Odometer",
        "Percentage",
        "Fraction",
        "Photo",
        "Complaints",
      ],
      inspection_form_status_enum: ["Draft", "Published", "Archived"],
      inspection_item_result_status_enum: ["Pass", "Fail", "N/A"],
      inspection_rule_type_enum: ["trip-based", "meter-based", "time-based"],
      inspection_submission_status_enum: [
        "Scheduled",
        "In-Progress",
        "Completed",
        "Cancelled",
        "Skipped",
      ],
      inspection_workflow_action_type_enum: [
        "InspectionChangeVehicleStatusAction",
        "InspectionCreateIssueAction",
        "InspectionSendEmailAction",
      ],
      inspection_workflow_trigger_type_enum: [
        "InspectionAnyItemFailedTrigger",
        "InspectionFormSubmittedTrigger",
        "InspectionAnyItemPassedTrigger",
      ],
      issue_source_enum: ["Inspection", "Manual_Entry"],
      issue_status_enum: [
        "Open",
        "In_Progress",
        "Resolved",
        "Closed",
        "Reopened",
      ],
      make_model_enum: ["Ashok Leyland", "Bharat Benz", "Tata 40S"],
      mg_version_status_enum: ["Active", "Archived"],
      odometer_source_enum: ["Fuel_Entry", "Inspection"],
      ops_role: ["Admin", "Parking Incharge", "Fleet Manager"],
      ownership_type: ["Owned", "Leased"],
      product_type_enum: [
        "Sleeper with Washroom (34)",
        "Seater/Sleeper with Washroom (46)",
        "Seater/Sleeper without Washroom (48)",
      ],
      punctuality_status_enum: [
        "Pending",
        "On Time",
        "Delayed",
        "Early",
        "Skipped",
      ],
      service_status_enum: ["Active", "Inactive"],
      trip_breakdown_reason_enum: ["ACCIDENT", "MECHANICAL_FAILURE", "OTHERS"],
      trip_cancellation_reason_enum: [
        "CANCELLED_BY_INTRCITY",
        "CANCELLED_BY_TWILIGHT_FOR_MAINTENANCE",
        "CANCELLED_BY_TWILIGHT_FOR_PERSONAL_USE",
      ],
      trip_event_type_enum: ["Cancellation", "Breakdown"],
      trip_point_type_enum: [
        "van_pickup",
        "boarding_point",
        "bio",
        "rest",
        "van_dropoff",
        "dropping_point",
      ],
      trip_staff_type_enum: ["Driver", "Helper", "OpsTeam"],
      trip_status_enum: [
        "Scheduled",
        "In-Progress",
        "Completed",
        "Cancelled",
        "Breakdown",
      ],
      vehicle_status: [
        "Active",
        "Maintenance",
        "Docs Pending",
        "Accident",
        "Sold",
      ],
      vehicle_type: ["Bus", "Pickup Van"],
    },
  },
} as const
