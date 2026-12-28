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
    PostgrestVersion: "17.2"
  }
  public: {
    Tables: {
      agencies: {
        Row: {
          announcement: string
          created_at: string
          id: string
          logo_url: string | null
          name: string
          owner_id: string
          public_id: number
          status: string
        }
        ComputedFields: never
        Insert: {
          announcement?: string
          created_at?: string
          id?: string
          logo_url?: string | null
          name: string
          owner_id: string
          public_id?: number
          status?: string
        }
        Update: {
          announcement?: string
          created_at?: string
          id?: string
          logo_url?: string | null
          name?: string
          owner_id?: string
          public_id?: number
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "agencies_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: true
            referencedRelation: "charisma_ranking"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agencies_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      agency_exits: {
        Row: {
          left_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          left_at?: string
          user_id: string
        }
        Update: {
          left_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "agency_exits_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "charisma_ranking"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agency_exits_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      agency_members: {
        Row: {
          agency_id: string
          joined_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          agency_id: string
          joined_at?: string
          user_id: string
        }
        Update: {
          agency_id?: string
          joined_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "agency_members_agency_id_fkey"
            columns: ["agency_id"]
            isOneToOne: false
            referencedRelation: "agencies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agency_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "charisma_ranking"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agency_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      agency_requests: {
        Row: {
          agency_id: string
          created_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          agency_id: string
          created_at?: string
          user_id: string
        }
        Update: {
          agency_id?: string
          created_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "agency_requests_agency_id_fkey"
            columns: ["agency_id"]
            isOneToOne: false
            referencedRelation: "agencies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agency_requests_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "charisma_ranking"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agency_requests_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      agent_balances: {
        Row: {
          balance: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          balance?: number
          user_id: string
        }
        Update: {
          balance?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "agent_balances_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "recharge_agents"
            referencedColumns: ["user_id"]
          },
        ]
      }
      agent_transfers: {
        Row: {
          agent_id: string
          coins: number
          created_at: string
          id: string
          recipient_id: string
        }
        ComputedFields: never
        Insert: {
          agent_id: string
          coins: number
          created_at?: string
          id?: string
          recipient_id: string
        }
        Update: {
          agent_id?: string
          coins?: number
          created_at?: string
          id?: string
          recipient_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "agent_transfers_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "charisma_ranking"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_transfers_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_transfers_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "charisma_ranking"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_transfers_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      cp_links: {
        Row: {
          accepted: boolean
          created_at: string
          partner_id: string
          requester_id: string
        }
        ComputedFields: never
        Insert: {
          accepted?: boolean
          created_at?: string
          partner_id: string
          requester_id: string
        }
        Update: {
          accepted?: boolean
          created_at?: string
          partner_id?: string
          requester_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cp_links_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "charisma_ranking"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cp_links_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cp_links_requester_id_fkey"
            columns: ["requester_id"]
            isOneToOne: false
            referencedRelation: "charisma_ranking"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cp_links_requester_id_fkey"
            columns: ["requester_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      daily_checkins: {
        Row: {
          day: number
          last_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          day?: number
          last_at?: string
          user_id: string
        }
        Update: {
          day?: number
          last_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "daily_checkins_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "charisma_ranking"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "daily_checkins_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      direct_messages: {
        Row: {
          body: string
          created_at: string
          id: string
          read_at: string | null
          recipient_id: string
          sender_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          id?: string
          read_at?: string | null
          recipient_id: string
          sender_id: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          read_at?: string | null
          recipient_id?: string
          sender_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "direct_messages_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "charisma_ranking"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "direct_messages_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "direct_messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "charisma_ranking"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "direct_messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      events: {
        Row: {
          art: string
          created_at: string
          ends_on: string
          id: string
          starts_on: string
          title: string
        }
        ComputedFields: never
        Insert: {
          art?: string
          created_at?: string
          ends_on: string
          id?: string
          starts_on: string
          title: string
        }
        Update: {
          art?: string
          created_at?: string
          ends_on?: string
          id?: string
          starts_on?: string
          title?: string
        }
        Relationships: []
      }
      families: {
        Row: {
          announcement: string
          approval_required: boolean
          badge: string
          badge_changed_at: string | null
          created_at: string
          id: string
          logo_url: string | null
          name: string
          name_changed_at: string | null
          owner_id: string
          public_id: number
          statement: string
        }
        ComputedFields: never
        Insert: {
          announcement?: string
          approval_required?: boolean
          badge: string
          badge_changed_at?: string | null
          created_at?: string
          id?: string
          logo_url?: string | null
          name: string
          name_changed_at?: string | null
          owner_id: string
          public_id?: number
          statement?: string
        }
        Update: {
          announcement?: string
          approval_required?: boolean
          badge?: string
          badge_changed_at?: string | null
          created_at?: string
          id?: string
          logo_url?: string | null
          name?: string
          name_changed_at?: string | null
          owner_id?: string
          public_id?: number
          statement?: string
        }
        Relationships: [
          {
            foreignKeyName: "families_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: true
            referencedRelation: "charisma_ranking"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "families_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      family_members: {
        Row: {
          family_id: string
          joined_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          family_id: string
          joined_at?: string
          user_id: string
        }
        Update: {
          family_id?: string
          joined_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "family_members_family_id_fkey"
            columns: ["family_id"]
            isOneToOne: false
            referencedRelation: "families"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "family_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "charisma_ranking"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "family_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      family_requests: {
        Row: {
          created_at: string
          family_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          family_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          family_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "family_requests_family_id_fkey"
            columns: ["family_id"]
            isOneToOne: false
            referencedRelation: "families"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "family_requests_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "charisma_ranking"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "family_requests_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      moment_likes: {
        Row: {
          created_at: string
          moment_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          moment_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          moment_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "moment_likes_moment_id_fkey"
            columns: ["moment_id"]
            isOneToOne: false
            referencedRelation: "moments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "moment_likes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "charisma_ranking"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "moment_likes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      moments: {
        Row: {
          author_id: string
          body: string
          created_at: string
          id: string
          image_paths: string[]
          topic: string | null
        }
        ComputedFields: never
        Insert: {
          author_id: string
          body: string
          created_at?: string
          id?: string
          image_paths?: string[]
          topic?: string | null
        }
        Update: {
          author_id?: string
          body?: string
          created_at?: string
          id?: string
          image_paths?: string[]
          topic?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "moments_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "charisma_ranking"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "moments_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profile_photos: {
        Row: {
          created_at: string
          path: string
          slot: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          path: string
          slot: number
          user_id: string
        }
        Update: {
          created_at?: string
          path?: string
          slot?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "profile_photos_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "charisma_ranking"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "profile_photos_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar: string | null
          avatar_url: string | null
          country: string | null
          metadata: Json
          setup_complete: boolean
          setup_step: string
          bio: string
          birthday: string | null
          created_at: string
          display_name: string
          gender: string | null
          id: string
          public_id: number
          uid: number
          name_color: string | null
          id_color: string | null
        }
        ComputedFields: never
        Insert: {
          avatar?: string | null
          avatar_url?: string | null
          country?: string | null
          metadata?: Json
          setup_complete?: boolean
          setup_step?: string
          bio?: string
          birthday?: string | null
          created_at?: string
          display_name?: string
          gender?: string | null
          id: string
          public_id?: number
          uid?: number
          name_color?: string | null
          id_color?: string | null
        }
        Update: {
          avatar?: string | null
          country?: string | null
          metadata?: Json
          setup_complete?: boolean
          setup_step?: string
          avatar_url?: string | null
          bio?: string
          birthday?: string | null
          created_at?: string
          display_name?: string
          gender?: string | null
          id?: string
          public_id?: number
          uid?: number
          name_color?: string | null
          id_color?: string | null
        }
        Relationships: []
      }
      recharge_agents: {
        Row: {
          active: boolean
          contact: string
          created_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          contact?: string
          created_at?: string
          user_id: string
        }
        Update: {
          active?: boolean
          contact?: string
          created_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "recharge_agents_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "charisma_ranking"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recharge_agents_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      recharge_requests: {
        Row: {
          coins: number
          created_at: string
          decided_at: string | null
          decided_by: string | null
          id: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          coins: number
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          id?: string
          status?: string
          user_id: string
        }
        Update: {
          coins?: number
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          id?: string
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "recharge_requests_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "charisma_ranking"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recharge_requests_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      room_follows: {
        Row: {
          created_at: string
          room_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          room_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          room_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "room_follows_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "rooms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "room_follows_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "charisma_ranking"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "room_follows_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      rooms: {
        Row: {
          created_at: string
          id: string
          name: string
          owner_id: string
          public_id: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
          owner_id: string
          public_id?: number
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          owner_id?: string
          public_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "rooms_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: true
            referencedRelation: "charisma_ranking"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rooms_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      store_items: {
        Row: {
          category: string
          days: number
          id: string
          price: number
        }
        ComputedFields: never
        Insert: {
          category: string
          days?: number
          id: string
          price: number
        }
        Update: {
          category?: string
          days?: number
          id?: string
          price?: number
        }
        Relationships: []
      }
      suggestions: {
        Row: {
          body: string
          created_at: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          id?: string
          user_id: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "suggestions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "charisma_ranking"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "suggestions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_bans: {
        Row: {
          banned_by: string
          created_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          banned_by: string
          created_at?: string
          user_id: string
        }
        Update: {
          banned_by?: string
          created_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_bans_banned_by_fkey"
            columns: ["banned_by"]
            isOneToOne: false
            referencedRelation: "charisma_ranking"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_bans_banned_by_fkey"
            columns: ["banned_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_bans_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "charisma_ranking"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_bans_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_blocks: {
        Row: {
          blocked_id: string
          blocker_id: string
          created_at: string
        }
        ComputedFields: never
        Insert: {
          blocked_id: string
          blocker_id: string
          created_at?: string
        }
        Update: {
          blocked_id?: string
          blocker_id?: string
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_blocks_blocked_id_fkey"
            columns: ["blocked_id"]
            isOneToOne: false
            referencedRelation: "charisma_ranking"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_blocks_blocked_id_fkey"
            columns: ["blocked_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_blocks_blocker_id_fkey"
            columns: ["blocker_id"]
            isOneToOne: false
            referencedRelation: "charisma_ranking"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_blocks_blocker_id_fkey"
            columns: ["blocker_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_follows: {
        Row: {
          created_at: string
          followed_id: string
          follower_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          followed_id: string
          follower_id: string
        }
        Update: {
          created_at?: string
          followed_id?: string
          follower_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_follows_followed_id_fkey"
            columns: ["followed_id"]
            isOneToOne: false
            referencedRelation: "charisma_ranking"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_follows_followed_id_fkey"
            columns: ["followed_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_follows_follower_id_fkey"
            columns: ["follower_id"]
            isOneToOne: false
            referencedRelation: "charisma_ranking"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_follows_follower_id_fkey"
            columns: ["follower_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_items: {
        Row: {
          created_at: string
          expires_at: string
          item_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at: string
          item_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          expires_at?: string
          item_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_items_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "store_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_items_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "charisma_ranking"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_items_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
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
      user_settings: {
        Row: {
          notify_follows: boolean
          notify_likes: boolean
          notify_messages: boolean
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          notify_follows?: boolean
          notify_likes?: boolean
          notify_messages?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          notify_follows?: boolean
          notify_likes?: boolean
          notify_messages?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_settings_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "charisma_ranking"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_settings_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_vip: {
        Row: {
          expires_at: string
          level: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          expires_at: string
          level: number
          updated_at?: string
          user_id: string
        }
        Update: {
          expires_at?: string
          level?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_vip_level_fkey"
            columns: ["level"]
            isOneToOne: false
            referencedRelation: "vip_levels"
            referencedColumns: ["level"]
          },
          {
            foreignKeyName: "user_vip_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "charisma_ranking"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_vip_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      vip_levels: {
        Row: {
          days: number
          level: number
          price: number
        }
        ComputedFields: never
        Insert: {
          days?: number
          level: number
          price: number
        }
        Update: {
          days?: number
          level?: number
          price?: number
        }
        Relationships: []
      }
      wallets: {
        Row: {
          coins: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          coins?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          coins?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "wallets_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "charisma_ranking"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wallets_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      charisma_ranking: {
        Row: {
          avatar_url: string | null
          charisma: number | null
          display_name: string | null
          id: string | null
          public_id: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      moment_topics: {
        Row: {
          moments: number | null
          topic: string | null
        }
        ComputedFields: never
        Relationships: []
      }
    }
    Functions: {
      save_my_id_password: {
        Args: { p_password: string }
        Returns: boolean
      }
      verify_id_password: {
        Args: { p_uid: string; p_password: string }
        Returns: string
      }
      join_room: {
        Args: { p_room_id: string; p_password?: string | null }
        Returns: Json
      }
      set_room_password: {
        Args: { p_room_id: string; p_password: string | null }
        Returns: boolean
      }
      admin_activate_agency: {
        Args: { _name: string; _public_id: number }
        Returns: string
      }
      admin_fund_agent: {
        Args: { _coins: number; _user_id: string }
        Returns: number
      }
      admin_set_agent: {
        Args: { _active: boolean; _public_id: number }
        Returns: string
      }
      agency_member_stats: {
        Args: { _agency_id: string; _days?: number }
        Returns: {
          avatar_url: string
          display_name: string
          joined_at: string
          likes: number
          moments: number
          public_id: number
          user_id: string
        }[]
      }
      agent_transfer: {
        Args: { _coins: number; _public_id: number }
        Returns: number
      }
      buy_store_item: { Args: { _item_id: string }; Returns: string }
      buy_vip: { Args: { _level: number }; Returns: string }
      can_message: { Args: { _recipient: string }; Returns: boolean }
      daily_check_in: { Args: Record<PropertyKey, never>; Returns: number }
      decide_recharge: {
        Args: { _approve: boolean; _request_id: string }
        Returns: string
      }
      family_member_stats: {
        Args: { _family_id: string }
        Returns: {
          joined_at: string
          likes: number
          moments: number
          user_id: string
        }[]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      my_conversations: {
        Args: Record<PropertyKey, never>
        Returns: {
          avatar_url: string
          body: string
          created_at: string
          display_name: string
          from_me: boolean
          unread: number
          user_id: string
        }[]
      }
      my_friends: {
        Args: Record<PropertyKey, never>
        Returns: {
          avatar_url: string
          display_name: string
          public_id: number
          user_id: string
        }[]
      }
      spend_coins: {
        Args: { _amount: number; _user_id: string }
        Returns: undefined
      }
    }
    Enums: {
      app_role: "admin" | "moderator" | "user"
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
    },
  },
} as const
