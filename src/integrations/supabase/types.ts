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
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      jenis_bantuan: {
        Row: {
          aktif: boolean
          created_at: string
          deskripsi: string
          id: string
          kategori: string
          kuota: number
          nama: string
          nominal: number
          periode: string
          syarat: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          aktif?: boolean
          created_at?: string
          deskripsi?: string
          id?: string
          kategori?: string
          kuota?: number
          nama: string
          nominal?: number
          periode?: string
          syarat?: string
          updated_at?: string
        }
        Update: {
          aktif?: boolean
          created_at?: string
          deskripsi?: string
          id?: string
          kategori?: string
          kuota?: number
          nama?: string
          nominal?: number
          periode?: string
          syarat?: string
          updated_at?: string
        }
        Relationships: []
      }
      penerima_bantuan: {
        Row: {
          alamat: string
          created_at: string
          id: string
          jenis_bantuan_id: string
          keterangan: string | null
          nama: string
          nik: string
          nominal: number
          pengajuan_id: string | null
          rt_rw: string
          status_penyaluran: string
          tanggal_penyaluran: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          alamat?: string
          created_at?: string
          id?: string
          jenis_bantuan_id: string
          keterangan?: string | null
          nama: string
          nik?: string
          nominal?: number
          pengajuan_id?: string | null
          rt_rw?: string
          status_penyaluran?: string
          tanggal_penyaluran?: string | null
          updated_at?: string
        }
        Update: {
          alamat?: string
          created_at?: string
          id?: string
          jenis_bantuan_id?: string
          keterangan?: string | null
          nama?: string
          nik?: string
          nominal?: number
          pengajuan_id?: string | null
          rt_rw?: string
          status_penyaluran?: string
          tanggal_penyaluran?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "penerima_bantuan_jenis_bantuan_id_fkey"
            columns: ["jenis_bantuan_id"]
            isOneToOne: false
            referencedRelation: "jenis_bantuan"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "penerima_bantuan_pengajuan_id_fkey"
            columns: ["pengajuan_id"]
            isOneToOne: true
            referencedRelation: "pengajuan_bantuan"
            referencedColumns: ["id"]
          },
        ]
      }
      pengajuan_bantuan: {
        Row: {
          alamat: string
          alasan: string
          catatan_petugas: string | null
          created_at: string
          id: string
          jenis_bantuan_id: string
          jumlah_tanggungan: number
          nama_pemohon: string
          nik: string
          no_hp: string
          no_kk: string
          nomor: string | null
          pekerjaan: string
          penghasilan: number
          rt_rw: string
          status: Database["public"]["Enums"]["status_pengajuan"]
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          alamat: string
          alasan?: string
          catatan_petugas?: string | null
          created_at?: string
          id?: string
          jenis_bantuan_id: string
          jumlah_tanggungan?: number
          nama_pemohon: string
          nik: string
          no_hp?: string
          no_kk?: string
          nomor?: string | null
          pekerjaan?: string
          penghasilan?: number
          rt_rw?: string
          status?: Database["public"]["Enums"]["status_pengajuan"]
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          alamat?: string
          alasan?: string
          catatan_petugas?: string | null
          created_at?: string
          id?: string
          jenis_bantuan_id?: string
          jumlah_tanggungan?: number
          nama_pemohon?: string
          nik?: string
          no_hp?: string
          no_kk?: string
          nomor?: string | null
          pekerjaan?: string
          penghasilan?: number
          rt_rw?: string
          status?: Database["public"]["Enums"]["status_pengajuan"]
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pengajuan_bantuan_jenis_bantuan_id_fkey"
            columns: ["jenis_bantuan_id"]
            isOneToOne: false
            referencedRelation: "jenis_bantuan"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          alamat: string | null
          created_at: string
          email: string | null
          id: string
          nama_lengkap: string
          nik: string | null
          no_hp: string | null
          rt_rw: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          alamat?: string | null
          created_at?: string
          email?: string | null
          id: string
          nama_lengkap?: string
          nik?: string | null
          no_hp?: string | null
          rt_rw?: string | null
          updated_at?: string
        }
        Update: {
          alamat?: string | null
          created_at?: string
          email?: string | null
          id?: string
          nama_lengkap?: string
          nik?: string | null
          no_hp?: string | null
          rt_rw?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      riwayat_verifikasi: {
        Row: {
          catatan: string | null
          created_at: string
          id: string
          nama_petugas: string
          pengajuan_id: string
          petugas_id: string | null
          status_baru: Database["public"]["Enums"]["status_pengajuan"]
          status_lama: Database["public"]["Enums"]["status_pengajuan"] | null
        }
        ComputedFields: never
        Insert: {
          catatan?: string | null
          created_at?: string
          id?: string
          nama_petugas?: string
          pengajuan_id: string
          petugas_id?: string | null
          status_baru: Database["public"]["Enums"]["status_pengajuan"]
          status_lama?: Database["public"]["Enums"]["status_pengajuan"] | null
        }
        Update: {
          catatan?: string | null
          created_at?: string
          id?: string
          nama_petugas?: string
          pengajuan_id?: string
          petugas_id?: string | null
          status_baru?: Database["public"]["Enums"]["status_pengajuan"]
          status_lama?: Database["public"]["Enums"]["status_pengajuan"] | null
        }
        Relationships: [
          {
            foreignKeyName: "riwayat_verifikasi_pengajuan_id_fkey"
            columns: ["pengajuan_id"]
            isOneToOne: false
            referencedRelation: "pengajuan_bantuan"
            referencedColumns: ["id"]
          },
        ]
      }
      transaksi_blockchain: {
        Row: {
          alamat_wallet: string
          catatan: string | null
          created_at: string
          dicatat_oleh: string | null
          diperiksa_at: string
          id: string
          jaringan: string
          jumlah_lamport: number | null
          nama_penerima: string
          penerima_id: string | null
          signature: string
          slot: number | null
          status: string
          user_id: string | null
          waktu_blok: string | null
        }
        ComputedFields: never
        Insert: {
          alamat_wallet: string
          catatan?: string | null
          created_at?: string
          dicatat_oleh?: string | null
          diperiksa_at?: string
          id?: string
          jaringan?: string
          jumlah_lamport?: number | null
          nama_penerima?: string
          penerima_id?: string | null
          signature: string
          slot?: number | null
          status: string
          user_id?: string | null
          waktu_blok?: string | null
        }
        Update: {
          alamat_wallet?: string
          catatan?: string | null
          created_at?: string
          dicatat_oleh?: string | null
          diperiksa_at?: string
          id?: string
          jaringan?: string
          jumlah_lamport?: number | null
          nama_penerima?: string
          penerima_id?: string | null
          signature?: string
          slot?: number | null
          status?: string
          user_id?: string | null
          waktu_blok?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "transaksi_blockchain_penerima_id_fkey"
            columns: ["penerima_id"]
            isOneToOne: false
            referencedRelation: "penerima_bantuan"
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
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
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
      wallet_pengguna: {
        Row: {
          alamat: string
          created_at: string
          jaringan: string
          user_id: string
          verified_at: string
        }
        ComputedFields: never
        Insert: {
          alamat: string
          created_at?: string
          jaringan?: string
          user_id: string
          verified_at?: string
        }
        Update: {
          alamat?: string
          created_at?: string
          jaringan?: string
          user_id?: string
          verified_at?: string
        }
        Relationships: []
      }
      wallet_tantangan: {
        Row: {
          alamat: string
          expires_at: string
          nonce: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          alamat: string
          expires_at: string
          nonce: string
          user_id: string
        }
        Update: {
          alamat?: string
          expires_at?: string
          nonce?: string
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
      ubah_status_pengajuan: {
        Args: {
          _catatan?: string
          _pengajuan_id: string
          _status: Database["public"]["Enums"]["status_pengajuan"]
        }
        Returns: undefined
      }
    }
    Enums: {
      app_role: "admin" | "petugas" | "masyarakat"
      status_pengajuan:
        | "menunggu_verifikasi"
        | "sedang_diproses"
        | "disetujui"
        | "ditolak"
        | "disalurkan"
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
      app_role: ["admin", "petugas", "masyarakat"],
      status_pengajuan: [
        "menunggu_verifikasi",
        "sedang_diproses",
        "disetujui",
        "ditolak",
        "disalurkan",
      ],
    },
  },
} as const
