
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "aliments_perso": {
                  Row: {
                    "donnees": NonNullable<Json>,"id": string,"modifie_le": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "donnees": NonNullable<Json>,"id": string,"modifie_le"?: string,"user_id"?: string
                  }
                  Update: {
                    "donnees"?: NonNullable<Json>,"id"?: string,"modifie_le"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"coach_compteur": {
                  Row: {
                    "jour": string,"nombre": number,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "jour": string,"nombre"?: number,"user_id": string
                  }
                  Update: {
                    "jour"?: string,"nombre"?: number,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"coach_messages": {
                  Row: {
                    "actions": NonNullable<Json>,"auteur": string,"cree_le": string,"id": string,"texte": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actions"?: NonNullable<Json>,"auteur": string,"cree_le"?: string,"id": string,"texte": string,"user_id"?: string
                  }
                  Update: {
                    "actions"?: NonNullable<Json>,"auteur"?: string,"cree_le"?: string,"id"?: string,"texte"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"consentements": {
                  Row: {
                    "accorde": boolean,"id": number,"le": string,"type": string,"user_id": string,"version": string
                  }
                  ComputedFields: never
                  Insert: {
                    "accorde": boolean,"id"?: never,"le"?: string,"type": string,"user_id"?: string,"version": string
                  }
                  Update: {
                    "accorde"?: boolean,"id"?: never,"le"?: string,"type"?: string,"user_id"?: string,"version"?: string
                  }
                  Relationships: [
                    
                  ]
                },"courses": {
                  Row: {
                    "aliment_id": string,"grammes": number,"lundi": string,"modifie_le": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "aliment_id": string,"grammes": number,"lundi": string,"modifie_le"?: string,"user_id"?: string
                  }
                  Update: {
                    "aliment_id"?: string,"grammes"?: number,"lundi"?: string,"modifie_le"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"creatine_jours": {
                  Row: {
                    "jour": string,"modifie_le": string,"prise": boolean,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "jour": string,"modifie_le"?: string,"prise": boolean,"user_id"?: string
                  }
                  Update: {
                    "jour"?: string,"modifie_le"?: string,"prise"?: boolean,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"favoris": {
                  Row: {
                    "aliment_id": string,"modifie_le": string,"ordre": number,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "aliment_id": string,"modifie_le"?: string,"ordre"?: number,"user_id"?: string
                  }
                  Update: {
                    "aliment_id"?: string,"modifie_le"?: string,"ordre"?: number,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"lignes_repas": {
                  Row: {
                    "aliment_id": string,"id": string,"jour": string,"mange": number | null,"modifie_le": string,"ordre": number,"portion": string | null,"prevu": number | null,"repas": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "aliment_id": string,"id": string,"jour": string,"mange"?: number | null,"modifie_le"?: string,"ordre"?: number,"portion"?: string | null,"prevu"?: number | null,"repas": string,"user_id"?: string
                  }
                  Update: {
                    "aliment_id"?: string,"id"?: string,"jour"?: string,"mange"?: number | null,"modifie_le"?: string,"ordre"?: number,"portion"?: string | null,"prevu"?: number | null,"repas"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"menus_aliments": {
                  Row: {
                    "aliment_id": string,"facteur": number | null,"facteur_jour": string | null,"facteur_le": string | null,"maison": boolean | null,"maison_le": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "aliment_id": string,"facteur"?: number | null,"facteur_jour"?: string | null,"facteur_le"?: string | null,"maison"?: boolean | null,"maison_le"?: string | null,"user_id"?: string
                  }
                  Update: {
                    "aliment_id"?: string,"facteur"?: number | null,"facteur_jour"?: string | null,"facteur_le"?: string | null,"maison"?: boolean | null,"maison_le"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"menus_jours": {
                  Row: {
                    "donnees": NonNullable<Json>,"jour": string,"modifie_le": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "donnees": NonNullable<Json>,"jour": string,"modifie_le"?: string,"user_id"?: string
                  }
                  Update: {
                    "donnees"?: NonNullable<Json>,"jour"?: string,"modifie_le"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"menus_recettes": {
                  Row: {
                    "avis": number | null,"avis_le": string | null,"mange_le": string | null,"recette": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "avis"?: number | null,"avis_le"?: string | null,"mange_le"?: string | null,"recette": string,"user_id"?: string
                  }
                  Update: {
                    "avis"?: number | null,"avis_le"?: string | null,"mange_le"?: string | null,"recette"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"notif_abonnements": {
                  Row: {
                    "auth": string,"endpoint": string,"fuseau": string | null,"modifie_le": string,"p256dh": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "auth": string,"endpoint": string,"fuseau"?: string | null,"modifie_le"?: string,"p256dh": string,"user_id"?: string
                  }
                  Update: {
                    "auth"?: string,"endpoint"?: string,"fuseau"?: string | null,"modifie_le"?: string,"p256dh"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"notif_cle_cron": {
                  Row: {
                    "adresse": string | null,"id": number,"secret": string
                  }
                  ComputedFields: never
                  Insert: {
                    "adresse"?: string | null,"id": number,"secret": string
                  }
                  Update: {
                    "adresse"?: string | null,"id"?: number,"secret"?: string
                  }
                  Relationships: [
                    
                  ]
                },"notif_prevues": {
                  Row: {
                    "cle": string,"envoyee": string | null,"expire": string,"fuseau": string,"jour_envoi": string | null,"lien": string,"quand": string,"texte": string,"titre": string,"type": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "cle": string,"envoyee"?: string | null,"expire": string,"fuseau": string,"jour_envoi"?: string | null,"lien": string,"quand": string,"texte": string,"titre": string,"type": string,"user_id"?: string
                  }
                  Update: {
                    "cle"?: string,"envoyee"?: string | null,"expire"?: string,"fuseau"?: string,"jour_envoi"?: string | null,"lien"?: string,"quand"?: string,"texte"?: string,"titre"?: string,"type"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"pesees": {
                  Row: {
                    "jour": string,"kg": number,"modifie_le": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "jour": string,"kg": number,"modifie_le"?: string,"user_id"?: string
                  }
                  Update: {
                    "jour"?: string,"kg"?: number,"modifie_le"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"photos_compteur": {
                  Row: {
                    "jour": string,"nombre": number,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "jour": string,"nombre"?: number,"user_id": string
                  }
                  Update: {
                    "jour"?: string,"nombre"?: number,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"plats": {
                  Row: {
                    "id": string,"lignes": NonNullable<Json>,"modifie_le": string,"nom": string,"ordre": number,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "id": string,"lignes"?: NonNullable<Json>,"modifie_le"?: string,"nom": string,"ordre"?: number,"user_id"?: string
                  }
                  Update: {
                    "id"?: string,"lignes"?: NonNullable<Json>,"modifie_le"?: string,"nom"?: string,"ordre"?: number,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"profils": {
                  Row: {
                    "donnees": NonNullable<Json>,"modifie_le": string,"parties_le": NonNullable<Json>,"recommence_le": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "donnees"?: NonNullable<Json>,"modifie_le"?: string,"parties_le"?: NonNullable<Json>,"recommence_le"?: string | null,"user_id"?: string
                  }
                  Update: {
                    "donnees"?: NonNullable<Json>,"modifie_le"?: string,"parties_le"?: NonNullable<Json>,"recommence_le"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"references_sport": {
                  Row: {
                    "cle": string,"saisie": Json | null,"saisie_le": string | null,"seance": Json | null,"seance_le": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "cle": string,"saisie"?: Json | null,"saisie_le"?: string | null,"seance"?: Json | null,"seance_le"?: string | null,"user_id"?: string
                  }
                  Update: {
                    "cle"?: string,"saisie"?: Json | null,"saisie_le"?: string | null,"seance"?: Json | null,"seance_le"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"seance_en_cours": {
                  Row: {
                    "donnees": NonNullable<Json>,"modifie_le": string,"seance_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "donnees": NonNullable<Json>,"modifie_le"?: string,"seance_id": string,"user_id"?: string
                  }
                  Update: {
                    "donnees"?: NonNullable<Json>,"modifie_le"?: string,"seance_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"seances_sport": {
                  Row: {
                    "donnees": NonNullable<Json>,"id": string,"jour": string,"modifie_le": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "donnees": NonNullable<Json>,"id": string,"jour": string,"modifie_le"?: string,"user_id"?: string
                  }
                  Update: {
                    "donnees"?: NonNullable<Json>,"id"?: string,"jour"?: string,"modifie_le"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"semaines_sport": {
                  Row: {
                    "donnees": NonNullable<Json>,"lundi": string,"modifie_le": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "donnees": NonNullable<Json>,"lundi": string,"modifie_le"?: string,"user_id"?: string
                  }
                  Update: {
                    "donnees"?: NonNullable<Json>,"lundi"?: string,"modifie_le"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"suppressions": {
                  Row: {
                    "cle": string,"nom_table": string,"quand": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "cle": string,"nom_table": string,"quand": string,"user_id"?: string
                  }
                  Update: {
                    "cle"?: string,"nom_table"?: string,"quand"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"whoop_connexions": {
                  Row: {
                    "a_renouveler": boolean,"access_token": string,"connecte_le": string,"derniere_synchro": string | null,"expire_le": string,"refresh_token": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "a_renouveler"?: boolean,"access_token": string,"connecte_le"?: string,"derniere_synchro"?: string | null,"expire_le": string,"refresh_token"?: string | null,"user_id": string
                  }
                  Update: {
                    "a_renouveler"?: boolean,"access_token"?: string,"connecte_le"?: string,"derniere_synchro"?: string | null,"expire_le"?: string,"refresh_token"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"whoop_donnees": {
                  Row: {
                    "donnees": NonNullable<Json>,"jour": string,"maj_le": string,"type": string,"user_id": string,"whoop_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "donnees": NonNullable<Json>,"jour": string,"maj_le"?: string,"type": string,"user_id": string,"whoop_id": string
                  }
                  Update: {
                    "donnees"?: NonNullable<Json>,"jour"?: string,"maj_le"?: string,"type"?: string,"user_id"?: string,"whoop_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"whoop_etats": {
                  Row: {
                    "cree_le": string,"etat": string,"retour": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "cree_le"?: string,"etat": string,"retour": string,"user_id": string
                  }
                  Update: {
                    "cree_le"?: string,"etat"?: string,"retour"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "coach_compter":
{ Args: { "p_jour": string,"p_max": number,"p_user": string }; Returns: number
                           },
"enregistrer_modifications":
{ Args: { "p_modifs": Json }; Returns: Json
                           },
"photo_compter":
{ Args: { "p_jour": string,"p_max": number,"p_user": string }; Returns: number
                           },
"photo_rendre":
{ Args: { "p_jour": string,"p_user": string }; Returns: undefined
                           },
"programmer_rappels":
{ Args: { "p_rappels": Json }; Returns: undefined
                           },
"recommencer_installation":
{ Args: { "p_donnees": Json }; Returns: undefined
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "public": {
          Enums: {
            
          }
        }
} as const
