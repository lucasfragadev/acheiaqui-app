export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Comercio = {
  id: string;
  slug: string | null;
  nome: string;
  categoria: string;
  descricao: string;
  endereco: string;
  bairro: string;
  telefone: string;
  whatsapp: string;
  horario: string;
  imagem_url: string | null;
  imagens_extras: string | null;
  latitude: number | null;
  longitude: number | null;
  website: string;
  instagram: string;
  diretorio_google: string | null;
  ativo: boolean;
  rating_media: number;
  total_avaliacoes: number;
  created_at: string;
  destaque: boolean;
  tipo_destaque: string | null;
  destaque_expira_em: string | null;
  tags: string | null;
  menu_enabled: boolean;
  has_menu: boolean;
  cidade_id: string;
};

export type ComercioInsert = {
  id?: string;
  slug?: string | null;
  nome: string;
  categoria: string;
  descricao?: string | null;
  endereco: string;
  bairro?: string | null;
  telefone?: string | null;
  whatsapp?: string | null;
  horario?: string | null;
  imagem_url?: string | null;
  imagens_extras?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  website?: string | null;
  instagram?: string | null;
  diretorio_google?: string | null;
  ativo?: boolean;
  rating_media?: number;
  total_avaliacoes?: number;
  created_at?: string;
  destaque?: boolean;
  tipo_destaque?: string | null;
  destaque_expira_em?: string | null;
  tags?: string | null;
  menu_enabled?: boolean;
  has_menu?: boolean;
  cidade_id: string;
};

export type ComercioUpdate = Partial<ComercioInsert>;

export type Review = {
  id: string;
  comercio_id: string;
  user_id: string | null;
  rating: number;
  comentario: string;
  nome_usuario: string;
  created_at: string;
  reply_text: string | null;
  replied_by: string | null;
  replied_at: string | null;
  is_business_reply: boolean | null;
  foto_usuario: string | null;
};

export type ReviewInsert = {
  id?: string;
  comercio_id: string;
  user_id?: string | null;
  rating: number;
  comentario?: string | null;
  nome_usuario?: string | null;
  created_at?: string;
  reply_text?: string | null;
  replied_by?: string | null;
  replied_at?: string | null;
  is_business_reply?: boolean | null;
  foto_usuario?: string | null;
};

export type ReviewUpdate = Partial<ReviewInsert>;

export type Usuario = {
  id: string;
  email: string;
  nome: string;
  cpf: string | null;
  telefone: string | null;
  data_nascimento: string | null;
  genero: string | null;
  endereco: string | null;
  bairro: string | null;
  cep: string | null;
  profissao: string | null;
  bio: string | null;
  foto_perfil: string | null;
  preferencias_notificacao: boolean;
  aceita_promocoes: boolean;
  perfil_completo: boolean;
  ativo: boolean;
  created_at: string;
  updated_at: string | null;
};

export type UsuarioInsert = {
  id?: string;
  email: string;
  nome: string;
  cpf?: string | null;
  telefone?: string | null;
  data_nascimento?: string | null;
  genero?: string | null;
  endereco?: string | null;
  bairro?: string | null;
  cep?: string | null;
  profissao?: string | null;
  bio?: string | null;
  foto_perfil?: string | null;
  preferencias_notificacao?: boolean;
  aceita_promocoes?: boolean;
  perfil_completo?: boolean;
  ativo?: boolean;
  created_at?: string;
  updated_at?: string | null;
};

export type UsuarioUpdate = Partial<UsuarioInsert>;

export type BusinessOwner = {
  id: string;
  user_id: string;
  business_id: string;
  is_active: boolean;
  linked_by: string;
  linked_at: string;
  created_at: string;
};

export type BusinessOwnerInsert = {
  id?: string;
  user_id: string;
  business_id: string;
  is_active?: boolean;
  linked_by: string;
  linked_at?: string;
  created_at?: string;
};

export type BusinessOwnerUpdate = Partial<BusinessOwnerInsert>;

export type UserBusiness = {
  business_id: string;
  business_name: string;
  pending_reviews_count: number;
  total_reviews_count: number;
  average_rating: number;
};

export type Cidade = {
  id: string;
  slug: string;
  nome: string;
  uf: string;
  latitude: number;
  longitude: number;
  /** Radius of the Google search area at checkout, from the center */
  raio_busca_km: number;
  /** For the number on the Anuncie page; null when not provided */
  habitantes: number | null;
  ativa: boolean;
  created_at: string;
};

export type CidadeInsert = {
  id?: string;
  slug: string;
  nome: string;
  uf: string;
  latitude: number;
  longitude: number;
  raio_busca_km: number;
  habitantes?: number | null;
  ativa?: boolean;
  created_at?: string;
};

export type CidadeUpdate = Partial<CidadeInsert>;

export type Banner = {
  id: string;
  titulo: string | null;
  subtitulo: string | null;
  imagem: string;
  link: string | null;
  cor_fundo: string;
  cor_texto: string;
  ordem: number;
  ativo: boolean;
  data_inicio: string | null;
  data_fim: string | null;
  created_at: string;
  imagem_fundo: string;
  link_url: string | null;
  cidade_id: string;
};

export type BannerInsert = {
  id?: string;
  titulo?: string | null;
  subtitulo?: string | null;
  imagem?: string | null;
  link?: string | null;
  cor_fundo?: string | null;
  cor_texto?: string | null;
  ordem?: number;
  ativo?: boolean;
  data_inicio?: string | null;
  data_fim?: string | null;
  created_at?: string;
  imagem_fundo?: string | null;
  link_url?: string | null;
  cidade_id: string;
};

export type BannerUpdate = Partial<BannerInsert>;

export type ModalPublicitario = {
  id: string;
  comercio_id: string | null;
  titulo: string;
  subtitulo: string | null;
  descricao: string | null;
  imagem_url: string | null;
  link_destino: string | null;
  cor_fundo: string;
  cor_texto: string;
  data_inicio: string;
  data_fim: string | null;
  ativo: boolean;
  prioridade: number;
  created_at: string;
  frequencia_exibicao: number;
  delay_exibicao: number;
  ordem: number;
  cidade_id: string;
};

export type ModalPublicitarioInsert = {
  id?: string;
  comercio_id?: string | null;
  titulo: string;
  subtitulo?: string | null;
  descricao?: string | null;
  imagem_url?: string | null;
  link_destino?: string | null;
  cor_fundo?: string;
  cor_texto?: string;
  data_inicio?: string;
  data_fim?: string | null;
  ativo?: boolean;
  prioridade?: number;
  created_at?: string;
  frequencia_exibicao?: number;
  delay_exibicao?: number;
  ordem?: number;
  cidade_id: string;
};

export type ModalPublicitarioUpdate = Partial<ModalPublicitarioInsert>;

export type ModalMetrica = {
  id: string;
  modal_id: string | null;
  tipo_evento: "visualizacao" | "clique" | "fechamento";
  user_agent: string | null;
  ip_address: string | null;
  usuario_id: string | null;
  timestamp: string;
  dados_extras: Json | null;
};

export type ModalMetricaInsert = {
  id?: string;
  modal_id?: string | null;
  tipo_evento: "visualizacao" | "clique" | "fechamento";
  user_agent?: string | null;
  ip_address?: string | null;
  usuario_id?: string | null;
  timestamp?: string;
  dados_extras?: Json | null;
};

export type ModalMetricaUpdate = Partial<ModalMetricaInsert>;

export type Favorito = {
  id: string;
  usuario_id: string;
  comercio_id: string;
  created_at: string;
};

export type FavoritoInsert = {
  id?: string;
  usuario_id: string;
  comercio_id: string;
  created_at?: string;
};

export type FavoritoUpdate = Partial<FavoritoInsert>;

export type Admin = {
  id: string;
  user_id: string | null;
  email: string;
  nome: string;
  cargo: string;
  ativo: boolean;
  created_at: string;
};

export type AdminInsert = {
  id?: string;
  user_id?: string | null;
  email: string;
  nome: string;
  cargo?: string;
  ativo?: boolean;
  created_at?: string;
};

export type AdminUpdate = Partial<AdminInsert>;

export type MenuCategory = {
  id: string;
  business_id: string;
  name: string;
  description: string | null;
  display_order: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

export type MenuCategoryInsert = {
  id?: string;
  business_id: string;
  name: string;
  description?: string | null;
  display_order?: number;
  is_active?: boolean;
  created_at?: string;
  updated_at?: string;
};

export type MenuCategoryUpdate = Partial<MenuCategoryInsert>;

export type MenuItem = {
  id: string;
  business_id: string;
  category_id: string | null;
  name: string;
  description: string | null;
  price: number | null;
  image_url: string | null;
  is_available: boolean;
  display_order: number;
  created_at: string;
  updated_at: string;
};

export type MenuItemInsert = {
  id?: string;
  business_id: string;
  category_id?: string | null;
  name: string;
  description?: string | null;
  price?: number | null;
  image_url?: string | null;
  is_available?: boolean;
  display_order?: number;
  created_at?: string;
  updated_at?: string;
};

export type MenuItemUpdate = Partial<MenuItemInsert>;

export type BusinessOrderSettings = {
  business_id: string;
  accepts_delivery: boolean;
  accepts_pickup: boolean;
  delivery_fee: number;
  delivery_fee_second_range_km: number | null;
  delivery_fee_second_range_fee: number | null;
  delivery_fee_third_range_fee: number | null;
  delivery_max_distance_km: number | null;
  minimum_order: number;
  average_delivery_minutes: number | null;
  payment_methods: string[];
  pix_key: string | null;
  pix_key_type: PixKeyType | null;
  pickup_address: string | null;
  is_open_for_orders: boolean;
  created_at: string;
  updated_at: string;
};

export type BusinessOrderSettingsInsert = {
  business_id: string;
  accepts_delivery?: boolean;
  accepts_pickup?: boolean;
  delivery_fee?: number;
  delivery_fee_second_range_km?: number | null;
  delivery_fee_second_range_fee?: number | null;
  delivery_fee_third_range_fee?: number | null;
  delivery_max_distance_km?: number | null;
  minimum_order?: number;
  average_delivery_minutes?: number | null;
  payment_methods?: string[];
  pix_key?: string | null;
  pix_key_type?: PixKeyType | null;
  pickup_address?: string | null;
  is_open_for_orders?: boolean;
  created_at?: string;
  updated_at?: string;
};

export type BusinessOrderSettingsUpdate =
  Partial<BusinessOrderSettingsInsert>;

export type MenuOptionGroup = {
  id: string;
  business_id: string;
  name: string;
  description: string | null;
  min_select: number;
  max_select: number;
  is_required: boolean;
  display_order: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

export type MenuOptionGroupInsert = {
  id?: string;
  business_id: string;
  name: string;
  description?: string | null;
  min_select?: number;
  max_select?: number;
  is_required?: boolean;
  display_order?: number;
  is_active?: boolean;
  created_at?: string;
  updated_at?: string;
};

export type MenuOptionGroupUpdate = Partial<MenuOptionGroupInsert>;

export type MenuItemOptionGroup = {
  id: string;
  item_id: string;
  option_group_id: string;
  display_order: number;
  created_at: string;
};

export type MenuItemOptionGroupInsert = {
  id?: string;
  item_id: string;
  option_group_id: string;
  display_order?: number;
  created_at?: string;
};

export type MenuItemOptionGroupUpdate = Partial<MenuItemOptionGroupInsert>;

export type MenuOption = {
  id: string;
  option_group_id: string;
  name: string;
  description: string | null;
  price_delta: number;
  is_available: boolean;
  display_order: number;
  created_at: string;
  updated_at: string;
};

export type MenuOptionInsert = {
  id?: string;
  option_group_id: string;
  name: string;
  description?: string | null;
  price_delta?: number;
  is_available?: boolean;
  display_order?: number;
  created_at?: string;
  updated_at?: string;
};

export type MenuOptionUpdate = Partial<MenuOptionInsert>;

export type OrderStatus =
  | "created"
  | "received"
  | "preparing"
  | "ready_for_pickup"
  | "out_for_delivery"
  | "delivered"
  | "canceled";

export type FulfillmentType = "delivery" | "pickup";

export type PaymentMethod = "money" | "card_on_delivery" | "pix";
export type PixKeyType = "cpf" | "cnpj" | "phone" | "email" | "random";

export type PaymentStatus =
  | "not_required"
  | "pending"
  | "receipt_sent"
  | "confirmed"
  | "rejected";

export type Order = {
  id: string;
  business_id: string;
  customer_id: string | null;
  access_token: string;
  order_code: string;
  customer_name: string;
  customer_phone: string;
  fulfillment_type: FulfillmentType;
  delivery_address: string | null;
  delivery_neighborhood: string | null;
  delivery_reference: string | null;
  delivery_latitude: number | null;
  delivery_longitude: number | null;
  payment_method: PaymentMethod;
  change_for: number | null;
  payment_receipt_url: string | null;
  payment_status: PaymentStatus;
  payment_receipt_uploaded_at: string | null;
  payment_confirmed_at: string | null;
  payment_rejected_at: string | null;
  payment_rejection_reason: string | null;
  payment_reviewed_by: string | null;
  cancellation_reason: string | null;
  notes: string | null;
  status: OrderStatus;
  subtotal: number;
  delivery_fee: number;
  discount: number;
  total: number;
  created_at: string;
  updated_at: string;
};

export type OrderInsert = {
  id?: string;
  business_id: string;
  customer_id?: string | null;
  access_token: string;
  order_code: string;
  customer_name: string;
  customer_phone: string;
  fulfillment_type: FulfillmentType;
  delivery_address?: string | null;
  delivery_neighborhood?: string | null;
  delivery_reference?: string | null;
  delivery_latitude?: number | null;
  delivery_longitude?: number | null;
  payment_method: PaymentMethod;
  change_for?: number | null;
  payment_receipt_url?: string | null;
  payment_status?: PaymentStatus;
  payment_receipt_uploaded_at?: string | null;
  payment_confirmed_at?: string | null;
  payment_rejected_at?: string | null;
  payment_rejection_reason?: string | null;
  payment_reviewed_by?: string | null;
  cancellation_reason?: string | null;
  notes?: string | null;
  status?: OrderStatus;
  subtotal?: number;
  delivery_fee?: number;
  discount?: number;
  total?: number;
  created_at?: string;
  updated_at?: string;
};

export type OrderUpdate = Partial<OrderInsert>;

export type OrderItem = {
  id: string;
  order_id: string;
  menu_item_id: string | null;
  item_name: string;
  item_description: string | null;
  quantity: number;
  unit_price: number;
  options_total: number;
  total: number;
  notes: string | null;
  created_at: string;
};

export type OrderItemInsert = {
  id?: string;
  order_id: string;
  menu_item_id?: string | null;
  item_name: string;
  item_description?: string | null;
  quantity?: number;
  unit_price?: number;
  options_total?: number;
  total?: number;
  notes?: string | null;
  created_at?: string;
};

export type OrderItemUpdate = Partial<OrderItemInsert>;

export type OrderItemOption = {
  id: string;
  order_item_id: string;
  option_group_name: string;
  option_name: string;
  price_delta: number;
  created_at: string;
};

export type OrderItemOptionInsert = {
  id?: string;
  order_item_id: string;
  option_group_name: string;
  option_name: string;
  price_delta?: number;
  created_at?: string;
};

export type OrderItemOptionUpdate = Partial<OrderItemOptionInsert>;

export type OrderStatusHistory = {
  id: string;
  order_id: string;
  status: OrderStatus;
  changed_by: string | null;
  note: string | null;
  created_at: string;
};

export type OrderStatusHistoryInsert = {
  id?: string;
  order_id: string;
  status: OrderStatus;
  changed_by?: string | null;
  note?: string | null;
  created_at?: string;
};

export type OrderStatusHistoryUpdate = Partial<OrderStatusHistoryInsert>;

type Relationship = {
  foreignKeyName: string;
  columns: string[];
  isOneToOne?: boolean;
  referencedRelation: string;
  referencedColumns: string[];
};

type Table<
  Row extends Record<string, unknown>,
  Insert extends Record<string, unknown>,
  Update extends Record<string, unknown>,
  Relationships extends Relationship[] = [],
> = {
  Row: Row;
  Insert: Insert;
  Update: Update;
  Relationships: Relationships;
};

export type Database = {
  public: {
    Tables: {
      admins: Table<
        Admin,
        AdminInsert,
        AdminUpdate,
        [
          {
            foreignKeyName: "admins_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "usuarios";
            referencedColumns: ["id"];
          },
        ]
      >;
      banners: Table<
        Banner,
        BannerInsert,
        BannerUpdate,
        [
          {
            foreignKeyName: "banners_cidade_id_fkey";
            columns: ["cidade_id"];
            isOneToOne: false;
            referencedRelation: "cidades";
            referencedColumns: ["id"];
          },
        ]
      >;
      business_order_settings: Table<
        BusinessOrderSettings,
        BusinessOrderSettingsInsert,
        BusinessOrderSettingsUpdate,
        [
          {
            foreignKeyName: "business_order_settings_business_id_fkey";
            columns: ["business_id"];
            isOneToOne: true;
            referencedRelation: "comercios";
            referencedColumns: ["id"];
          },
        ]
      >;
      business_owners: Table<
        BusinessOwner,
        BusinessOwnerInsert,
        BusinessOwnerUpdate,
        [
          {
            foreignKeyName: "business_owners_business_id_fkey";
            columns: ["business_id"];
            isOneToOne: false;
            referencedRelation: "comercios";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "business_owners_linked_by_fkey";
            columns: ["linked_by"];
            isOneToOne: false;
            referencedRelation: "usuarios";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "business_owners_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "usuarios";
            referencedColumns: ["id"];
          },
        ]
      >;
      cidades: Table<Cidade, CidadeInsert, CidadeUpdate>;
      comercios: Table<
        Comercio,
        ComercioInsert,
        ComercioUpdate,
        [
          {
            foreignKeyName: "comercios_cidade_id_fkey";
            columns: ["cidade_id"];
            isOneToOne: false;
            referencedRelation: "cidades";
            referencedColumns: ["id"];
          },
        ]
      >;
      favoritos: Table<
        Favorito,
        FavoritoInsert,
        FavoritoUpdate,
        [
          {
            foreignKeyName: "favoritos_comercio_id_fkey";
            columns: ["comercio_id"];
            isOneToOne: false;
            referencedRelation: "comercios";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "favoritos_usuario_id_fkey";
            columns: ["usuario_id"];
            isOneToOne: false;
            referencedRelation: "usuarios";
            referencedColumns: ["id"];
          },
        ]
      >;
      menu_categories: Table<
        MenuCategory,
        MenuCategoryInsert,
        MenuCategoryUpdate,
        [
          {
            foreignKeyName: "menu_categories_business_id_fkey";
            columns: ["business_id"];
            isOneToOne: false;
            referencedRelation: "comercios";
            referencedColumns: ["id"];
          },
        ]
      >;
      menu_items: Table<
        MenuItem,
        MenuItemInsert,
        MenuItemUpdate,
        [
          {
            foreignKeyName: "menu_items_business_id_fkey";
            columns: ["business_id"];
            isOneToOne: false;
            referencedRelation: "comercios";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "menu_items_category_id_fkey";
            columns: ["category_id"];
            isOneToOne: false;
            referencedRelation: "menu_categories";
            referencedColumns: ["id"];
          },
        ]
      >;
      menu_item_option_groups: Table<
        MenuItemOptionGroup,
        MenuItemOptionGroupInsert,
        MenuItemOptionGroupUpdate,
        [
          {
            foreignKeyName: "menu_item_option_groups_item_id_fkey";
            columns: ["item_id"];
            isOneToOne: false;
            referencedRelation: "menu_items";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "menu_item_option_groups_option_group_id_fkey";
            columns: ["option_group_id"];
            isOneToOne: false;
            referencedRelation: "menu_option_groups";
            referencedColumns: ["id"];
          },
        ]
      >;
      menu_option_groups: Table<
        MenuOptionGroup,
        MenuOptionGroupInsert,
        MenuOptionGroupUpdate,
        [
          {
            foreignKeyName: "menu_option_groups_business_id_fkey";
            columns: ["business_id"];
            isOneToOne: false;
            referencedRelation: "comercios";
            referencedColumns: ["id"];
          },
        ]
      >;
      menu_options: Table<
        MenuOption,
        MenuOptionInsert,
        MenuOptionUpdate,
        [
          {
            foreignKeyName: "menu_options_option_group_id_fkey";
            columns: ["option_group_id"];
            isOneToOne: false;
            referencedRelation: "menu_option_groups";
            referencedColumns: ["id"];
          },
        ]
      >;
      modais_publicitarios: Table<
        ModalPublicitario,
        ModalPublicitarioInsert,
        ModalPublicitarioUpdate,
        [
          {
            foreignKeyName: "modais_publicitarios_comercio_id_fkey";
            columns: ["comercio_id"];
            isOneToOne: false;
            referencedRelation: "comercios";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "modais_publicitarios_cidade_id_fkey";
            columns: ["cidade_id"];
            isOneToOne: false;
            referencedRelation: "cidades";
            referencedColumns: ["id"];
          },
        ]
      >;
      modal_metricas: Table<
        ModalMetrica,
        ModalMetricaInsert,
        ModalMetricaUpdate,
        [
          {
            foreignKeyName: "modal_metricas_modal_id_fkey";
            columns: ["modal_id"];
            isOneToOne: false;
            referencedRelation: "modais_publicitarios";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "modal_metricas_usuario_id_fkey";
            columns: ["usuario_id"];
            isOneToOne: false;
            referencedRelation: "usuarios";
            referencedColumns: ["id"];
          },
        ]
      >;
      order_item_options: Table<
        OrderItemOption,
        OrderItemOptionInsert,
        OrderItemOptionUpdate,
        [
          {
            foreignKeyName: "order_item_options_order_item_id_fkey";
            columns: ["order_item_id"];
            isOneToOne: false;
            referencedRelation: "order_items";
            referencedColumns: ["id"];
          },
        ]
      >;
      order_items: Table<
        OrderItem,
        OrderItemInsert,
        OrderItemUpdate,
        [
          {
            foreignKeyName: "order_items_order_id_fkey";
            columns: ["order_id"];
            isOneToOne: false;
            referencedRelation: "orders";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "order_items_menu_item_id_fkey";
            columns: ["menu_item_id"];
            isOneToOne: false;
            referencedRelation: "menu_items";
            referencedColumns: ["id"];
          },
        ]
      >;
      order_status_history: Table<
        OrderStatusHistory,
        OrderStatusHistoryInsert,
        OrderStatusHistoryUpdate,
        [
          {
            foreignKeyName: "order_status_history_order_id_fkey";
            columns: ["order_id"];
            isOneToOne: false;
            referencedRelation: "orders";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "order_status_history_changed_by_fkey";
            columns: ["changed_by"];
            isOneToOne: false;
            referencedRelation: "usuarios";
            referencedColumns: ["id"];
          },
        ]
      >;
      orders: Table<
        Order,
        OrderInsert,
        OrderUpdate,
        [
          {
            foreignKeyName: "orders_business_id_fkey";
            columns: ["business_id"];
            isOneToOne: false;
            referencedRelation: "comercios";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "orders_customer_id_fkey";
            columns: ["customer_id"];
            isOneToOne: false;
            referencedRelation: "usuarios";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "orders_payment_reviewed_by_fkey";
            columns: ["payment_reviewed_by"];
            isOneToOne: false;
            referencedRelation: "usuarios";
            referencedColumns: ["id"];
          },
        ]
      >;
      reviews: Table<
        Review,
        ReviewInsert,
        ReviewUpdate,
        [
          {
            foreignKeyName: "reviews_comercio_id_fkey";
            columns: ["comercio_id"];
            isOneToOne: false;
            referencedRelation: "comercios";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "reviews_replied_by_fkey";
            columns: ["replied_by"];
            isOneToOne: false;
            referencedRelation: "usuarios";
            referencedColumns: ["id"];
          },
        ]
      >;
      usuarios: Table<Usuario, UsuarioInsert, UsuarioUpdate>;
    };
    Views: {
      perfis_publicos: {
        Row: {
          id: string | null;
          nome: string | null;
          foto_perfil: string | null;
        };
        Relationships: [];
      };
    };
    Functions: {
      get_user_businesses: {
        Args: { user_id_param?: string | null };
        Returns: UserBusiness[];
      };
      complete_user_profile: {
        Args: { telefone_param: string; cpf_param?: string | null };
        Returns: Json;
      };
      get_order_tracking: {
        Args: { order_id_param: string; access_token_param: string };
        Returns: Json;
      };
      get_public_menu: {
        Args: { slug_param: string };
        Returns: Json;
      };
      get_business_today_summary: {
        Args: { business_id_param: string; timezone_param?: string };
        Returns: Json;
      };
      get_business_sales_summary: {
        Args: {
          business_id_param: string;
          start_at_param: string;
          end_at_param: string;
          timezone_param?: string;
        };
        Returns: Json;
      };
      attach_payment_receipt: {
        Args: {
          order_id_param: string;
          access_token_param: string;
          receipt_url_param: string;
        };
        Returns: Json;
      };
      submit_menu_order: {
        Args: { order_payload: Json; items_payload: Json };
        Returns: Json;
      };
      is_business_owner: {
        Args: { business_id_param: string };
        Returns: boolean;
      };
      set_user_context: {
        Args: { user_id: string; allow_update?: boolean };
        Returns: undefined;
      };
      relatorio_modal_metricas: {
        Args: { modal_id_param: string };
        Returns: Json;
      };
      clear_user_context: {
        Args: Record<PropertyKey, never>;
        Returns: undefined;
      };
    };
  };
};
