export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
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
          name: Database["public"]["Enums"]["document_name_enum"]
          description: string
          is_renewable: boolean
        }
        Insert: {
          name: Database["public"]["Enums"]["document_name_enum"]
          description: string
          is_renewable?: boolean
        }
        Update: {
          name?: Database["public"]["Enums"]["document_name_enum"]
          description?: string
          is_renewable?: boolean
        }
        Relationships: []
      }
      vehicle_documents: {
        Row: {
          id: string
          vehicle_number: string
          document_type: Database["public"]["Enums"]["document_name_enum"]
          issue_date: string | null
          expiry_date: string | null
          document_number: string | null
          vendor_name: string | null
          renewal_cost: number | null
          assigned_to: string | null
          status: Database["public"]["Enums"]["document_status_enum"]
          file_url: string | null
          remarks: string | null
        }
        Insert: {
          id?: string
          vehicle_number: string
          document_type: Database["public"]["Enums"]["document_name_enum"]
          issue_date?: string | null
          expiry_date?: string | null
          document_number?: string | null
          vendor_name?: string | null
          renewal_cost?: number | null
          assigned_to?: string | null
          status?: Database["public"]["Enums"]["document_status_enum"]
          file_url?: string | null
          remarks?: string | null
        }
        Update: {
          id?: string
          vehicle_number?: string
          document_type?: Database["public"]["Enums"]["document_name_enum"]
          issue_date?: string | null
          expiry_date?: string | null
          document_number?: string | null
          vendor_name?: string | null
          renewal_cost?: number | null
          assigned_to?: string | null
          status?: Database["public"]["Enums"]["document_status_enum"]
          file_url?: string | null
          remarks?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "vehicle_documents_vehicle_number_fkey"
            columns: ["vehicle_number"]
            isOneToOne: false
            referencedRelation: "vehicles"
            referencedColumns: ["vehicle_number"]
          },
          {
            foreignKeyName: "vehicle_documents_document_type_fkey"
            columns: ["document_type"]
            isOneToOne: false
            referencedRelation: "document_types"
            referencedColumns: ["name"]
          },
          {
            foreignKeyName: "vehicle_documents_assigned_to_fkey"
            columns: ["assigned_to"]
            isOneToOne: false
            referencedRelation: "ops_team"
            referencedColumns: ["id"]
          }
        ]
      }
      dpay_cancellation_rules: {
        Row: {
          default_pays_halt_batta: boolean
          reason: Database["public"]["Enums"]["trip_cancellation_reason_enum"]
          ui_helper_text: string | null
        }
        Insert: {
          default_pays_halt_batta?: boolean
          reason: Database["public"]["Enums"]["trip_cancellation_reason_enum"]
          ui_helper_text?: string | null
        }
        Update: {
          default_pays_halt_batta?: boolean
          reason?: Database["public"]["Enums"]["trip_cancellation_reason_enum"]
          ui_helper_text?: string | null
        }
        Relationships: []
      }
      dpay_driver_rules: {
        Row: {
          description: string
          driver_id: string
          end_date: string | null
          extra_amount: number
          id: string
          service_ids: string[] | null
          start_date: string
          status: Database["public"]["Enums"]["dpay_rule_status_enum"]
        }
        Insert: {
          description: string
          driver_id: string
          end_date?: string | null
          extra_amount: number
          id?: string
          service_ids?: string[] | null
          start_date: string
          status?: Database["public"]["Enums"]["dpay_rule_status_enum"]
        }
        Update: {
          description?: string
          driver_id?: string
          end_date?: string | null
          extra_amount?: number
          id?: string
          service_ids?: string[] | null
          start_date?: string
          status?: Database["public"]["Enums"]["dpay_rule_status_enum"]
        }
        Relationships: [
          {
            foreignKeyName: "dpay_driver_rules_driver_id_fkey"
            columns: ["driver_id"]
            isOneToOne: false
            referencedRelation: "drivers"
            referencedColumns: ["driver_id"]
          },
        ]
      }
      dpay_route_rules: {
        Row: {
          batta_amount: number
          effective_from_date: string
          halt_batta_amount: number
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
          driver_id: string
          id: string
          net_amount_paid: number
          pair_key: string | null
          penalty_deducted: number | null
          settlement_id: string
        }
        Insert: {
          advance_deducted?: number | null
          driver_id: string
          id?: string
          net_amount_paid: number
          pair_key?: string | null
          penalty_deducted?: number | null
          settlement_id: string
        }
        Update: {
          advance_deducted?: number | null
          driver_id?: string
          id?: string
          net_amount_paid?: number
          pair_key?: string | null
          penalty_deducted?: number | null
          settlement_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "dpay_settlement_details_driver_id_fkey"
            columns: ["driver_id"]
            isOneToOne: false
            referencedRelation: "drivers"
            referencedColumns: ["driver_id"]
          },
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
          staff_type: Database["public"]["Enums"]["driver_status_enum"]
          status: Database["public"]["Enums"]["dpay_settlement_status_enum"]
          total_amount: number
        }
        Insert: {
          processed_by_admin_id?: string | null
          remarks?: string | null
          settlement_date?: string
          settlement_id?: string
          settlement_type: Database["public"]["Enums"]["dpay_settlement_type_enum"]
          staff_type: Database["public"]["Enums"]["driver_status_enum"]
          status?: Database["public"]["Enums"]["dpay_settlement_status_enum"]
          total_amount: number
        }
        Update: {
          processed_by_admin_id?: string | null
          remarks?: string | null
          settlement_date?: string
          settlement_id?: string
          settlement_type?: Database["public"]["Enums"]["dpay_settlement_type_enum"]
          staff_type?: Database["public"]["Enums"]["driver_status_enum"]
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
      dpay_transactions: {
        Row: {
          amount: number
          driver_id: string
          notes: string | null
          parent_transaction_id: string | null
          settlement_detail_id: string | null
          settlement_id: string | null
          status: Database["public"]["Enums"]["dpay_transaction_status_enum"]
          transaction_date: string
          transaction_id: string
          transaction_type: Database["public"]["Enums"]["dpay_transaction_type_enum"]
          trip_id: string | null
        }
        Insert: {
          amount: number
          driver_id: string
          notes?: string | null
          parent_transaction_id?: string | null
          settlement_detail_id?: string | null
          settlement_id?: string | null
          status?: Database["public"]["Enums"]["dpay_transaction_status_enum"]
          transaction_date?: string
          transaction_id?: string
          transaction_type: Database["public"]["Enums"]["dpay_transaction_type_enum"]
          trip_id?: string | null
        }
        Update: {
          amount?: number
          driver_id?: string
          notes?: string | null
          parent_transaction_id?: string | null
          settlement_detail_id?: string | null
          settlement_id?: string | null
          status?: Database["public"]["Enums"]["dpay_transaction_status_enum"]
          transaction_date?: string
          transaction_id?: string
          transaction_type?: Database["public"]["Enums"]["dpay_transaction_type_enum"]
          trip_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "dpay_transactions_driver_id_fkey"
            columns: ["driver_id"]
            isOneToOne: false
            referencedRelation: "drivers"
            referencedColumns: ["driver_id"]
          },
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
          is_full_tank: boolean
          liters_filled: number
          odometer_reading: number | null
          status: Database["public"]["Enums"]["fuel_entry_status_enum"]
          vehicle_number: string
        }
        Insert: {
          created_at?: string | null
          entry_datetime: string
          entry_id?: string
          is_full_tank?: boolean
          liters_filled: number
          odometer_reading?: number | null
          status?: Database["public"]["Enums"]["fuel_entry_status_enum"]
          vehicle_number: string
        }
        Update: {
          created_at?: string | null
          entry_datetime?: string
          entry_id?: string
          is_full_tank?: boolean
          liters_filled?: number
          odometer_reading?: number | null
          status?: Database["public"]["Enums"]["fuel_entry_status_enum"]
          vehicle_number?: string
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
      services: {
        Row: {
          count_of_ratings: number | null
          created_at: string | null
          destination_city: string
          destination_city_id: string | null
          max_drivers: number
          mg_data: Json | null
          no_of_seats: number | null
          pair_service_id: string | null
          redbus_avg_rating: number | null
          redbus_from_city_id: string | null
          redbus_route_id: string | null
          redbus_srp: number | null
          redbus_to_city_id: string | null
          scheduled_distance_gps: number | null
          scheduled_distance_odometer: number | null
          service_id: string
          service_name: string
          service_points: Json | null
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
          mg_data?: Json | null
          no_of_seats?: number | null
          pair_service_id?: string | null
          redbus_avg_rating?: number | null
          redbus_from_city_id?: string | null
          redbus_route_id?: string | null
          redbus_srp?: number | null
          redbus_to_city_id?: string | null
          scheduled_distance_gps?: number | null
          scheduled_distance_odometer?: number | null
          service_id: string
          service_name: string
          service_points?: Json | null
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
          mg_data?: Json | null
          no_of_seats?: number | null
          pair_service_id?: string | null
          redbus_avg_rating?: number | null
          redbus_from_city_id?: string | null
          redbus_route_id?: string | null
          redbus_srp?: number | null
          redbus_to_city_id?: string | null
          scheduled_distance_gps?: number | null
          scheduled_distance_odometer?: number | null
          service_id?: string
          service_name?: string
          service_points?: Json | null
          source_city?: string
          source_city_id?: string | null
          status?: Database["public"]["Enums"]["service_status_enum"]
        }
        Relationships: []
      }
      trip_drivers: {
        Row: {
          driver_id: string
          trip_id: string
        }
        Insert: {
          driver_id: string
          trip_id: string
        }
        Update: {
          driver_id?: string
          trip_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "trip_drivers_driver_id_fkey"
            columns: ["driver_id"]
            isOneToOne: false
            referencedRelation: "drivers"
            referencedColumns: ["driver_id"]
          },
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
          cancellation_payment_override: boolean | null
          cancellation_reason:
            | Database["public"]["Enums"]["trip_cancellation_reason_enum"]
            | null
          created_at: string | null
          departure_datetime: string
          end_odometer: number | null
          notes: string | null
          pre_trip_inspection_completed: boolean | null
          processing_fuel_entry_id: string | null
          seats_booked: number | null
          service_id: string
          start_odometer: number | null
          total_revenue: number | null
          trip_id: string
          trip_status: Database["public"]["Enums"]["trip_status_enum"]
          vehicle_number: string
        }
        Insert: {
          arrival_datetime?: string | null
          calculated_mileage?: number | null
          cancellation_payment_override?: boolean | null
          cancellation_reason?:
            | Database["public"]["Enums"]["trip_cancellation_reason_enum"]
            | null
          created_at?: string | null
          departure_datetime: string
          end_odometer?: number | null
          notes?: string | null
          pre_trip_inspection_completed?: boolean | null
          processing_fuel_entry_id?: string | null
          seats_booked?: number | null
          service_id: string
          start_odometer?: number | null
          total_revenue?: number | null
          trip_id: string
          trip_status?: Database["public"]["Enums"]["trip_status_enum"]
          vehicle_number: string
        }
        Update: {
          arrival_datetime?: string | null
          calculated_mileage?: number | null
          cancellation_payment_override?: boolean | null
          cancellation_reason?:
            | Database["public"]["Enums"]["trip_cancellation_reason_enum"]
            | null
          created_at?: string | null
          departure_datetime?: string
          end_odometer?: number | null
          notes?: string | null
          pre_trip_inspection_completed?: boolean | null
          processing_fuel_entry_id?: string | null
          seats_booked?: number | null
          service_id?: string
          start_odometer?: number | null
          total_revenue?: number | null
          trip_id?: string
          trip_status?: Database["public"]["Enums"]["trip_status_enum"]
          vehicle_number?: string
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
          make_model: Database["public"]["Enums"]["make_model_enum"]
          owner_name: string | null
          ownership: Database["public"]["Enums"]["ownership_type"]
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
          make_model: Database["public"]["Enums"]["make_model_enum"]
          owner_name?: string | null
          ownership: Database["public"]["Enums"]["ownership_type"]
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
          make_model?: Database["public"]["Enums"]["make_model_enum"]
          owner_name?: string | null
          ownership?: Database["public"]["Enums"]["ownership_type"]
          product_type?: Database["public"]["Enums"]["product_type_enum"]
          registration_date?: string | null
          seat_capacity?: number | null
          status?: Database["public"]["Enums"]["vehicle_status"]
          type?: Database["public"]["Enums"]["vehicle_type"]
          vehicle_number?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_fleet_manager"
            columns: ["fleet_manager_id"]
            isOneToOne: false
            referencedRelation: "ops_team"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      finalize_settlement_batch: {
        Args: { settlement_plan: Json }
        Returns: string
      }
      get_app_enums: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      get_driver_settlement_breakdown: {
        Args: { settlement_id_in: string; driver_id_in: string }
        Returns: Json
      }
      get_driver_settlement_details: {
        Args: {
          driver_id_in: string
          start_date_in: string
          end_date_in: string
          payout_type_in: Database["public"]["Enums"]["dpay_settlement_type_enum"]
        }
        Returns: Json
      }
      get_my_role: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      get_payout_data_for_review: {
        Args: {
          start_date_in: string
          end_date_in: string
          payout_type_in: Database["public"]["Enums"]["dpay_settlement_type_enum"]
        }
        Returns: Json
      }
      get_settlement_csv_data: {
        Args: { settlement_id_in: string }
        Returns: Json
      }
      get_settlement_summary: {
        Args: { settlement_id_in: string }
        Returns: Json
      }
      process_fuel_cycle: {
        Args: { end_entry_id: string }
        Returns: string
      }
    }
    Enums: {
      body_type_enum: "Prakash" | "MG" | "Tata Starbus"
      document_name_enum:
        | "REGISTRATION_CERTIFICATE"
        | "FITNESS_CERTIFICATE"
        | "STATE_REGISTRATION"
        | "PERMIT"
        | "STATE_TAX"
        | "INSURANCE"
        | "AITP_AUTHORIZATION"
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
      city_enum:
        | "Hyderabad"
        | "Bangalore"
        | "Tirupati"
        | "Pune"
        | "Nagpur"
        | "Guntur"
        | "Vijayawada"
        | "Eluru"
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
      driver_status_enum: "Active" | "On Leave" | "Inactive" | "Resigned"
      fuel_entry_status_enum: "Pending" | "Processed" | "Error"
      make_model_enum: "Ashok Leyland" | "Bharat Benz" | "Tata 40S"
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
      trip_cancellation_reason_enum:
        | "CANCELLED_BY_INTRCITY"
        | "CANCELLED_BY_TWILIGHT_FOR_MAINTENANCE"
        | "CANCELLED_BY_TWILIGHT_FOR_PERSONAL_USE"
      trip_point_type_enum:
        | "van_pickup"
        | "boarding_point"
        | "bio"
        | "rest"
        | "van_dropoff"
        | "dropping_point"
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
        | "Breakdown"
        | "Sold"
      vehicle_type: "Bus" | "Pickup Van"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DefaultSchema = Database[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof Database },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof Database
  }
    ? keyof (Database[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        Database[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof Database }
  ? (Database[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      Database[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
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
    | { schema: keyof Database },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof Database
  }
    ? keyof Database[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof Database }
  ? Database[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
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
    | { schema: keyof Database },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof Database
  }
    ? keyof Database[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof Database }
  ? Database[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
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
    | { schema: keyof Database },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof Database
  }
    ? keyof Database[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof Database }
  ? Database[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof Database },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof Database
  }
    ? keyof Database[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends { schema: keyof Database }
  ? Database[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      body_type_enum: ["Prakash", "MG", "Tata Starbus"],
      document_name_enum: [
        "REGISTRATION_CERTIFICATE",
        "FITNESS_CERTIFICATE",
        "STATE_REGISTRATION",
        "PERMIT",
        "STATE_TAX",
        "INSURANCE",
        "AITP_AUTHORIZATION",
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
      ],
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
      driver_status_enum: ["Active", "On Leave", "Inactive", "Resigned"],
      fuel_entry_status_enum: ["Pending", "Processed", "Error"],
      make_model_enum: ["Ashok Leyland", "Bharat Benz", "Tata 40S"],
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
      trip_cancellation_reason_enum: [
        "CANCELLED_BY_INTRCITY",
        "CANCELLED_BY_TWILIGHT_FOR_MAINTENANCE",
        "CANCELLED_BY_TWILIGHT_FOR_PERSONAL_USE",
      ],
      trip_point_type_enum: [
        "van_pickup",
        "boarding_point",
        "bio",
        "rest",
        "van_dropoff",
        "dropping_point",
      ],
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
        "Breakdown",
        "Sold",
      ],
      vehicle_type: ["Bus", "Pickup Van"],
    },
  },
} as const

export type UpsertTripPayload = {
  trip: {
    trip_id: string;
    service_id?: string;
    vehicle_number?: string;
    departure_datetime?: string;
    trip_status?: Database["public"]["Enums"]["trip_status_enum"];
    arrival_datetime?: string | null;
    start_odometer?: number | null;
    end_odometer?: number | null;
    seats_booked?: number | null;
    total_revenue?: number | null;
  };
  trip_drivers: Array<{ driver_id: string | null; slot_number?: number }>;
  trip_events: Array<{
    event_type: 'Cancellation' | 'Breakdown';
    reason: string;
    notes: string | null;
    payment_decision: 'NO_PAYMENT' | 'ONLY_HALT_BATTA' | 'FULL_PAYMENT';
    event_timestamp?: string;
    created_by_admin_id?: string | null;
  }>;
};