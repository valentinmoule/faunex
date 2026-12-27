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
    PostgrestVersion: "14.1"
  }
  public: {
    Tables: {
      advent_completion_rewards: {
        Row: {
          collection_id: string
          granted_at: string
          user_id: string
          xp: number
        }
        ComputedFields: never
        Insert: {
          collection_id: string
          granted_at?: string
          user_id: string
          xp: number
        }
        Update: {
          collection_id?: string
          granted_at?: string
          user_id?: string
          xp?: number
        }
        Relationships: []
      }
      advent_quiz_answers: {
        Row: {
          answer: number
          collection_id: string
          day: number
        }
        ComputedFields: never
        Insert: {
          answer: number
          collection_id: string
          day: number
        }
        Update: {
          answer?: number
          collection_id?: string
          day?: number
        }
        Relationships: []
      }
      advent_submissions: {
        Row: {
          approved_at: string | null
          approved_category: string | null
          capture_id: string
          claimed_at: string | null
          collection_id: string
          day: number
          id: string
          image_url: string
          submitted_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          approved_category?: string | null
          capture_id: string
          claimed_at?: string | null
          collection_id: string
          day: number
          id?: string
          image_url: string
          submitted_at?: string
          user_id: string
        }
        Update: {
          approved_at?: string | null
          approved_category?: string | null
          capture_id?: string
          claimed_at?: string | null
          collection_id?: string
          day?: number
          id?: string
          image_url?: string
          submitted_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "advent_submissions_collection_id_fkey"
            columns: ["collection_id"]
            isOneToOne: false
            referencedRelation: "themed_collections"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_analysis_attempts: {
        Row: {
          created_at: string
          id: string
          request_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          request_id?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          request_id?: string | null
          user_id?: string
        }
        Relationships: []
      }
      animal_departments: {
        Row: {
          animal_name: string
          created_at: string
          department_code: string
          taxon_id: string | null
        }
        ComputedFields: never
        Insert: {
          animal_name: string
          created_at?: string
          department_code: string
          taxon_id?: string | null
        }
        Update: {
          animal_name?: string
          created_at?: string
          department_code?: string
          taxon_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "animal_departments_taxon_id_fkey"
            columns: ["taxon_id"]
            isOneToOne: false
            referencedRelation: "taxa"
            referencedColumns: ["id"]
          },
        ]
      }
      animal_departments_backup_20260819: {
        Row: {
          animal_name: string | null
          created_at: string | null
          department_code: string | null
        }
        ComputedFields: never
        Insert: {
          animal_name?: string | null
          created_at?: string | null
          department_code?: string | null
        }
        Update: {
          animal_name?: string | null
          created_at?: string | null
          department_code?: string | null
        }
        Relationships: []
      }
      animal_merge_map: {
        Row: {
          created_at: string
          mode: string
          new_name: string
          old_name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          mode?: string
          new_name: string
          old_name: string
        }
        Update: {
          created_at?: string
          mode?: string
          new_name?: string
          old_name?: string
        }
        Relationships: []
      }
      animals: {
        Row: {
          category: string
          created_at: string
          gbif_observations: number | null
          gbif_observations_at: string | null
          id: string
          iucn_status: string | null
          name: string
          name_en: string | null
          observation_rarity: string | null
          rarity: string
          scientific_name: string | null
          species_number: number | null
          taxon_id: string | null
        }
        ComputedFields: never
        Insert: {
          category: string
          created_at?: string
          gbif_observations?: number | null
          gbif_observations_at?: string | null
          id?: string
          iucn_status?: string | null
          name: string
          name_en?: string | null
          observation_rarity?: string | null
          rarity?: string
          scientific_name?: string | null
          species_number?: number | null
          taxon_id?: string | null
        }
        Update: {
          category?: string
          created_at?: string
          gbif_observations?: number | null
          gbif_observations_at?: string | null
          id?: string
          iucn_status?: string | null
          name?: string
          name_en?: string | null
          observation_rarity?: string | null
          rarity?: string
          scientific_name?: string | null
          species_number?: number | null
          taxon_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "animals_taxon_id_fkey"
            columns: ["taxon_id"]
            isOneToOne: false
            referencedRelation: "taxa"
            referencedColumns: ["id"]
          },
        ]
      }
      animals_backup_20260819: {
        Row: {
          category: string | null
          created_at: string | null
          id: string | null
          name: string | null
          rarity: string | null
          scientific_name: string | null
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          created_at?: string | null
          id?: string | null
          name?: string | null
          rarity?: string | null
          scientific_name?: string | null
        }
        Update: {
          category?: string | null
          created_at?: string | null
          id?: string | null
          name?: string | null
          rarity?: string | null
          scientific_name?: string | null
        }
        Relationships: []
      }
      animals_phase7_backup_20260819: {
        Row: {
          category: string | null
          created_at: string | null
          id: string | null
          name: string | null
          rarity: string | null
          scientific_name: string | null
          taxon_id: string | null
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          created_at?: string | null
          id?: string | null
          name?: string | null
          rarity?: string | null
          scientific_name?: string | null
          taxon_id?: string | null
        }
        Update: {
          category?: string | null
          created_at?: string | null
          id?: string | null
          name?: string | null
          rarity?: string | null
          scientific_name?: string | null
          taxon_id?: string | null
        }
        Relationships: []
      }
      background_jobs: {
        Row: {
          consecutive_failures: number
          created_at: string
          job_key: string
          last_error: string | null
          last_run_at: string | null
          lease_until: string | null
          paused_reason: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          consecutive_failures?: number
          created_at?: string
          job_key: string
          last_error?: string | null
          last_run_at?: string | null
          lease_until?: string | null
          paused_reason?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          consecutive_failures?: number
          created_at?: string
          job_key?: string
          last_error?: string | null
          last_run_at?: string | null
          lease_until?: string | null
          paused_reason?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      cancellation_feedback: {
        Row: {
          comment: string | null
          created_at: string
          id: string
          reason: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          comment?: string | null
          created_at?: string
          id?: string
          reason: string
          user_id: string
        }
        Update: {
          comment?: string | null
          created_at?: string
          id?: string
          reason?: string
          user_id?: string
        }
        Relationships: []
      }
      capture_attempts: {
        Row: {
          created_at: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      capture_favorites: {
        Row: {
          capture_id: string
          created_at: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          capture_id: string
          created_at?: string
          id?: string
          user_id: string
        }
        Update: {
          capture_id?: string
          created_at?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "capture_favorites_capture_id_fkey"
            columns: ["capture_id"]
            isOneToOne: false
            referencedRelation: "captures"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "capture_favorites_capture_id_fkey"
            columns: ["capture_id"]
            isOneToOne: false
            referencedRelation: "ml_dataset_captures"
            referencedColumns: ["capture_id"]
          },
        ]
      }
      capture_validations: {
        Row: {
          animal_name: string
          capture_id: string | null
          consumed_at: string | null
          created_at: string
          expires_at: string
          id: string
          image_hash: string
          image_url: string | null
          revoked_at: string | null
          scientific_name: string | null
          source: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          animal_name: string
          capture_id?: string | null
          consumed_at?: string | null
          created_at?: string
          expires_at?: string
          id?: string
          image_hash: string
          image_url?: string | null
          revoked_at?: string | null
          scientific_name?: string | null
          source: string
          user_id: string
        }
        Update: {
          animal_name?: string
          capture_id?: string | null
          consumed_at?: string | null
          created_at?: string
          expires_at?: string
          id?: string
          image_hash?: string
          image_url?: string | null
          revoked_at?: string | null
          scientific_name?: string | null
          source?: string
          user_id?: string
        }
        Relationships: []
      }
      captures: {
        Row: {
          animal_name: string
          caption: string | null
          category: string | null
          comments_count: number
          conservation: string | null
          correction_name: string | null
          correction_note: string | null
          correction_requested_at: string | null
          correction_scientific_name: string | null
          created_at: string
          description: string | null
          diet: string | null
          economy_validation_id: string | null
          fun_fact: string | null
          habitat: string | null
          id: string
          image_url: string
          iucn_status: string | null
          latitude: number | null
          likes_count: number
          location: string | null
          longitude: number | null
          note: string | null
          observation_context: string | null
          rarity: string
          scientific_name: string | null
          shared: boolean
          status: string
          subject_bbox: Json | null
          taken_at: string | null
          taxon_id: string | null
          user_id: string
          xp_awarded: boolean
        }
        ComputedFields: never
        Insert: {
          animal_name: string
          caption?: string | null
          category?: string | null
          comments_count?: number
          conservation?: string | null
          correction_name?: string | null
          correction_note?: string | null
          correction_requested_at?: string | null
          correction_scientific_name?: string | null
          created_at?: string
          description?: string | null
          diet?: string | null
          economy_validation_id?: string | null
          fun_fact?: string | null
          habitat?: string | null
          id?: string
          image_url: string
          iucn_status?: string | null
          latitude?: number | null
          likes_count?: number
          location?: string | null
          longitude?: number | null
          note?: string | null
          observation_context?: string | null
          rarity?: string
          scientific_name?: string | null
          shared?: boolean
          status?: string
          subject_bbox?: Json | null
          taken_at?: string | null
          taxon_id?: string | null
          user_id: string
          xp_awarded?: boolean
        }
        Update: {
          animal_name?: string
          caption?: string | null
          category?: string | null
          comments_count?: number
          conservation?: string | null
          correction_name?: string | null
          correction_note?: string | null
          correction_requested_at?: string | null
          correction_scientific_name?: string | null
          created_at?: string
          description?: string | null
          diet?: string | null
          economy_validation_id?: string | null
          fun_fact?: string | null
          habitat?: string | null
          id?: string
          image_url?: string
          iucn_status?: string | null
          latitude?: number | null
          likes_count?: number
          location?: string | null
          longitude?: number | null
          note?: string | null
          observation_context?: string | null
          rarity?: string
          scientific_name?: string | null
          shared?: boolean
          status?: string
          subject_bbox?: Json | null
          taken_at?: string | null
          taxon_id?: string | null
          user_id?: string
          xp_awarded?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "captures_taxon_id_fkey"
            columns: ["taxon_id"]
            isOneToOne: false
            referencedRelation: "taxa"
            referencedColumns: ["id"]
          },
        ]
      }
      captures_phase7_backup_20260819: {
        Row: {
          animal_name: string | null
          category: string | null
          id: string | null
          rarity: string | null
          snapshot_at: string | null
          taxon_id: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          animal_name?: string | null
          category?: string | null
          id?: string | null
          rarity?: string | null
          snapshot_at?: string | null
          taxon_id?: string | null
          user_id?: string | null
        }
        Update: {
          animal_name?: string | null
          category?: string | null
          id?: string | null
          rarity?: string | null
          snapshot_at?: string | null
          taxon_id?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      catalogue_update_snapshots: {
        Row: {
          batch_key: string
          created_at: string
          relation_name: string
          row_data: NonNullable<Json>
          row_key: string
        }
        ComputedFields: never
        Insert: {
          batch_key: string
          created_at?: string
          relation_name: string
          row_data: NonNullable<Json>
          row_key: string
        }
        Update: {
          batch_key?: string
          created_at?: string
          relation_name?: string
          row_data?: NonNullable<Json>
          row_key?: string
        }
        Relationships: []
      }
      client_errors: {
        Row: {
          created_at: string
          id: string
          message: string
          path: string | null
          platform: string | null
          stack: string | null
          user_agent: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          message: string
          path?: string | null
          platform?: string | null
          stack?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          message?: string
          path?: string | null
          platform?: string | null
          stack?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      collection_rules: {
        Row: {
          collection_id: string
          created_at: string
          id: string
          include: boolean
          is_core: boolean
          params: NonNullable<Json>
          rule_type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          collection_id: string
          created_at?: string
          id?: string
          include?: boolean
          is_core?: boolean
          params?: NonNullable<Json>
          rule_type: string
          updated_at?: string
        }
        Update: {
          collection_id?: string
          created_at?: string
          id?: string
          include?: boolean
          is_core?: boolean
          params?: NonNullable<Json>
          rule_type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "collection_rules_collection_id_fkey"
            columns: ["collection_id"]
            isOneToOne: false
            referencedRelation: "collections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "collection_rules_collection_id_fkey"
            columns: ["collection_id"]
            isOneToOne: false
            referencedRelation: "my_collection_progress"
            referencedColumns: ["collection_id"]
          },
        ]
      }
      collection_taxa: {
        Row: {
          collection_id: string
          created_at: string
          is_core: boolean
          taxon_id: string
        }
        ComputedFields: never
        Insert: {
          collection_id: string
          created_at?: string
          is_core?: boolean
          taxon_id: string
        }
        Update: {
          collection_id?: string
          created_at?: string
          is_core?: boolean
          taxon_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "collection_taxa_collection_id_fkey"
            columns: ["collection_id"]
            isOneToOne: false
            referencedRelation: "collections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "collection_taxa_collection_id_fkey"
            columns: ["collection_id"]
            isOneToOne: false
            referencedRelation: "my_collection_progress"
            referencedColumns: ["collection_id"]
          },
          {
            foreignKeyName: "collection_taxa_taxon_id_fkey"
            columns: ["taxon_id"]
            isOneToOne: false
            referencedRelation: "taxa"
            referencedColumns: ["id"]
          },
        ]
      }
      collection_taxa_phase7_backup_20260819: {
        Row: {
          collection_id: string | null
          created_at: string | null
          is_core: boolean | null
          taxon_id: string | null
        }
        ComputedFields: never
        Insert: {
          collection_id?: string | null
          created_at?: string | null
          is_core?: boolean | null
          taxon_id?: string | null
        }
        Update: {
          collection_id?: string | null
          created_at?: string | null
          is_core?: boolean | null
          taxon_id?: string | null
        }
        Relationships: []
      }
      collections: {
        Row: {
          created_at: string
          description: string | null
          icon: string | null
          id: string
          is_premium: boolean
          kind: string
          slug: string
          sort_order: number
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          icon?: string | null
          id?: string
          is_premium?: boolean
          kind?: string
          slug: string
          sort_order?: number
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          icon?: string | null
          id?: string
          is_premium?: boolean
          kind?: string
          slug?: string
          sort_order?: number
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      custom_collection_items: {
        Row: {
          animal_name: string
          collection_id: string
          created_at: string
          id: string
          scientific_name: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          animal_name: string
          collection_id: string
          created_at?: string
          id?: string
          scientific_name?: string | null
          user_id: string
        }
        Update: {
          animal_name?: string
          collection_id?: string
          created_at?: string
          id?: string
          scientific_name?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "custom_collection_items_collection_id_fkey"
            columns: ["collection_id"]
            isOneToOne: false
            referencedRelation: "custom_collections"
            referencedColumns: ["id"]
          },
        ]
      }
      custom_collections: {
        Row: {
          cover_image: string | null
          created_at: string
          id: string
          name: string
          pinned_at: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cover_image?: string | null
          created_at?: string
          id?: string
          name: string
          pinned_at?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          cover_image?: string | null
          created_at?: string
          id?: string
          name?: string
          pinned_at?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      daily_quests: {
        Row: {
          claimed: boolean
          completed: boolean
          created_at: string
          id: string
          progress: number
          quest_date: string
          template_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          claimed?: boolean
          completed?: boolean
          created_at?: string
          id?: string
          progress?: number
          quest_date?: string
          template_id: string
          user_id: string
        }
        Update: {
          claimed?: boolean
          completed?: boolean
          created_at?: string
          id?: string
          progress?: number
          quest_date?: string
          template_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "daily_quests_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "quest_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      eclats_capture_events: {
        Row: {
          animal_id: string | null
          base_awarded: number
          capture_id: string
          created_at: string
          discovery_awarded: number
          image_hash: string
          revoked_at: string | null
          rule_version: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          animal_id?: string | null
          base_awarded?: number
          capture_id: string
          created_at?: string
          discovery_awarded?: number
          image_hash: string
          revoked_at?: string | null
          rule_version: number
          user_id: string
        }
        Update: {
          animal_id?: string | null
          base_awarded?: number
          capture_id?: string
          created_at?: string
          discovery_awarded?: number
          image_hash?: string
          revoked_at?: string | null
          rule_version?: number
          user_id?: string
        }
        Relationships: []
      }
      eclats_discoveries: {
        Row: {
          animal_id: string
          bonus_awarded: boolean
          created_at: string
          first_capture_id: string | null
          historical: boolean
          user_id: string
        }
        ComputedFields: never
        Insert: {
          animal_id: string
          bonus_awarded?: boolean
          created_at?: string
          first_capture_id?: string | null
          historical?: boolean
          user_id: string
        }
        Update: {
          animal_id?: string
          bonus_awarded?: boolean
          created_at?: string
          first_capture_id?: string | null
          historical?: boolean
          user_id?: string
        }
        Relationships: []
      }
      eclats_historical_names: {
        Row: {
          normalized_name: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          normalized_name: string
          user_id: string
        }
        Update: {
          normalized_name?: string
          user_id?: string
        }
        Relationships: []
      }
      eclats_species_redirects: {
        Row: {
          created_at: string
          new_animal_id: string
          old_animal_id: string
          reason: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          new_animal_id: string
          old_animal_id: string
          reason: string
        }
        Update: {
          created_at?: string
          new_animal_id?: string
          old_animal_id?: string
          reason?: string
        }
        Relationships: []
      }
      eclats_transactions: {
        Row: {
          actor_id: string | null
          amount: number
          balance_after: number
          balance_delta: number
          created_at: string
          debt_delta: number
          id: string
          kind: string
          operation_key: string
          reason: string | null
          rule_version: number
          source_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          amount: number
          balance_after: number
          balance_delta: number
          created_at?: string
          debt_delta?: number
          id?: string
          kind: string
          operation_key: string
          reason?: string | null
          rule_version: number
          source_id?: string | null
          user_id: string
        }
        Update: {
          actor_id?: string | null
          amount?: number
          balance_after?: number
          balance_delta?: number
          created_at?: string
          debt_delta?: number
          id?: string
          kind?: string
          operation_key?: string
          reason?: string | null
          rule_version?: number
          source_id?: string | null
          user_id?: string
        }
        Relationships: []
      }
      eclats_wallets: {
        Row: {
          balance: number
          debt: number
          earned: number
          reversed: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          balance?: number
          debt?: number
          earned?: number
          reversed?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          balance?: number
          debt?: number
          earned?: number
          reversed?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      economy_settings: {
        Row: {
          capture_reward: number
          chapter_reward: number
          daily_reward: number
          discovery_reward: number
          enabled: boolean
          exercise_reward: number
          id: number
          launch_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          capture_reward?: number
          chapter_reward?: number
          daily_reward?: number
          discovery_reward?: number
          enabled?: boolean
          exercise_reward?: number
          id?: number
          launch_at?: string
          version?: number
        }
        Update: {
          capture_reward?: number
          chapter_reward?: number
          daily_reward?: number
          discovery_reward?: number
          enabled?: boolean
          exercise_reward?: number
          id?: number
          launch_at?: string
          version?: number
        }
        Relationships: []
      }
      email_send_log: {
        Row: {
          created_at: string
          error_message: string | null
          id: string
          message_id: string | null
          metadata: Json | null
          recipient_email: string
          status: string
          template_name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error_message?: string | null
          id?: string
          message_id?: string | null
          metadata?: Json | null
          recipient_email: string
          status: string
          template_name: string
        }
        Update: {
          created_at?: string
          error_message?: string | null
          id?: string
          message_id?: string | null
          metadata?: Json | null
          recipient_email?: string
          status?: string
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
        ComputedFields: never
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
        ComputedFields: never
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
      explorer_follows: {
        Row: {
          created_at: string
          follower_id: string
          following_id: string
          id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          follower_id: string
          following_id: string
          id?: string
          status?: string
        }
        Update: {
          created_at?: string
          follower_id?: string
          following_id?: string
          id?: string
          status?: string
        }
        Relationships: []
      }
      explorer_friends: {
        Row: {
          addressee_id: string
          created_at: string
          id: string
          requester_id: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          addressee_id: string
          created_at?: string
          id?: string
          requester_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          addressee_id?: string
          created_at?: string
          id?: string
          requester_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      families: {
        Row: {
          closed_at: string | null
          created_at: string
          environment: string
          id: string
          owner_id: string
          subscription_id: string
        }
        ComputedFields: never
        Insert: {
          closed_at?: string | null
          created_at?: string
          environment: string
          id?: string
          owner_id: string
          subscription_id: string
        }
        Update: {
          closed_at?: string | null
          created_at?: string
          environment?: string
          id?: string
          owner_id?: string
          subscription_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "families_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: true
            referencedRelation: "subscriptions"
            referencedColumns: ["id"]
          },
        ]
      }
      family_checkout_intents: {
        Row: {
          created_at: string
          environment: string
          expires_at: string
          id: string
          price_id: string
          subscription_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          environment: string
          expires_at?: string
          id?: string
          price_id: string
          subscription_id?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          environment?: string
          expires_at?: string
          id?: string
          price_id?: string
          subscription_id?: string | null
          user_id?: string
        }
        Relationships: []
      }
      family_complimentary_grants: {
        Row: {
          expires_at: string | null
          family_id: string
          granted_at: string
          reason: string
          revoked_at: string | null
        }
        ComputedFields: never
        Insert: {
          expires_at?: string | null
          family_id: string
          granted_at?: string
          reason: string
          revoked_at?: string | null
        }
        Update: {
          expires_at?: string | null
          family_id?: string
          granted_at?: string
          reason?: string
          revoked_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "family_complimentary_grants_family_id_fkey"
            columns: ["family_id"]
            isOneToOne: true
            referencedRelation: "families"
            referencedColumns: ["id"]
          },
        ]
      }
      family_invitations: {
        Row: {
          accepted_at: string | null
          created_at: string
          expires_at: string
          family_id: string
          id: string
          recipient_email: string | null
          revoked_at: string | null
          token_hash: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          created_at?: string
          expires_at?: string
          family_id: string
          id?: string
          recipient_email?: string | null
          revoked_at?: string | null
          token_hash: string
        }
        Update: {
          accepted_at?: string | null
          created_at?: string
          expires_at?: string
          family_id?: string
          id?: string
          recipient_email?: string | null
          revoked_at?: string | null
          token_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "family_invitations_family_id_fkey"
            columns: ["family_id"]
            isOneToOne: false
            referencedRelation: "families"
            referencedColumns: ["id"]
          },
        ]
      }
      family_memberships: {
        Row: {
          family_id: string
          id: string
          joined_at: string
          left_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          family_id: string
          id?: string
          joined_at?: string
          left_at?: string | null
          user_id: string
        }
        Update: {
          family_id?: string
          id?: string
          joined_at?: string
          left_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "family_memberships_family_id_fkey"
            columns: ["family_id"]
            isOneToOne: false
            referencedRelation: "families"
            referencedColumns: ["id"]
          },
        ]
      }
      feed_comments: {
        Row: {
          capture_id: string
          content: string
          created_at: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          capture_id: string
          content: string
          created_at?: string
          id?: string
          user_id: string
        }
        Update: {
          capture_id?: string
          content?: string
          created_at?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "feed_comments_capture_id_fkey"
            columns: ["capture_id"]
            isOneToOne: false
            referencedRelation: "captures"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "feed_comments_capture_id_fkey"
            columns: ["capture_id"]
            isOneToOne: false
            referencedRelation: "ml_dataset_captures"
            referencedColumns: ["capture_id"]
          },
        ]
      }
      feed_likes: {
        Row: {
          capture_id: string
          created_at: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          capture_id: string
          created_at?: string
          id?: string
          user_id: string
        }
        Update: {
          capture_id?: string
          created_at?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "feed_likes_capture_id_fkey"
            columns: ["capture_id"]
            isOneToOne: false
            referencedRelation: "captures"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "feed_likes_capture_id_fkey"
            columns: ["capture_id"]
            isOneToOne: false
            referencedRelation: "ml_dataset_captures"
            referencedColumns: ["capture_id"]
          },
        ]
      }
      identify_cache: {
        Row: {
          created_at: string
          hits: number
          image_hash: string
          last_hit_at: string | null
          outcome: string
          payload: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          hits?: number
          image_hash: string
          last_hit_at?: string | null
          outcome?: string
          payload: NonNullable<Json>
        }
        Update: {
          created_at?: string
          hits?: number
          image_hash?: string
          last_hit_at?: string | null
          outcome?: string
          payload?: NonNullable<Json>
        }
        Relationships: []
      }
      inactivity_notifications_log: {
        Row: {
          failure_count: number
          id: string
          sent_at: string
          success_count: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          failure_count?: number
          id?: string
          sent_at?: string
          success_count?: number
          user_id: string
        }
        Update: {
          failure_count?: number
          id?: string
          sent_at?: string
          success_count?: number
          user_id?: string
        }
        Relationships: []
      }
      internal_secrets: {
        Row: {
          created_at: string
          name: string
          value: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          name: string
          value: string
        }
        Update: {
          created_at?: string
          name?: string
          value?: string
        }
        Relationships: []
      }
      league_groups: {
        Row: {
          created_at: string
          group_no: number
          id: string
          settled_at: string | null
          tier: number
          week_start: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          group_no: number
          id?: string
          settled_at?: string | null
          tier: number
          week_start: string
        }
        Update: {
          created_at?: string
          group_no?: number
          id?: string
          settled_at?: string | null
          tier?: number
          week_start?: string
        }
        Relationships: [
          {
            foreignKeyName: "league_groups_tier_fkey"
            columns: ["tier"]
            isOneToOne: false
            referencedRelation: "league_tiers"
            referencedColumns: ["tier"]
          },
        ]
      }
      league_members: {
        Row: {
          created_at: string
          group_id: string
          id: string
          points: number
          updated_at: string
          user_id: string
          week_start: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          group_id: string
          id?: string
          points?: number
          updated_at?: string
          user_id: string
          week_start: string
        }
        Update: {
          created_at?: string
          group_id?: string
          id?: string
          points?: number
          updated_at?: string
          user_id?: string
          week_start?: string
        }
        Relationships: [
          {
            foreignKeyName: "league_members_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "league_groups"
            referencedColumns: ["id"]
          },
        ]
      }
      league_results: {
        Row: {
          created_at: string
          id: string
          next_tier: number
          outcome: string
          points: number
          rank: number
          tier: number
          user_id: string
          week_start: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          next_tier: number
          outcome: string
          points: number
          rank: number
          tier: number
          user_id: string
          week_start: string
        }
        Update: {
          created_at?: string
          id?: string
          next_tier?: number
          outcome?: string
          points?: number
          rank?: number
          tier?: number
          user_id?: string
          week_start?: string
        }
        Relationships: []
      }
      league_tiers: {
        Row: {
          emoji: string
          label: string
          slug: string
          tier: number
        }
        ComputedFields: never
        Insert: {
          emoji: string
          label: string
          slug: string
          tier: number
        }
        Update: {
          emoji?: string
          label?: string
          slug?: string
          tier?: number
        }
        Relationships: []
      }
      learning_attempts: {
        Row: {
          answers: NonNullable<Json>
          created_at: string
          finished: boolean
          id: string
          kind: string
          lesson_id: string
          path_id: string
          question_started_at: string | null
          result: Json | null
          snapshot: NonNullable<Json>
          user_id: string
        }
        ComputedFields: never
        Insert: {
          answers?: NonNullable<Json>
          created_at?: string
          finished?: boolean
          id?: string
          kind?: string
          lesson_id: string
          path_id: string
          question_started_at?: string | null
          result?: Json | null
          snapshot: NonNullable<Json>
          user_id: string
        }
        Update: {
          answers?: NonNullable<Json>
          created_at?: string
          finished?: boolean
          id?: string
          kind?: string
          lesson_id?: string
          path_id?: string
          question_started_at?: string | null
          result?: Json | null
          snapshot?: NonNullable<Json>
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "learning_attempts_path_id_fkey"
            columns: ["path_id"]
            isOneToOne: false
            referencedRelation: "learning_paths"
            referencedColumns: ["id"]
          },
        ]
      }
      learning_completions: {
        Row: {
          completed_at: string
          lesson_id: string
          path_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string
          lesson_id: string
          path_id: string
          user_id: string
        }
        Update: {
          completed_at?: string
          lesson_id?: string
          path_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "learning_completions_path_id_fkey"
            columns: ["path_id"]
            isOneToOne: false
            referencedRelation: "learning_paths"
            referencedColumns: ["id"]
          },
        ]
      }
      learning_content_import: {
        Row: {
          content: NonNullable<Json>
          path_id: string
        }
        ComputedFields: never
        Insert: {
          content: NonNullable<Json>
          path_id: string
        }
        Update: {
          content?: NonNullable<Json>
          path_id?: string
        }
        Relationships: []
      }
      learning_paths: {
        Row: {
          content: NonNullable<Json>
          id: string
          legacy_content: Json | null
          legacy_until: string | null
          published: boolean
          sort_order: number
          title: string
          title_en: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          content?: NonNullable<Json>
          id?: string
          legacy_content?: Json | null
          legacy_until?: string | null
          published?: boolean
          sort_order?: number
          title: string
          title_en?: string
          updated_at?: string
        }
        Update: {
          content?: NonNullable<Json>
          id?: string
          legacy_content?: Json | null
          legacy_until?: string | null
          published?: boolean
          sort_order?: number
          title?: string
          title_en?: string
          updated_at?: string
        }
        Relationships: []
      }
      login_events: {
        Row: {
          created_at: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      ml_dataset_events: {
        Row: {
          alternatives: Json | null
          animal_id: string | null
          capture_id: string | null
          confidence: number | null
          created_at: string
          decision_reason: string | null
          event_type: string
          forced_name: boolean
          id: string
          image_hash: string | null
          image_url: string | null
          is_ground_truth: boolean
          label_category: string | null
          label_name: string | null
          label_rarity: string | null
          label_scientific_name: string | null
          latitude: number | null
          location: string | null
          longitude: number | null
          model: string | null
          moderator_id: string | null
          payload: Json | null
          predicted_category: string | null
          predicted_name: string | null
          predicted_rarity: string | null
          predicted_scientific_name: string | null
          source: string
          subject_bbox: Json | null
          taxon_id: string | null
          user_description: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          alternatives?: Json | null
          animal_id?: string | null
          capture_id?: string | null
          confidence?: number | null
          created_at?: string
          decision_reason?: string | null
          event_type: string
          forced_name?: boolean
          id?: string
          image_hash?: string | null
          image_url?: string | null
          is_ground_truth?: boolean
          label_category?: string | null
          label_name?: string | null
          label_rarity?: string | null
          label_scientific_name?: string | null
          latitude?: number | null
          location?: string | null
          longitude?: number | null
          model?: string | null
          moderator_id?: string | null
          payload?: Json | null
          predicted_category?: string | null
          predicted_name?: string | null
          predicted_rarity?: string | null
          predicted_scientific_name?: string | null
          source: string
          subject_bbox?: Json | null
          taxon_id?: string | null
          user_description?: string | null
          user_id?: string | null
        }
        Update: {
          alternatives?: Json | null
          animal_id?: string | null
          capture_id?: string | null
          confidence?: number | null
          created_at?: string
          decision_reason?: string | null
          event_type?: string
          forced_name?: boolean
          id?: string
          image_hash?: string | null
          image_url?: string | null
          is_ground_truth?: boolean
          label_category?: string | null
          label_name?: string | null
          label_rarity?: string | null
          label_scientific_name?: string | null
          latitude?: number | null
          location?: string | null
          longitude?: number | null
          model?: string | null
          moderator_id?: string | null
          payload?: Json | null
          predicted_category?: string | null
          predicted_name?: string | null
          predicted_rarity?: string | null
          predicted_scientific_name?: string | null
          source?: string
          subject_bbox?: Json | null
          taxon_id?: string | null
          user_description?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ml_dataset_events_animal_id_fkey"
            columns: ["animal_id"]
            isOneToOne: false
            referencedRelation: "animals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ml_dataset_events_animal_id_fkey"
            columns: ["animal_id"]
            isOneToOne: false
            referencedRelation: "ml_dataset_captures"
            referencedColumns: ["animal_id"]
          },
          {
            foreignKeyName: "ml_dataset_events_capture_id_fkey"
            columns: ["capture_id"]
            isOneToOne: false
            referencedRelation: "captures"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ml_dataset_events_capture_id_fkey"
            columns: ["capture_id"]
            isOneToOne: false
            referencedRelation: "ml_dataset_captures"
            referencedColumns: ["capture_id"]
          },
          {
            foreignKeyName: "ml_dataset_events_taxon_id_fkey"
            columns: ["taxon_id"]
            isOneToOne: false
            referencedRelation: "taxa"
            referencedColumns: ["id"]
          },
        ]
      }
      moderator_actions: {
        Row: {
          action: string
          created_at: string
          id: string
          moderator_id: string
          species_name: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          created_at?: string
          id?: string
          moderator_id: string
          species_name?: string | null
        }
        Update: {
          action?: string
          created_at?: string
          id?: string
          moderator_id?: string
          species_name?: string | null
        }
        Relationships: []
      }
      native_push_devices: {
        Row: {
          id: string
          platform: string
          token: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          platform: string
          token: string
          updated_at?: string
          user_id: string
        }
        Update: {
          id?: string
          platform?: string
          token?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      nearby_potentials_cache: {
        Row: {
          created_at: string
          payload: NonNullable<Json>
          zone_key: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          payload: NonNullable<Json>
          zone_key: string
        }
        Update: {
          created_at?: string
          payload?: NonNullable<Json>
          zone_key?: string
        }
        Relationships: []
      }
      nearby_search_attempts: {
        Row: {
          consumed_at: string | null
          created_at: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          consumed_at?: string | null
          created_at?: string
          id?: string
          user_id: string
        }
        Update: {
          consumed_at?: string | null
          created_at?: string
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      notification_dedupe: {
        Row: {
          created_at: string
          key: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          key: string
        }
        Update: {
          created_at?: string
          key?: string
        }
        Relationships: []
      }
      notifications: {
        Row: {
          actor_id: string
          capture_id: string | null
          comment_text: string | null
          created_at: string
          id: string
          read: boolean
          type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          actor_id: string
          capture_id?: string | null
          comment_text?: string | null
          created_at?: string
          id?: string
          read?: boolean
          type: string
          user_id: string
        }
        Update: {
          actor_id?: string
          capture_id?: string | null
          comment_text?: string | null
          created_at?: string
          id?: string
          read?: boolean
          type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_capture_id_fkey"
            columns: ["capture_id"]
            isOneToOne: false
            referencedRelation: "captures"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_capture_id_fkey"
            columns: ["capture_id"]
            isOneToOne: false
            referencedRelation: "ml_dataset_captures"
            referencedColumns: ["capture_id"]
          },
        ]
      }
      paddle_customers: {
        Row: {
          created_at: string
          email: string | null
          environment: string
          name: string | null
          paddle_customer_id: string
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email?: string | null
          environment?: string
          name?: string | null
          paddle_customer_id: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          email?: string | null
          environment?: string
          name?: string | null
          paddle_customer_id?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      photo_contest_entries: {
        Row: {
          capture_id: string
          created_at: string
          id: string
          user_id: string
          week_start: string
        }
        ComputedFields: never
        Insert: {
          capture_id: string
          created_at?: string
          id?: string
          user_id: string
          week_start: string
        }
        Update: {
          capture_id?: string
          created_at?: string
          id?: string
          user_id?: string
          week_start?: string
        }
        Relationships: [
          {
            foreignKeyName: "photo_contest_entries_capture_id_fkey"
            columns: ["capture_id"]
            isOneToOne: true
            referencedRelation: "captures"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "photo_contest_entries_capture_id_fkey"
            columns: ["capture_id"]
            isOneToOne: true
            referencedRelation: "ml_dataset_captures"
            referencedColumns: ["capture_id"]
          },
        ]
      }
      photo_contest_votes: {
        Row: {
          created_at: string
          entry_id: string
          id: string
          voter_id: string
          week_start: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          entry_id: string
          id?: string
          voter_id: string
          week_start: string
        }
        Update: {
          created_at?: string
          entry_id?: string
          id?: string
          voter_id?: string
          week_start?: string
        }
        Relationships: [
          {
            foreignKeyName: "photo_contest_votes_entry_id_fkey"
            columns: ["entry_id"]
            isOneToOne: false
            referencedRelation: "photo_contest_entries"
            referencedColumns: ["id"]
          },
        ]
      }
      photo_contest_winners: {
        Row: {
          capture_id: string | null
          cutout_url: string | null
          decided_at: string
          email_notified_at: string | null
          entry_id: string | null
          push_notified_at: string | null
          user_id: string
          votes: number
          week_start: string
        }
        ComputedFields: never
        Insert: {
          capture_id?: string | null
          cutout_url?: string | null
          decided_at?: string
          email_notified_at?: string | null
          entry_id?: string | null
          push_notified_at?: string | null
          user_id: string
          votes?: number
          week_start: string
        }
        Update: {
          capture_id?: string | null
          cutout_url?: string | null
          decided_at?: string
          email_notified_at?: string | null
          entry_id?: string | null
          push_notified_at?: string | null
          user_id?: string
          votes?: number
          week_start?: string
        }
        Relationships: []
      }
      pinned_profile_collections: {
        Row: {
          collection_key: string
          pinned_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          collection_key: string
          pinned_at?: string
          user_id: string
        }
        Update: {
          collection_key?: string
          pinned_at?: string
          user_id?: string
        }
        Relationships: []
      }
      profile_capture_order: {
        Row: {
          capture_ids: NonNullable<Json>
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          capture_ids?: NonNullable<Json>
          updated_at?: string
          user_id: string
        }
        Update: {
          capture_ids?: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          bio: string | null
          created_at: string
          default_share_captures: boolean
          display_name: string | null
          id: string
          is_private: boolean
          last_login_at: string | null
          level: number
          locale: string
          marketing_emails: boolean
          notify_email_comments: boolean
          notify_email_follows: boolean
          notify_email_likes: boolean
          notify_push_comments: boolean
          notify_push_follows: boolean
          notify_push_likes: boolean
          regions_explored: number
          total_captures: number
          updated_at: string
          user_id: string
          username: string | null
          xp: number
          xp_to_next: number
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          bio?: string | null
          created_at?: string
          default_share_captures?: boolean
          display_name?: string | null
          id?: string
          is_private?: boolean
          last_login_at?: string | null
          level?: number
          locale?: string
          marketing_emails?: boolean
          notify_email_comments?: boolean
          notify_email_follows?: boolean
          notify_email_likes?: boolean
          notify_push_comments?: boolean
          notify_push_follows?: boolean
          notify_push_likes?: boolean
          regions_explored?: number
          total_captures?: number
          updated_at?: string
          user_id: string
          username?: string | null
          xp?: number
          xp_to_next?: number
        }
        Update: {
          avatar_url?: string | null
          bio?: string | null
          created_at?: string
          default_share_captures?: boolean
          display_name?: string | null
          id?: string
          is_private?: boolean
          last_login_at?: string | null
          level?: number
          locale?: string
          marketing_emails?: boolean
          notify_email_comments?: boolean
          notify_email_follows?: boolean
          notify_email_likes?: boolean
          notify_push_comments?: boolean
          notify_push_follows?: boolean
          notify_push_likes?: boolean
          regions_explored?: number
          total_captures?: number
          updated_at?: string
          user_id?: string
          username?: string | null
          xp?: number
          xp_to_next?: number
        }
        Relationships: []
      }
      profiles_counters_backup_20260819: {
        Row: {
          level: number | null
          regions_explored: number | null
          snapshot_at: string | null
          total_captures: number | null
          user_id: string | null
          xp: number | null
          xp_to_next: number | null
        }
        ComputedFields: never
        Insert: {
          level?: number | null
          regions_explored?: number | null
          snapshot_at?: string | null
          total_captures?: number | null
          user_id?: string | null
          xp?: number | null
          xp_to_next?: number | null
        }
        Update: {
          level?: number | null
          regions_explored?: number | null
          snapshot_at?: string | null
          total_captures?: number | null
          user_id?: string | null
          xp?: number | null
          xp_to_next?: number | null
        }
        Relationships: []
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          id: string
          last_used_at: string
          p256dh: string
          user_agent: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          id?: string
          last_used_at?: string
          p256dh: string
          user_agent?: string | null
          user_id: string
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          id?: string
          last_used_at?: string
          p256dh?: string
          user_agent?: string | null
          user_id?: string
        }
        Relationships: []
      }
      quest_templates: {
        Row: {
          active: boolean
          code: string
          created_at: string
          description: string
          difficulty: number
          icon: string
          id: string
          period: string
          quest_type: string
          target: number
          title: string
          updated_at: string
          xp_reward: number
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          code: string
          created_at?: string
          description: string
          difficulty?: number
          icon: string
          id?: string
          period?: string
          quest_type: string
          target: number
          title: string
          updated_at?: string
          xp_reward: number
        }
        Update: {
          active?: boolean
          code?: string
          created_at?: string
          description?: string
          difficulty?: number
          icon?: string
          id?: string
          period?: string
          quest_type?: string
          target?: number
          title?: string
          updated_at?: string
          xp_reward?: number
        }
        Relationships: []
      }
      rarity_rebalance_backup: {
        Row: {
          animal_id: string
          observation_rarity: string | null
          rarity: string
          saved_at: string
        }
        ComputedFields: never
        Insert: {
          animal_id: string
          observation_rarity?: string | null
          rarity: string
          saved_at?: string
        }
        Update: {
          animal_id?: string
          observation_rarity?: string | null
          rarity?: string
          saved_at?: string
        }
        Relationships: []
      }
      rarity_recompute_queue: {
        Row: {
          created_at: string
          kind: string
          row_id: string
          target: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          kind: string
          row_id: string
          target: string
        }
        Update: {
          created_at?: string
          kind?: string
          row_id?: string
          target?: string
        }
        Relationships: []
      }
      referral_codes: {
        Row: {
          code: string
          created_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          code?: string
          created_at?: string
          user_id: string
        }
        Update: {
          code?: string
          created_at?: string
          user_id?: string
        }
        Relationships: []
      }
      referral_rewards: {
        Row: {
          billing_applied_at: string | null
          billing_subscription_id: string | null
          billing_target_at: string | null
          days: number
          ends_at: string
          environment: string
          id: string
          referral_id: string
          starts_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          billing_applied_at?: string | null
          billing_subscription_id?: string | null
          billing_target_at?: string | null
          days?: number
          ends_at: string
          environment: string
          id?: string
          referral_id: string
          starts_at: string
          user_id: string
        }
        Update: {
          billing_applied_at?: string | null
          billing_subscription_id?: string | null
          billing_target_at?: string | null
          days?: number
          ends_at?: string
          environment?: string
          id?: string
          referral_id?: string
          starts_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "referral_rewards_referral_id_fkey"
            columns: ["referral_id"]
            isOneToOne: false
            referencedRelation: "referrals"
            referencedColumns: ["id"]
          },
        ]
      }
      referrals: {
        Row: {
          created_at: string
          environment: string
          id: string
          referred_user_id: string
          referrer_user_id: string
          rewarded_at: string | null
          subscription_id: string | null
          transaction_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          environment: string
          id?: string
          referred_user_id: string
          referrer_user_id: string
          rewarded_at?: string | null
          subscription_id?: string | null
          transaction_id?: string | null
        }
        Update: {
          created_at?: string
          environment?: string
          id?: string
          referred_user_id?: string
          referrer_user_id?: string
          rewarded_at?: string | null
          subscription_id?: string | null
          transaction_id?: string | null
        }
        Relationships: []
      }
      reward_catalogue_groups: {
        Row: {
          animal_id: string
          group_key: string | null
        }
        ComputedFields: never
        Insert: {
          animal_id: string
          group_key?: string | null
        }
        Update: {
          animal_id?: string
          group_key?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "reward_catalogue_groups_animal_id_fkey"
            columns: ["animal_id"]
            isOneToOne: true
            referencedRelation: "animals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reward_catalogue_groups_animal_id_fkey"
            columns: ["animal_id"]
            isOneToOne: true
            referencedRelation: "ml_dataset_captures"
            referencedColumns: ["animal_id"]
          },
        ]
      }
      reward_security_rules: {
        Row: {
          definition: NonNullable<Json>
          rule_key: string
        }
        ComputedFields: never
        Insert: {
          definition: NonNullable<Json>
          rule_key: string
        }
        Update: {
          definition?: NonNullable<Json>
          rule_key?: string
        }
        Relationships: []
      }
      social_reward_grants: {
        Row: {
          created_at: string
          reward_key: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          reward_key: string
        }
        Update: {
          created_at?: string
          reward_key?: string
        }
        Relationships: []
      }
      species_favorites: {
        Row: {
          animal_name: string
          created_at: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          animal_name: string
          created_at?: string
          id?: string
          user_id: string
        }
        Update: {
          animal_name?: string
          created_at?: string
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      species_finder_cache: {
        Row: {
          animal_key: string
          finders: number
        }
        ComputedFields: never
        Insert: {
          animal_key: string
          finders: number
        }
        Update: {
          animal_key?: string
          finders?: number
        }
        Relationships: []
      }
      species_natural_history: {
        Row: {
          animal_id: string
          checked_at: string
          class_name: string | null
          family: string | null
          gbif_key: number | null
          measurements: NonNullable<Json>
          order_name: string | null
          phylum: string | null
          scientific_name: string
          sources: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          animal_id: string
          checked_at?: string
          class_name?: string | null
          family?: string | null
          gbif_key?: number | null
          measurements?: NonNullable<Json>
          order_name?: string | null
          phylum?: string | null
          scientific_name: string
          sources?: NonNullable<Json>
        }
        Update: {
          animal_id?: string
          checked_at?: string
          class_name?: string | null
          family?: string | null
          gbif_key?: number | null
          measurements?: NonNullable<Json>
          order_name?: string | null
          phylum?: string | null
          scientific_name?: string
          sources?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "species_natural_history_animal_id_fkey"
            columns: ["animal_id"]
            isOneToOne: true
            referencedRelation: "animals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "species_natural_history_animal_id_fkey"
            columns: ["animal_id"]
            isOneToOne: true
            referencedRelation: "ml_dataset_captures"
            referencedColumns: ["animal_id"]
          },
        ]
      }
      species_pages: {
        Row: {
          animal_name: string
          capture_count: number
          category: string | null
          content: NonNullable<Json>
          created_at: string
          iucn_status: string | null
          published: boolean
          rarity: string | null
          scientific_name: string | null
          slug: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          animal_name: string
          capture_count?: number
          category?: string | null
          content?: NonNullable<Json>
          created_at?: string
          iucn_status?: string | null
          published?: boolean
          rarity?: string | null
          scientific_name?: string | null
          slug: string
          updated_at?: string
        }
        Update: {
          animal_name?: string
          capture_count?: number
          category?: string | null
          content?: NonNullable<Json>
          created_at?: string
          iucn_status?: string | null
          published?: boolean
          rarity?: string | null
          scientific_name?: string | null
          slug?: string
          updated_at?: string
        }
        Relationships: []
      }
      species_profiles: {
        Row: {
          animal_name: string
          conservation: string | null
          created_at: string
          description: string | null
          description_en: string | null
          diet: string | null
          diet_en: string | null
          fun_fact: string | null
          fun_fact_en: string | null
          habitat: string | null
          habitat_en: string | null
          id: string
          normalized_name: string
          normalized_scientific: string | null
          scientific_name: string | null
          source: string
          translated_en_at: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          animal_name: string
          conservation?: string | null
          created_at?: string
          description?: string | null
          description_en?: string | null
          diet?: string | null
          diet_en?: string | null
          fun_fact?: string | null
          fun_fact_en?: string | null
          habitat?: string | null
          habitat_en?: string | null
          id?: string
          normalized_name: string
          normalized_scientific?: string | null
          scientific_name?: string | null
          source?: string
          translated_en_at?: string | null
          updated_at?: string
        }
        Update: {
          animal_name?: string
          conservation?: string | null
          created_at?: string
          description?: string | null
          description_en?: string | null
          diet?: string | null
          diet_en?: string | null
          fun_fact?: string | null
          fun_fact_en?: string | null
          habitat?: string | null
          habitat_en?: string | null
          id?: string
          normalized_name?: string
          normalized_scientific?: string | null
          scientific_name?: string | null
          source?: string
          translated_en_at?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      species_reports: {
        Row: {
          created_at: string
          id: string
          reason: string | null
          report_type: string | null
          scientific_name: string | null
          species_name: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          reason?: string | null
          report_type?: string | null
          scientific_name?: string | null
          species_name: string
          status?: string
          user_id?: string
        }
        Update: {
          created_at?: string
          id?: string
          reason?: string | null
          report_type?: string | null
          scientific_name?: string | null
          species_name?: string
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      stories: {
        Row: {
          capture_id: string
          created_at: string
          expires_at: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          capture_id: string
          created_at?: string
          expires_at?: string
          id?: string
          user_id?: string
        }
        Update: {
          capture_id?: string
          created_at?: string
          expires_at?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "stories_capture_id_fkey"
            columns: ["capture_id"]
            isOneToOne: false
            referencedRelation: "captures"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stories_capture_id_fkey"
            columns: ["capture_id"]
            isOneToOne: false
            referencedRelation: "ml_dataset_captures"
            referencedColumns: ["capture_id"]
          },
        ]
      }
      subscriptions: {
        Row: {
          cancel_at_period_end: boolean | null
          created_at: string
          current_period_end: string | null
          current_period_start: string | null
          environment: string
          id: string
          paddle_customer_id: string
          paddle_subscription_id: string
          price_id: string
          product_id: string
          scheduled_change_action: string | null
          scheduled_change_at: string | null
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cancel_at_period_end?: boolean | null
          created_at?: string
          current_period_end?: string | null
          current_period_start?: string | null
          environment?: string
          id?: string
          paddle_customer_id: string
          paddle_subscription_id: string
          price_id: string
          product_id: string
          scheduled_change_action?: string | null
          scheduled_change_at?: string | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          cancel_at_period_end?: boolean | null
          created_at?: string
          current_period_end?: string | null
          current_period_start?: string | null
          environment?: string
          id?: string
          paddle_customer_id?: string
          paddle_subscription_id?: string
          price_id?: string
          product_id?: string
          scheduled_change_action?: string | null
          scheduled_change_at?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      suppressed_emails: {
        Row: {
          created_at: string
          email: string
          id: string
          metadata: Json | null
          reason: string
        }
        ComputedFields: never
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
      taxa: {
        Row: {
          collectible: boolean
          created_at: string
          external_ids: NonNullable<Json>
          id: string
          is_domestic: boolean
          iucn_checked_at: string | null
          iucn_status: string | null
          main_category: Database["public"]["Enums"]["main_category"]
          merged_into: string | null
          notes: string | null
          observation_rarity: string | null
          parent_id: string | null
          progress_taxon_id: string | null
          rank: Database["public"]["Enums"]["taxon_rank"]
          rarity: string
          scientific_name: string | null
          scientific_rank: string | null
          scope: Database["public"]["Enums"]["taxon_scope"]
          status: Database["public"]["Enums"]["taxon_status"]
          updated_at: string
          vernacular_name: string
          vernacular_name_en: string | null
        }
        ComputedFields: never
        Insert: {
          collectible?: boolean
          created_at?: string
          external_ids?: NonNullable<Json>
          id?: string
          is_domestic?: boolean
          iucn_checked_at?: string | null
          iucn_status?: string | null
          main_category: Database["public"]["Enums"]["main_category"]
          merged_into?: string | null
          notes?: string | null
          observation_rarity?: string | null
          parent_id?: string | null
          progress_taxon_id?: string | null
          rank: Database["public"]["Enums"]["taxon_rank"]
          rarity?: string
          scientific_name?: string | null
          scientific_rank?: string | null
          scope?: Database["public"]["Enums"]["taxon_scope"]
          status?: Database["public"]["Enums"]["taxon_status"]
          updated_at?: string
          vernacular_name: string
          vernacular_name_en?: string | null
        }
        Update: {
          collectible?: boolean
          created_at?: string
          external_ids?: NonNullable<Json>
          id?: string
          is_domestic?: boolean
          iucn_checked_at?: string | null
          iucn_status?: string | null
          main_category?: Database["public"]["Enums"]["main_category"]
          merged_into?: string | null
          notes?: string | null
          observation_rarity?: string | null
          parent_id?: string | null
          progress_taxon_id?: string | null
          rank?: Database["public"]["Enums"]["taxon_rank"]
          rarity?: string
          scientific_name?: string | null
          scientific_rank?: string | null
          scope?: Database["public"]["Enums"]["taxon_scope"]
          status?: Database["public"]["Enums"]["taxon_status"]
          updated_at?: string
          vernacular_name?: string
          vernacular_name_en?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "taxa_merged_into_fkey"
            columns: ["merged_into"]
            isOneToOne: false
            referencedRelation: "taxa"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "taxa_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "taxa"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "taxa_progress_taxon_id_fkey"
            columns: ["progress_taxon_id"]
            isOneToOne: false
            referencedRelation: "taxa"
            referencedColumns: ["id"]
          },
        ]
      }
      taxa_phase7_backup_20260819: {
        Row: {
          collectible: boolean | null
          created_at: string | null
          external_ids: Json | null
          id: string | null
          is_domestic: boolean | null
          main_category: Database["public"]["Enums"]["main_category"] | null
          merged_into: string | null
          notes: string | null
          parent_id: string | null
          rank: Database["public"]["Enums"]["taxon_rank"] | null
          rarity: string | null
          scientific_name: string | null
          scientific_rank: string | null
          scope: Database["public"]["Enums"]["taxon_scope"] | null
          status: Database["public"]["Enums"]["taxon_status"] | null
          updated_at: string | null
          vernacular_name: string | null
        }
        ComputedFields: never
        Insert: {
          collectible?: boolean | null
          created_at?: string | null
          external_ids?: Json | null
          id?: string | null
          is_domestic?: boolean | null
          main_category?: Database["public"]["Enums"]["main_category"] | null
          merged_into?: string | null
          notes?: string | null
          parent_id?: string | null
          rank?: Database["public"]["Enums"]["taxon_rank"] | null
          rarity?: string | null
          scientific_name?: string | null
          scientific_rank?: string | null
          scope?: Database["public"]["Enums"]["taxon_scope"] | null
          status?: Database["public"]["Enums"]["taxon_status"] | null
          updated_at?: string | null
          vernacular_name?: string | null
        }
        Update: {
          collectible?: boolean | null
          created_at?: string | null
          external_ids?: Json | null
          id?: string | null
          is_domestic?: boolean | null
          main_category?: Database["public"]["Enums"]["main_category"] | null
          merged_into?: string | null
          notes?: string | null
          parent_id?: string | null
          rank?: Database["public"]["Enums"]["taxon_rank"] | null
          rarity?: string | null
          scientific_name?: string | null
          scientific_rank?: string | null
          scope?: Database["public"]["Enums"]["taxon_scope"] | null
          status?: Database["public"]["Enums"]["taxon_status"] | null
          updated_at?: string | null
          vernacular_name?: string | null
        }
        Relationships: []
      }
      taxon_synonyms: {
        Row: {
          created_at: string
          id: string
          kind: string
          label: string
          lang: string
          normalized_label: string
          taxon_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          kind?: string
          label: string
          lang?: string
          normalized_label: string
          taxon_id: string
        }
        Update: {
          created_at?: string
          id?: string
          kind?: string
          label?: string
          lang?: string
          normalized_label?: string
          taxon_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "taxon_synonyms_taxon_id_fkey"
            columns: ["taxon_id"]
            isOneToOne: false
            referencedRelation: "taxa"
            referencedColumns: ["id"]
          },
        ]
      }
      themed_collections: {
        Row: {
          calendar_days: NonNullable<Json>
          calendar_year: number | null
          cover_url: string | null
          created_at: string
          description: string | null
          ends_at: string | null
          event_kind: string
          final_badge_xp: number
          id: string
          min_level: number
          published: boolean
          rule_categories: string[]
          rule_keywords: string[]
          rule_rarities: string[]
          sort_order: number
          species_names: string[]
          starts_at: string | null
          title: string
          title_en: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          calendar_days?: NonNullable<Json>
          calendar_year?: number | null
          cover_url?: string | null
          created_at?: string
          description?: string | null
          ends_at?: string | null
          event_kind?: string
          final_badge_xp?: number
          id?: string
          min_level?: number
          published?: boolean
          rule_categories?: string[]
          rule_keywords?: string[]
          rule_rarities?: string[]
          sort_order?: number
          species_names?: string[]
          starts_at?: string | null
          title: string
          title_en?: string | null
          updated_at?: string
        }
        Update: {
          calendar_days?: NonNullable<Json>
          calendar_year?: number | null
          cover_url?: string | null
          created_at?: string
          description?: string | null
          ends_at?: string | null
          event_kind?: string
          final_badge_xp?: number
          id?: string
          min_level?: number
          published?: boolean
          rule_categories?: string[]
          rule_keywords?: string[]
          rule_rarities?: string[]
          sort_order?: number
          species_names?: string[]
          starts_at?: string | null
          title?: string
          title_en?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      user_badges: {
        Row: {
          badge_id: string
          claimed_at: string
          id: string
          user_id: string
          xp_reward: number
        }
        ComputedFields: never
        Insert: {
          badge_id: string
          claimed_at?: string
          id?: string
          user_id: string
          xp_reward?: number
        }
        Update: {
          badge_id?: string
          claimed_at?: string
          id?: string
          user_id?: string
          xp_reward?: number
        }
        Relationships: []
      }
      user_collection_covers: {
        Row: {
          capture_id: string
          collection_key: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          capture_id: string
          collection_key: string
          user_id: string
        }
        Update: {
          capture_id?: string
          collection_key?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_collection_covers_capture_id_fkey"
            columns: ["capture_id"]
            isOneToOne: false
            referencedRelation: "captures"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_collection_covers_capture_id_fkey"
            columns: ["capture_id"]
            isOneToOne: false
            referencedRelation: "ml_dataset_captures"
            referencedColumns: ["capture_id"]
          },
          {
            foreignKeyName: "user_collection_covers_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      user_department_subscriptions: {
        Row: {
          city_name: string | null
          city_postcode: string | null
          created_at: string
          department_code: string
          id: string
          is_home: boolean
          kind: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          city_name?: string | null
          city_postcode?: string | null
          created_at?: string
          department_code: string
          id?: string
          is_home?: boolean
          kind?: string
          user_id: string
        }
        Update: {
          city_name?: string | null
          city_postcode?: string | null
          created_at?: string
          department_code?: string
          id?: string
          is_home?: boolean
          kind?: string
          user_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      user_species_collections: {
        Row: {
          collection_key: string
          created_at: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          collection_key: string
          created_at?: string
          id?: string
          user_id: string
        }
        Update: {
          collection_key?: string
          created_at?: string
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      weekly_chest_claims: {
        Row: {
          created_at: string
          user_id: string
          week_start: string
          xp: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          user_id: string
          week_start: string
          xp: number
        }
        Update: {
          created_at?: string
          user_id?: string
          week_start?: string
          xp?: number
        }
        Relationships: []
      }
      weekly_quest_draw: {
        Row: {
          created_at: string
          slot: number
          template_id: string
          week_start: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          slot: number
          template_id: string
          week_start: string
        }
        Update: {
          created_at?: string
          slot?: number
          template_id?: string
          week_start?: string
        }
        Relationships: [
          {
            foreignKeyName: "weekly_quest_draw_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "quest_templates"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      bestiary_catalogue: {
        Row: {
          category: string | null
          is_breed: boolean | null
          name: string | null
          progress_name: string | null
          rarity: string | null
          scientific_name: string | null
          taxon_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "animals_taxon_id_fkey"
            columns: ["taxon_id"]
            isOneToOne: false
            referencedRelation: "taxa"
            referencedColumns: ["id"]
          },
        ]
      }
      ml_dataset_captures: {
        Row: {
          animal_id: string | null
          capture_id: string | null
          created_at: string | null
          image_url: string | null
          label_category: string | null
          label_name: string | null
          label_rarity: string | null
          label_scientific_name: string | null
          label_status: string | null
          latitude: number | null
          location: string | null
          longitude: number | null
          subject_bbox: Json | null
          user_description: string | null
          user_id: string | null
          user_note: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      ml_dataset_ground_truth: {
        Row: {
          capture_id: string | null
          confidence: number | null
          created_at: string | null
          event_type: string | null
          id: string | null
          image_hash: string | null
          image_url: string | null
          label_category: string | null
          label_name: string | null
          label_rarity: string | null
          label_scientific_name: string | null
          latitude: number | null
          location: string | null
          longitude: number | null
          model: string | null
          source: string | null
          subject_bbox: Json | null
          user_description: string | null
        }
        ComputedFields: never
        Insert: {
          capture_id?: string | null
          confidence?: number | null
          created_at?: string | null
          event_type?: string | null
          id?: string | null
          image_hash?: string | null
          image_url?: string | null
          label_category?: never
          label_name?: never
          label_rarity?: never
          label_scientific_name?: never
          latitude?: number | null
          location?: string | null
          longitude?: number | null
          model?: string | null
          source?: string | null
          subject_bbox?: Json | null
          user_description?: string | null
        }
        Update: {
          capture_id?: string | null
          confidence?: number | null
          created_at?: string | null
          event_type?: string | null
          id?: string | null
          image_hash?: string | null
          image_url?: string | null
          label_category?: never
          label_name?: never
          label_rarity?: never
          label_scientific_name?: never
          latitude?: number | null
          location?: string | null
          longitude?: number | null
          model?: string | null
          source?: string | null
          subject_bbox?: Json | null
          user_description?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ml_dataset_events_capture_id_fkey"
            columns: ["capture_id"]
            isOneToOne: false
            referencedRelation: "captures"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ml_dataset_events_capture_id_fkey"
            columns: ["capture_id"]
            isOneToOne: false
            referencedRelation: "ml_dataset_captures"
            referencedColumns: ["capture_id"]
          },
        ]
      }
      my_collection_progress: {
        Row: {
          collection_id: string | null
          icon: string | null
          is_premium: boolean | null
          kind: string | null
          owned: number | null
          slug: string | null
          sort_order: number | null
          title: string | null
          total: number | null
        }
        ComputedFields: never
        Insert: {
          collection_id?: string | null
          icon?: string | null
          is_premium?: boolean | null
          kind?: string | null
          owned?: never
          slug?: string | null
          sort_order?: number | null
          title?: string | null
          total?: never
        }
        Update: {
          collection_id?: string | null
          icon?: string | null
          is_premium?: boolean | null
          kind?: string | null
          owned?: never
          slug?: string | null
          sort_order?: number | null
          title?: string | null
          total?: never
        }
        Relationships: []
      }
      weekly_quests: {
        Row: {
          claimed: boolean | null
          completed: boolean | null
          created_at: string | null
          description: string | null
          icon: string | null
          id: string | null
          period: string | null
          progress: number | null
          quest_date: string | null
          quest_type: string | null
          target: number | null
          template_id: string | null
          title: string | null
          user_id: string | null
          xp_reward: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "daily_quests_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "quest_templates"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      accept_family_invitation: { Args: { p_token: string }; Returns: string }
      acquire_background_job: {
        Args: { p_job_key: string; p_lease_seconds?: number }
        Returns: string
      }
      admin_adjust_eclats: {
        Args: {
          p_amount: number
          p_operation: string
          p_reason: string
          p_user: string
        }
        Returns: Json
      }
      admin_analytics: {
        Args: { _end: string; _excluded: string[]; _start: string }
        Returns: Json
      }
      admin_delete_bestiary_species: {
        Args: { p_name: string; p_scientific: string }
        Returns: boolean
      }
      admin_delete_bestiary_species_impl: {
        Args: { p_name: string; p_scientific?: string }
        Returns: boolean
      }
      admin_learning_stats: {
        Args: { _end: string; _start: string }
        Returns: Json
      }
      admin_moderator_stats: {
        Args: { _end: string; _start: string }
        Returns: {
          approved: number
          deleted: number
          merged: number
          moderator_id: string
          name: string
          renamed: number
        }[]
      }
      admin_reported_species_action: {
        Args: {
          p_action: string
          p_animal_id: string
          p_expected_name: string
          p_expected_scientific: string
          p_report_ids: string[]
          p_target_id?: string
          p_value?: string
        }
        Returns: Json
      }
      admin_reported_species_action_impl: {
        Args: {
          p_action: string
          p_animal_id: string
          p_expected_name: string
          p_expected_scientific: string
          p_report_ids: string[]
          p_target_id?: string
          p_value?: string
        }
        Returns: Json
      }
      admin_revoke_capture_eclats: {
        Args: { p_capture: string; p_reason: string }
        Returns: Json
      }
      advent_badge_progress: { Args: { p_user: string }; Returns: Json }
      advent_day_kind: { Args: { d: Json }; Returns: string }
      advent_day_start: {
        Args: { p_day: number; p_year: number }
        Returns: string
      }
      advent_matches: {
        Args: { p_categories: Json; p_category: string }
        Returns: boolean
      }
      ai_analyses_remaining_today: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      ai_quota_status_for: {
        Args: { p_now: string; p_user: string }
        Returns: Json
      }
      ai_usage_stats: {
        Args: { p_days?: number }
        Returns: {
          auto_moderations: number
          cache_hits: number
          calls_per_capture: number
          captures: number
          day: string
          identify_calls: number
        }[]
      }
      apply_approved_catalogue_rename: {
        Args: { p_batch: string; p_old: string }
        Returns: string
      }
      apply_hybrid_rarity: { Args: { p_limit?: number }; Returns: number }
      bind_capture_eclats: {
        Args: {
          p_capture: string
          p_proof: string
          p_url: string
          p_user: string
        }
        Returns: Json
      }
      binomial_key: { Args: { p_scientific: string }; Returns: string }
      canonical_animal_category: {
        Args: { p_category: string; p_name?: string; p_scientific?: string }
        Returns: string
      }
      canonical_animal_name: { Args: { p_name: string }; Returns: string }
      capture_comments: {
        Args: { p_capture_id: string }
        Returns: {
          avatar_url: string
          capture_id: string
          content: string
          created_at: string
          display_name: string
          id: string
          user_id: string
          username: string
        }[]
      }
      capture_milestones: {
        Args: { capture_ids: string[] }
        Returns: {
          capture_id: string
          capture_rank: number
        }[]
      }
      capture_owner_fields_unchanged: {
        Args: {
          p_id: string
          p_rarity: string
          p_status: string
          p_user_id: string
        }
        Returns: boolean
      }
      capture_tile_for: {
        Args: { p_name: string; p_scientific: string }
        Returns: string
      }
      captures_remaining_today: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      cast_contest_vote: { Args: { p_entry_id: string }; Returns: boolean }
      catalogue_fix_tile_identity: {
        Args: {
          p_batch: string
          p_name: string
          p_new_name?: string
          p_new_sci: string
          p_old_sci: string
        }
        Returns: string
      }
      catalogue_merge_duplicate_tile: {
        Args: {
          p_batch: string
          p_keep_source_rarity?: boolean
          p_new: string
          p_new_sci: string
          p_old: string
          p_old_sci: string
        }
        Returns: number
      }
      catalogue_name_for_binomial: {
        Args: { p_scientific: string }
        Returns: string
      }
      catalogue_species_candidates: {
        Args: { p_name: string; p_scientific: string }
        Returns: {
          distance: number
          name: string
          priority: number
          scientific_name: string
        }[]
      }
      category_leaderboard: {
        Args: {
          p_category: string
          p_limit?: number
          p_period?: string
          p_scope?: string
        }
        Returns: {
          avatar_url: string
          captures: number
          display_name: string
          is_me: boolean
          rank: number
          user_id: string
          username: string
        }[]
      }
      category_leaderboard_with_movement: {
        Args: {
          p_category: string
          p_limit?: number
          p_period?: string
          p_scope?: string
        }
        Returns: {
          avatar_url: string
          captures: number
          display_name: string
          is_me: boolean
          rank: number
          rank_change: number
          user_id: string
          username: string
        }[]
      }
      claim_advent_completion: {
        Args: { p_collection_id: string }
        Returns: number
      }
      claim_advent_day: {
        Args: { p_answer?: number; p_collection: string; p_day: number }
        Returns: number
      }
      claim_badge: {
        Args: { p_badge_id: string; p_xp_reward: number }
        Returns: boolean
      }
      claim_badge_in_timezone: {
        Args: { p_badge_id: string; p_timezone: string; p_xp_reward: number }
        Returns: boolean
      }
      claim_daily_eclats: { Args: Record<PropertyKey, never>; Returns: Json }
      claim_identify_cache: {
        Args: { p_hash: string; p_max_age: string }
        Returns: Json
      }
      claim_nearby_search: { Args: { p_user: string }; Returns: boolean }
      claim_quest_reward: { Args: { p_quest_id: string }; Returns: boolean }
      claim_weekly_chest: { Args: { p_week: string }; Returns: number }
      collection_rule_taxa: {
        Args: { p_rule_id: string }
        Returns: {
          taxon_id: string
        }[]
      }
      collection_species_key: {
        Args: { p_name: string; p_scientific: string }
        Returns: string
      }
      comment_mention_recipients: {
        Args: { p_actor_id: string; p_capture_id: string; p_content: string }
        Returns: {
          user_id: string
        }[]
      }
      complete_share_quest: { Args: { p_quest_id: string }; Returns: boolean }
      conservation_code: { Args: { p_text: string }; Returns: string }
      consume_ai_analysis:
        | { Args: { p_user: string }; Returns: number }
        | { Args: { p_request: string; p_user: string }; Returns: number }
      contest_ballot: {
        Args: Record<PropertyKey, never>
        Returns: {
          animal_name: string
          avatar_url: string
          capture_id: string
          display_name: string
          entry_id: string
          image_url: string
          is_mine: boolean
          rarity: string
          scientific_name: string
          user_id: string
          username: string
          vote_count: number
          voted_for: boolean
        }[]
      }
      contest_finalize: { Args: Record<PropertyKey, never>; Returns: undefined }
      contest_recent_winners: {
        Args: { p_limit?: number }
        Returns: {
          animal_name: string
          avatar_url: string
          capture_id: string
          display_name: string
          image_url: string
          rarity: string
          user_id: string
          username: string
          votes: number
          week_start: string
        }[]
      }
      contest_week: { Args: { p_at?: string }; Returns: string }
      create_family_email_invitation: {
        Args: { p_email: string; p_user: string }
        Returns: Json
      }
      create_family_invitation: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      draw_weekly_quests: { Args: { p_week?: string }; Returns: number }
      eclats_animal_id: {
        Args: { p_name: string; p_scientific: string }
        Returns: string
      }
      eclats_apply: {
        Args: {
          p_actor?: string
          p_amount: number
          p_key: string
          p_kind: string
          p_reason?: string
          p_source: string
          p_user: string
          p_version: number
        }
        Returns: number
      }
      enqueue_hybrid_rarity: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      ensure_paid_family: { Args: { p_subscription: string }; Returns: string }
      ensure_weekly_quests: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      ensure_weekly_quests_for: { Args: { p_user_id: string }; Returns: number }
      family_checkout_guard: { Args: { p_user: string }; Returns: undefined }
      family_valid: { Args: { p_family: string }; Returns: boolean }
      get_ai_analysis_status: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      get_my_profile: {
        Args: Record<PropertyKey, never>
        Returns: {
          avatar_url: string | null
          bio: string | null
          created_at: string
          default_share_captures: boolean
          display_name: string | null
          id: string
          is_private: boolean
          last_login_at: string | null
          level: number
          locale: string
          marketing_emails: boolean
          notify_email_comments: boolean
          notify_email_follows: boolean
          notify_email_likes: boolean
          notify_push_comments: boolean
          notify_push_follows: boolean
          notify_push_likes: boolean
          regions_explored: number
          total_captures: number
          updated_at: string
          user_id: string
          username: string | null
          xp: number
          xp_to_next: number
        }
        SetofOptions: {
          from: "*"
          to: "profiles"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      get_public_recent_captures: {
        Args: { p_limit?: number }
        Returns: {
          animal_name: string
          created_at: string
          rarity: string
        }[]
      }
      get_shared_profile: {
        Args: { p_handle: string }
        Returns: {
          avatar_url: string
          display_name: string
          level: number
          total_captures: number
          user_id: string
          username: string
        }[]
      }
      grant_xp: {
        Args: { p_amount: number; p_user_id: string }
        Returns: undefined
      }
      has_active_subscription: {
        Args: { check_env?: string; user_uuid: string }
        Returns: boolean
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      hybrid_rarity: {
        Args: {
          p_is_domestic: boolean
          p_iucn_status: string
          p_observation_rarity: string
        }
        Returns: string
      }
      identification_confusions: {
        Args: { _scientific: string }
        Returns: {
          label_name: string
          label_scientific: string
          n: number
          predicted_name: string
        }[]
      }
      identity_force_allowed: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      in_my_family: { Args: { p_family: string }; Returns: boolean }
      internal_cron_secret: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      internal_function_headers: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      is_bee_group_label: {
        Args: { p_name: string; p_scientific: string }
        Returns: boolean
      }
      is_generic_domestic_chicken: {
        Args: { p_name: string }
        Returns: boolean
      }
      is_premium: { Args: { p_user_id: string }; Returns: boolean }
      is_profile_private: { Args: { _user_id: string }; Returns: boolean }
      is_reclassification_group_label: {
        Args: { p_name: string; p_scientific: string }
        Returns: boolean
      }
      is_shared_domestic_binomial: {
        Args: { p_scientific: string }
        Returns: boolean
      }
      is_staff: { Args: { _user_id: string }; Returns: boolean }
      is_valid_web_push_endpoint: {
        Args: { p_endpoint: string }
        Returns: boolean
      }
      league_add_points: {
        Args: { p_amount: number; p_user_id: string }
        Returns: undefined
      }
      league_board: {
        Args: Record<PropertyKey, never>
        Returns: {
          avatar_url: string
          captures: number
          display_name: string
          group_size: number
          is_me: boolean
          points: number
          rank: number
          tier: number
          user_id: string
          username: string
        }[]
      }
      league_current_group: { Args: { p_user_id: string }; Returns: string }
      league_join: { Args: { p_user_id: string }; Returns: string }
      league_standings: {
        Args: Record<PropertyKey, never>
        Returns: {
          avatar_url: string
          display_name: string
          is_me: boolean
          points: number
          rank: number
          user_id: string
          username: string
        }[]
      }
      learning_answer: {
        Args: { p_attempt: string; p_choice: number; p_index: number }
        Returns: Json
      }
      learning_attempt_view: { Args: { p_id: string }; Returns: Json }
      learning_finish: { Args: { p_attempt: string }; Returns: Json }
      learning_lesson_snapshot: {
        Args: { p_chapter: Json; p_lesson: Json }
        Returns: Json
      }
      learning_notebook_questions: {
        Args: { p_species?: string[] }
        Returns: Json
      }
      learning_personal_mix: {
        Args: { p_lesson: Json; p_species?: string[] }
        Returns: Json
      }
      learning_question_start: {
        Args: { p_attempt: string; p_index: number }
        Returns: Json
      }
      learning_start: {
        Args: { p_lesson: string; p_path: string; p_personal?: boolean }
        Returns: Json
      }
      learning_status: { Args: Record<PropertyKey, never>; Returns: Json }
      match_animal: {
        Args: { p_name: string; p_scientific?: string }
        Returns: {
          category: string
          id: string
          name: string
          rarity: string
          scientific_name: string
        }[]
      }
      match_taxon: {
        Args: { p_name: string; p_scientific?: string }
        Returns: {
          collectible: boolean
          id: string
          main_category: Database["public"]["Enums"]["main_category"]
          rank: Database["public"]["Enums"]["taxon_rank"]
          rarity: string
          scientific_name: string
          vernacular_name: string
        }[]
      }
      moderation_force_apply_capture: {
        Args: { p_capture_id: string; p_payload: Json }
        Returns: undefined
      }
      my_advent_calendars: { Args: Record<PropertyKey, never>; Returns: Json }
      my_category_rank: {
        Args: { p_category: string; p_period?: string; p_scope?: string }
        Returns: {
          captures: number
          rank: number
          total_players: number
        }[]
      }
      my_category_rank_with_movement: {
        Args: { p_category: string; p_period?: string; p_scope?: string }
        Returns: {
          captures: number
          rank: number
          rank_change: number
          total_players: number
        }[]
      }
      my_eclats_wallet: { Args: Record<PropertyKey, never>; Returns: Json }
      my_family: { Args: Record<PropertyKey, never>; Returns: Json }
      my_league: {
        Args: Record<PropertyKey, never>
        Returns: {
          group_size: number
          points: number
          prev_outcome: string
          prev_rank: number
          prev_tier: number
          rank: number
          tier: number
          week_start: string
        }[]
      }
      my_league_upcoming_tier: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      my_premium_access: { Args: Record<PropertyKey, never>; Returns: boolean }
      my_species_progress: {
        Args: Record<PropertyKey, never>
        Returns: {
          rank: number
          species_count: number
          top_percent: number
          total_players: number
        }[]
      }
      my_territory_rank: {
        Args: { p_department: string; p_scope?: string }
        Returns: {
          captures: number
          rank: number
          total_players: number
        }[]
      }
      my_year_pioneer_species: {
        Args: { p_year: number }
        Returns: {
          animal_name: string
          rank: number
        }[]
      }
      nearby_searches_remaining_today: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      nearby_sightings: {
        Args: { p_lat: number; p_lng: number; p_radius_km?: number }
        Returns: {
          animal_name: string
          category: string
          distance_km: number
          lat: number
          lng: number
          locked: boolean
          rarity: string
          scientific_name: string
          seen_at: string
          sightings: number
        }[]
      }
      normalize_animal_label: { Args: { p_label: string }; Returns: string }
      pause_background_job: {
        Args: { p_job_key: string; p_reason: string }
        Returns: undefined
      }
      premium_quest_preview: {
        Args: Record<PropertyKey, never>
        Returns: {
          description: string
          quest_type: string
          target: number
          title: string
          xp_reward: number
        }[]
      }
      premium_quest_template: { Args: { p_week?: string }; Returns: string }
      premium_user_ids: {
        Args: { p_user_ids: string[] }
        Returns: {
          user_id: string
        }[]
      }
      profile_mentions_other_species: {
        Args: { p_target: string; p_text: string }
        Returns: boolean
      }
      profile_total_xp: {
        Args: { p_level: number; p_xp: number }
        Returns: number
      }
      progress_taxon: { Args: { p_taxon_id: string }; Returns: string }
      rare_sightings_near: {
        Args: { p_lat: number; p_lng: number; p_radius_km?: number }
        Returns: {
          animal_name: string
          category: string
          distance_km: number
          lat: number
          lng: number
          rarity: string
          scientific_name: string
          seen_at: string
        }[]
      }
      rarity_floor_for_iucn: { Args: { p_status: string }; Returns: number }
      rarity_from_rank: { Args: { p_rank: number }; Returns: string }
      rarity_pool_category: { Args: { p_category: string }; Returns: string }
      rarity_rank: { Args: { p_rarity: string }; Returns: number }
      rarity_tier_for_observations: {
        Args: { p_category: string; p_count: number }
        Returns: string
      }
      reclassify_exact_generic_capture: {
        Args: { p_capture_id: string; p_target_id: string }
        Returns: Json
      }
      reclassify_generic_capture_to_reference: {
        Args: { p_batch: string; p_capture_id: string; p_target_id: string }
        Returns: Json
      }
      recompute_profile_counters: {
        Args: { p_user_id: string }
        Returns: undefined
      }
      record_capture_attempt: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      record_nearby_search: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      refresh_collection_membership: {
        Args: { p_collection_id?: string }
        Returns: number
      }
      refresh_species_finder_key: { Args: { _key: string }; Returns: undefined }
      refund_ai_analysis: {
        Args: { p_request: string; p_user: string }
        Returns: boolean
      }
      refund_capture_attempt: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      register_native_push_device: {
        Args: { p_platform: string; p_token: string; p_user: string }
        Returns: undefined
      }
      release_background_job: {
        Args: { p_error?: string; p_job_key: string; p_resume?: boolean }
        Returns: undefined
      }
      remove_family_member: { Args: { p_user: string }; Returns: undefined }
      request_capture_correction: {
        Args: {
          p_capture: string
          p_name: string
          p_note?: string
          p_scientific?: string
        }
        Returns: Json
      }
      request_contest_winner_notification: {
        Args: { p_week: string }
        Returns: number
      }
      resolve_species_identity: {
        Args: { p_name: string; p_scientific: string }
        Returns: {
          matched: boolean
          name: string
          scientific_name: string
        }[]
      }
      resolve_species_identity_plural: {
        Args: { p_name: string }
        Returns: {
          name: string
          scientific_name: string
        }[]
      }
      revoke_family_invitation: {
        Args: { p_invitation: string }
        Returns: undefined
      }
      reward_city_match: {
        Args: { p_name: string; p_rule: string }
        Returns: boolean
      }
      reward_eligibility: {
        Args: { p_badge_id: string; p_timezone?: string }
        Returns: number
      }
      reward_normalize: { Args: { p_text: string }; Returns: string }
      reward_species_group: {
        Args: { p_category: string; p_name: string; p_scientific: string }
        Returns: string
      }
      settle_league_group: { Args: { p_group_id: string }; Returns: undefined }
      singular_animal_label: { Args: { p: string }; Returns: string }
      species_core_label: { Args: { p: string }; Returns: string }
      species_finder_count: {
        Args: { _name: string; _scientific?: string }
        Returns: number
      }
      species_finder_counts: {
        Args: Record<PropertyKey, never>
        Returns: {
          animal_key: string
          finders: number
        }[]
      }
      species_label_distance: {
        Args: { p_left: string; p_right: string }
        Returns: number
      }
      species_names_en: {
        Args: Record<PropertyKey, never>
        Returns: {
          name: string
          name_en: string
        }[]
      }
      species_profile_en: {
        Args: { p_name: string; p_scientific?: string }
        Returns: {
          description_en: string
          diet_en: string
          fun_fact_en: string
          habitat_en: string
        }[]
      }
      species_profile_for: {
        Args: { p_name: string; p_scientific?: string }
        Returns: {
          animal_name: string
          conservation: string
          description: string
          diet: string
          fun_fact: string
          habitat: string
          scientific_name: string
        }[]
      }
      species_profile_identity_matches: {
        Args: {
          p_name: string
          p_profile_name: string
          p_profile_scientific: string
          p_scientific: string
        }
        Returns: boolean
      }
      species_translation_progress: {
        Args: Record<PropertyKey, never>
        Returns: {
          total: number
          translated: number
        }[]
      }
      staff_ensure_bestiary_animal: {
        Args: { p_name: string; p_scientific?: string }
        Returns: {
          id: string
          name: string
          scientific_name: string
        }[]
      }
      strip_label_parenthetical: { Args: { p_label: string }; Returns: string }
      submit_contest_photo: { Args: { p_capture_id: string }; Returns: string }
      territory_leaderboard: {
        Args: { p_department: string; p_limit?: number; p_scope?: string }
        Returns: {
          avatar_url: string
          captures: number
          display_name: string
          is_me: boolean
          rank: number
          user_id: string
          username: string
        }[]
      }
      tick_contest_results: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      top_captured_species: {
        Args: { p_limit?: number }
        Returns: {
          animal_name: string
          captures: number
          category: string
          iucn_status: string
          rarity: string
          scientific_name: string
        }[]
      }
      try_claim_notification: {
        Args: { p_key: string; p_ttl_seconds?: number }
        Returns: boolean
      }
      upsert_species_profile: {
        Args: {
          p_conservation: string
          p_description: string
          p_diet: string
          p_fun_fact: string
          p_habitat: string
          p_name: string
          p_scientific: string
        }
        Returns: undefined
      }
      verified_iucn_status: { Args: { p_name: string }; Returns: string }
      withdraw_contest_photo: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      xp_leaderboard: {
        Args: { p_limit?: number; p_period?: string; p_scope?: string }
        Returns: {
          avatar_url: string
          display_name: string
          is_me: boolean
          rank: number
          total_players: number
          user_id: string
          username: string
          xp: number
        }[]
      }
      xp_leaderboard_v2: {
        Args: { p_limit?: number; p_period?: string; p_scope?: string }
        Returns: {
          avatar_url: string
          captures: number
          display_name: string
          is_me: boolean
          rank: number
          total_players: number
          user_id: string
          username: string
          xp: number
        }[]
      }
      xp_needed_for_level: { Args: { p_level: number }; Returns: number }
    }
    Enums: {
      app_role: "admin" | "moderator" | "user"
      main_category:
        | "Mammifères"
        | "Oiseaux"
        | "Reptiles"
        | "Amphibiens"
        | "Poissons"
        | "Insectes"
        | "Arachnides"
        | "Crustacés"
        | "Mollusques"
        | "Échinodermes"
        | "Cnidaires"
        | "Autres invertébrés"
      taxon_rank: "group" | "species" | "subspecies" | "breed"
      taxon_scope: "france" | "monde"
      taxon_status: "validated" | "pending" | "deprecated"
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
      app_role: ["admin", "moderator", "user"],
      main_category: [
        "Mammifères",
        "Oiseaux",
        "Reptiles",
        "Amphibiens",
        "Poissons",
        "Insectes",
        "Arachnides",
        "Crustacés",
        "Mollusques",
        "Échinodermes",
        "Cnidaires",
        "Autres invertébrés",
      ],
      taxon_rank: ["group", "species", "subspecies", "breed"],
      taxon_scope: ["france", "monde"],
      taxon_status: ["validated", "pending", "deprecated"],
    },
  },
} as const
