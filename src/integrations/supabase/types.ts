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
      agenda_items: {
        Row: {
          concluido_em: string | null
          created_at: string
          data_agenda: string
          descricao: string
          hora: string | null
          id: string
          lead_id: string | null
          local: string | null
          status: string
          tipo: string
          titulo: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          concluido_em?: string | null
          created_at?: string
          data_agenda: string
          descricao?: string
          hora?: string | null
          id?: string
          lead_id?: string | null
          local?: string | null
          status?: string
          tipo: string
          titulo: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          concluido_em?: string | null
          created_at?: string
          data_agenda?: string
          descricao?: string
          hora?: string | null
          id?: string
          lead_id?: string | null
          local?: string | null
          status?: string
          tipo?: string
          titulo?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "agenda_items_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
        ]
      }
      lead_activities: {
        Row: {
          created_at: string
          descricao: string
          id: string
          lead_id: string
          tipo: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          descricao: string
          id?: string
          lead_id: string
          tipo: string
          user_id: string
        }
        Update: {
          created_at?: string
          descricao?: string
          id?: string
          lead_id?: string
          tipo?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "lead_activities_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
        ]
      }
      lead_documents: {
        Row: {
          conferido_em: string | null
          doc_key: string
          id: string
          lead_id: string
          recebido_em: string | null
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          conferido_em?: string | null
          doc_key: string
          id?: string
          lead_id: string
          recebido_em?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          conferido_em?: string | null
          doc_key?: string
          id?: string
          lead_id?: string
          recebido_em?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "lead_documents_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
        ]
      }
      lead_follow_up_logs: {
        Row: {
          concluido_em: string
          follow_up_id: string
          id: string
          lead_id: string
          observacoes: string
          proxima_data_gerada: string | null
          resultado: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          concluido_em?: string
          follow_up_id: string
          id?: string
          lead_id: string
          observacoes?: string
          proxima_data_gerada?: string | null
          resultado: string
          user_id?: string
        }
        Update: {
          concluido_em?: string
          follow_up_id?: string
          id?: string
          lead_id?: string
          observacoes?: string
          proxima_data_gerada?: string | null
          resultado?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "lead_follow_up_logs_follow_up_id_fkey"
            columns: ["follow_up_id"]
            isOneToOne: false
            referencedRelation: "lead_follow_ups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lead_follow_up_logs_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
        ]
      }
      lead_follow_ups: {
        Row: {
          created_at: string
          data_inicio: string
          encerrado_em: string | null
          frequencia_dias: number
          horario_preferencial: string | null
          id: string
          lead_id: string
          observacoes: string
          proxima_data: string
          status: string
          tipo: string
          total_concluidos: number
          ultima_interacao_em: string | null
          ultimo_resultado: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          data_inicio: string
          encerrado_em?: string | null
          frequencia_dias: number
          horario_preferencial?: string | null
          id?: string
          lead_id: string
          observacoes?: string
          proxima_data: string
          status?: string
          tipo: string
          total_concluidos?: number
          ultima_interacao_em?: string | null
          ultimo_resultado?: string | null
          updated_at?: string
          user_id?: string
        }
        Update: {
          created_at?: string
          data_inicio?: string
          encerrado_em?: string | null
          frequencia_dias?: number
          horario_preferencial?: string | null
          id?: string
          lead_id?: string
          observacoes?: string
          proxima_data?: string
          status?: string
          tipo?: string
          total_concluidos?: number
          ultima_interacao_em?: string | null
          ultimo_resultado?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "lead_follow_ups_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
        ]
      }
      lead_notes: {
        Row: {
          created_at: string
          id: string
          lead_id: string
          texto: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          lead_id: string
          texto: string
          user_id?: string
        }
        Update: {
          created_at?: string
          id?: string
          lead_id?: string
          texto?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "lead_notes_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
        ]
      }
      leads: {
        Row: {
          bairro: string | null
          bairros_desejados: string | null
          caracteristicas_desejadas: string[]
          cidade: string | null
          composicao_renda: string | null
          created_at: string
          credito_banco: string | null
          credito_data_envio: string | null
          credito_observacoes: string
          credito_pendencia: string
          credito_resultado: string | null
          credito_status: string
          credito_valor_aprovado: number | null
          data_reativacao: string | null
          documentacao_observacoes: string
          email: string | null
          empreendimento: string | null
          empreendimentos_apresentados: string[]
          entrada_disponivel: number | null
          entrada_estimada: number | null
          fgts: number | null
          id: string
          interesse_mcmv: boolean | null
          lembrete: string
          motivo_perda: string | null
          nome: string
          observacoes: string
          origem: string
          possui_dependentes: boolean | null
          possui_entrada: boolean | null
          possui_fgts: boolean | null
          possui_imovel_nome: boolean | null
          previsao_fechamento: string | null
          profissao: string | null
          proximo_contato: string | null
          quartos: number | null
          regiao_desejada: string | null
          renda_familiar: number | null
          situacao_imovel: string | null
          status: string
          telefone: string
          temperatura: string | null
          tempo_trabalho: string | null
          tipo_imovel: string | null
          tipo_renda: string | null
          tipos_imovel: string[]
          updated_at: string
          user_id: string
          vaga_garagem: string | null
          valor_financiado_estimado: number | null
          valor_imovel: number | null
          valor_maximo: number | null
          valor_minimo: number | null
          valor_oportunidade: number | null
        }
        ComputedFields: never
        Insert: {
          bairro?: string | null
          bairros_desejados?: string | null
          caracteristicas_desejadas?: string[]
          cidade?: string | null
          composicao_renda?: string | null
          created_at?: string
          credito_banco?: string | null
          credito_data_envio?: string | null
          credito_observacoes?: string
          credito_pendencia?: string
          credito_resultado?: string | null
          credito_status?: string
          credito_valor_aprovado?: number | null
          data_reativacao?: string | null
          documentacao_observacoes?: string
          email?: string | null
          empreendimento?: string | null
          empreendimentos_apresentados?: string[]
          entrada_disponivel?: number | null
          entrada_estimada?: number | null
          fgts?: number | null
          id?: string
          interesse_mcmv?: boolean | null
          lembrete?: string
          motivo_perda?: string | null
          nome: string
          observacoes?: string
          origem: string
          possui_dependentes?: boolean | null
          possui_entrada?: boolean | null
          possui_fgts?: boolean | null
          possui_imovel_nome?: boolean | null
          previsao_fechamento?: string | null
          profissao?: string | null
          proximo_contato?: string | null
          quartos?: number | null
          regiao_desejada?: string | null
          renda_familiar?: number | null
          situacao_imovel?: string | null
          status?: string
          telefone: string
          temperatura?: string | null
          tempo_trabalho?: string | null
          tipo_imovel?: string | null
          tipo_renda?: string | null
          tipos_imovel?: string[]
          updated_at?: string
          user_id?: string
          vaga_garagem?: string | null
          valor_financiado_estimado?: number | null
          valor_imovel?: number | null
          valor_maximo?: number | null
          valor_minimo?: number | null
          valor_oportunidade?: number | null
        }
        Update: {
          bairro?: string | null
          bairros_desejados?: string | null
          caracteristicas_desejadas?: string[]
          cidade?: string | null
          composicao_renda?: string | null
          created_at?: string
          credito_banco?: string | null
          credito_data_envio?: string | null
          credito_observacoes?: string
          credito_pendencia?: string
          credito_resultado?: string | null
          credito_status?: string
          credito_valor_aprovado?: number | null
          data_reativacao?: string | null
          documentacao_observacoes?: string
          email?: string | null
          empreendimento?: string | null
          empreendimentos_apresentados?: string[]
          entrada_disponivel?: number | null
          entrada_estimada?: number | null
          fgts?: number | null
          id?: string
          interesse_mcmv?: boolean | null
          lembrete?: string
          motivo_perda?: string | null
          nome?: string
          observacoes?: string
          origem?: string
          possui_dependentes?: boolean | null
          possui_entrada?: boolean | null
          possui_fgts?: boolean | null
          possui_imovel_nome?: boolean | null
          previsao_fechamento?: string | null
          profissao?: string | null
          proximo_contato?: string | null
          quartos?: number | null
          regiao_desejada?: string | null
          renda_familiar?: number | null
          situacao_imovel?: string | null
          status?: string
          telefone?: string
          temperatura?: string | null
          tempo_trabalho?: string | null
          tipo_imovel?: string | null
          tipo_renda?: string | null
          tipos_imovel?: string[]
          updated_at?: string
          user_id?: string
          vaga_garagem?: string | null
          valor_financiado_estimado?: number | null
          valor_imovel?: number | null
          valor_maximo?: number | null
          valor_minimo?: number | null
          valor_oportunidade?: number | null
        }
        Relationships: []
      }
      profiles: {
        Row: {
          creci: string
          foto_path: string | null
          id: string
          nome: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          creci?: string
          foto_path?: string | null
          id: string
          nome?: string
          updated_at?: string
        }
        Update: {
          creci?: string
          foto_path?: string | null
          id?: string
          nome?: string
          updated_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      [_ in never]: never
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
    Enums: {},
  },
} as const
