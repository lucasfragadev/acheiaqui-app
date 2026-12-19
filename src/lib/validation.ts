import { z } from "./zod";
import {
  isSafeBrazilPhone,
  isSafeHttpsUrl,
  isSafeWhatsappUrl,
  normalizeInstagramHandle,
} from "./safeUrls";
import { getSafeCssBackground, getSafeCssHexColor } from "./safeCss";
import { isValidCpf } from "./documentos";
import { normalizePixKey, pixKeyInvalidMessage } from "./pixKey";

const uuidSchema = z.string().uuid("Identificador inválido.");
const cidadeIdSchema = z.string().uuid("Escolha a cidade.");
const digitsOnly = (value: string) => value.replace(/\D/g, "");
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Use no máximo ${max} caracteres.`)
    .transform((value) => value || null);
const requiredText = (field: string, max: number, min = 1) =>
  z
    .string()
    .trim()
    .min(min, `${field} é obrigatório.`)
    .max(max, `Use no máximo ${max} caracteres.`);

export function getValidationMessage(error: z.ZodError) {
  return error.issues[0]?.message ?? "Dados inválidos.";
}

export const loginInputSchema = z.object({
  email: z.string().trim().toLowerCase().email("Informe um e-mail válido."),
  senha: z.string().min(1, "Informe sua senha."),
});

export const signupInputSchema = z
  .object({
    nome: requiredText("Nome", 120, 2),
    email: z.string().trim().toLowerCase().email("Informe um e-mail válido."),
    cpf: z
      .string()
      .trim()
      .refine((value) => !value || isValidCpf(value), "Informe um CPF válido.")
      .transform((value) => (value ? digitsOnly(value) : null)),
    telefone: z
      .string()
      .trim()
      .min(1, "Informe seu telefone.")
      .refine(isSafeBrazilPhone, "Informe telefone com DDD válido.")
      .transform(digitsOnly),
    senha: z
      .string()
      .min(8, "Senha deve ter pelo menos 8 caracteres.")
      .regex(/[a-z]/, "Senha deve conter pelo menos uma letra minúscula.")
      .regex(/[A-Z]/, "Senha deve conter pelo menos uma letra maiúscula.")
      .regex(/\d/, "Senha deve conter pelo menos um número."),
    confirmarSenha: z.string(),
  })
  .refine((value) => value.senha === value.confirmarSenha, {
    message: "Senhas não coincidem.",
    path: ["confirmarSenha"],
  });

export const commerceFormSchema = z
  .object({
    nome: requiredText("Nome", 120, 2),
    categoria: requiredText("Categoria", 80),
    cidade_id: cidadeIdSchema,
    descricao: z.string().trim().max(500, "Descrição muito longa."),
    endereco: z.string().trim().max(240, "Endereço muito longo."),
    bairro: z.string().trim().max(120, "Bairro muito longo."),
    telefone: z
      .string()
      .trim()
      .max(32, "Telefone muito longo.")
      .refine(isSafeBrazilPhone, "Informe telefone com DDD válido."),
    whatsapp: z
      .string()
      .trim()
      .max(32, "WhatsApp muito longo.")
      .refine(isSafeBrazilPhone, "Informe WhatsApp com DDD válido."),
    horario: z.string().trim().max(500, "Horário muito longo."),
    website: z
      .string()
      .trim()
      .max(2048, "Website muito longo.")
      .refine((value) => !value || isSafeHttpsUrl(value), "Informe um website HTTPS válido.")
      .transform((value) => value || ""),
    instagram: z
      .string()
      .trim()
      .max(120, "Instagram muito longo.")
      .transform((value, context) => {
        if (!value) return "";
        const normalized = normalizeInstagramHandle(value);
        if (!normalized) {
          context.addIssue({
            code: "custom",
            message: "Informe apenas um usuário válido do Instagram.",
          });
          return z.NEVER;
        }
        return normalized;
      }),
    tags: z.string().trim().max(1000, "Tags muito longas."),
    latitude: z.number().min(-90).max(90).nullable(),
    longitude: z.number().min(-180).max(180).nullable(),
  })
  .refine((value) => value.endereco || value.bairro, {
    message: "Informe endereço ou bairro.",
    path: ["endereco"],
  });

export const bannerFormSchema = z.object({
  cidade_id: cidadeIdSchema,
  titulo: optionalText(120),
  subtitulo: optionalText(240),
  link_url: z
    .string()
    .trim()
    .max(2048, "Link muito longo.")
    .refine((value) => !value || isSafeHttpsUrl(value), "Informe um link HTTPS válido.")
    .transform((value) => value || null),
  ordem: z.coerce.number().int("Ordem inválida.").min(0, "Ordem deve ser positiva."),
  ativo: z.boolean(),
});

export const modalFormSchema = z.object({
  cidade_id: cidadeIdSchema,
  titulo: requiredText("Título", 120, 2),
  subtitulo: optionalText(180),
  descricao: optionalText(500),
  link_destino: z
    .string()
    .trim()
    .max(2048, "Link muito longo.")
    .refine(
      (value) => !value || isSafeWhatsappUrl(value),
      "Informe um link HTTPS válido do WhatsApp.",
    )
    .transform((value) => value || null),
  cor_fundo: z
    .string()
    .trim()
    .transform((value) => getSafeCssBackground(value, "#3B82F6")),
  cor_texto: z
    .string()
    .trim()
    .transform((value) => getSafeCssHexColor(value, "#FFFFFF")),
  prioridade: z.coerce.number().int().min(1).max(3),
  frequencia_exibicao: z.coerce.number().int().min(1).max(10),
  delay_exibicao: z.coerce.number().int().min(0).max(60000),
  data_inicio: z.string().trim().min(1, "Informe a data de início."),
  data_fim: z.string().trim().transform((value) => value || null),
  ativo: z.boolean(),
  ordem: z.coerce.number().int().min(0),
});

export const reviewCreateSchema = z.object({
  comercioId: uuidSchema,
  rating: z.number().int().min(1).max(5),
  comentario: requiredText("Comentário", 300),
  userId: uuidSchema,
});

export const reviewUpdateSchema = reviewCreateSchema.pick({
  rating: true,
  comentario: true,
});

export const checkoutInputSchema = z
  .object({
    customerName: requiredText("Nome", 120, 2),
    customerPhone: z
      .string()
      .trim()
      .min(1, "Informe seu WhatsApp para o comércio acompanhar o pedido.")
      .max(32, "WhatsApp muito longo.")
      .refine(isSafeBrazilPhone, "Informe WhatsApp com DDD válido."),
    fulfillmentType: z.enum(["delivery", "pickup"]),
    deliveryAddress: z.string().trim().max(240, "Endereço muito longo."),
    deliveryNeighborhood: z.string().trim().max(120, "Bairro muito longo."),
    deliveryReference: z.string().trim().max(240, "Referência muito longa."),
    deliveryLatitude: z.number().min(-90).max(90).nullable(),
    deliveryLongitude: z.number().min(-180).max(180).nullable(),
    paymentMethod: z.enum(["money", "card_on_delivery", "pix"]),
    changeFor: z.string().trim().max(20, "Troco inválido."),
    notes: z.string().trim().max(500, "Observação muito longa."),
  })
  .refine(
    (value) => value.fulfillmentType !== "delivery" || Boolean(value.deliveryAddress),
    {
      message: "Informe o endereço de entrega.",
      path: ["deliveryAddress"],
    },
  )
  .refine(
    (value) =>
      value.paymentMethod !== "money" ||
      !value.changeFor ||
      Number.isFinite(Number(value.changeFor.replace(",", "."))),
    {
      message: "Informe um valor válido para troco.",
      path: ["changeFor"],
    },
  );

const paymentMethodSchema = z.enum(["money", "card_on_delivery", "pix"]);

export const businessOrderSettingsFormSchema = z.object({
  accepts_delivery: z.boolean(),
  accepts_pickup: z.boolean(),
  delivery_fee: z.coerce.number().min(0).max(9999),
  delivery_fee_second_range_km: z
    .union([z.literal(""), z.coerce.number().min(3.01).max(999)])
    .transform((value) => (value === "" ? null : value)),
  delivery_fee_second_range_fee: z
    .union([z.literal(""), z.coerce.number().min(0).max(9999)])
    .transform((value) => (value === "" ? null : value)),
  delivery_fee_third_range_fee: z
    .union([z.literal(""), z.coerce.number().min(0).max(9999)])
    .transform((value) => (value === "" ? null : value)),
  delivery_max_distance_km: z
    .union([z.literal(""), z.coerce.number().min(0.1).max(999)])
    .transform((value) => (value === "" ? null : value)),
  minimum_order: z.coerce.number().min(0).max(9999),
  average_delivery_minutes: z
    .union([z.literal(""), z.coerce.number().int().min(1).max(1440)])
    .transform((value) => (value === "" ? null : value)),
  payment_methods: z.array(paymentMethodSchema).min(1, "Selecione ao menos uma forma de pagamento."),
  pix_key: z.string().trim().max(180, "Chave Pix muito longa.").transform((value) => value || null),
  pix_key_type: z
    .union([z.enum(["cpf", "cnpj", "phone", "email", "random"]), z.literal("")])
    .transform((value) => value || null),
  pickup_address: z.string().trim().max(240, "Endereço de retirada muito longo.").transform((value) => value || null),
  is_open_for_orders: z.boolean(),
}).refine(
  (value) => {
    const rangeValues = [
      value.delivery_fee_second_range_km,
      value.delivery_fee_second_range_fee,
      value.delivery_fee_third_range_fee,
    ];
    return rangeValues.every((rangeValue) => rangeValue == null) ||
      rangeValues.every((rangeValue) => rangeValue != null);
  },
  {
    message: "Preencha todas as faixas de entrega ou deixe todas em branco.",
    path: ["delivery_fee_second_range_km"],
  },
).refine(
  (value) =>
    value.delivery_max_distance_km == null ||
    value.delivery_fee_second_range_km == null ||
    value.delivery_max_distance_km >= value.delivery_fee_second_range_km,
  {
    message: "O limite máximo deve ser maior ou igual ao limite da 2ª faixa.",
    path: ["delivery_max_distance_km"],
  },
).transform((value, context) => {
  if (!value.pix_key) {
    if (value.payment_methods.includes("pix")) {
      context.addIssue({
        code: "custom",
        message: "Informe a chave Pix ou desmarque o Pix nos pagamentos.",
        path: ["pix_key"],
      });
      return z.NEVER;
    }
    return { ...value, pix_key_type: null };
  }

  if (!value.pix_key_type) {
    context.addIssue({
      code: "custom",
      message: "Escolha o tipo da chave Pix.",
      path: ["pix_key_type"],
    });
    return z.NEVER;
  }

  const pixKey = normalizePixKey(value.pix_key_type, value.pix_key);
  if (!pixKey) {
    context.addIssue({
      code: "custom",
      message: pixKeyInvalidMessage[value.pix_key_type],
      path: ["pix_key"],
    });
    return z.NEVER;
  }

  return { ...value, pix_key: pixKey };
});

export const menuCategoryFormSchema = z.object({
  name: requiredText("Categoria", 80),
});

export const menuItemFormSchema = z.object({
  name: requiredText("Nome do item", 120, 2),
  description: optionalText(500),
  price: z.coerce.number().min(0.01, "Informe um preço válido.").max(99999),
  category_id: z.string().trim().transform((value) => value || null),
});

export const menuOptionGroupFormSchema = z.object({
  name: requiredText("Grupo de complemento", 100, 2),
  min_select: z.coerce.number().int("Mínimo inválido.").min(0).max(99),
  max_select: z.coerce.number().int("Máximo inválido.").min(1).max(99),
}).refine((value) => value.max_select >= value.min_select, {
  message: "O máximo deve ser maior ou igual ao mínimo.",
  path: ["max_select"],
});

export const menuOptionFormSchema = z.object({
  name: requiredText("Complemento", 100, 1),
  price_delta: z.coerce.number().min(0, "Informe um valor válido.").max(99999),
});

export const profileFormSchema = z.object({
  data_nascimento: z.string().trim().transform((value) => value || null),
  genero: z.string().trim().max(40, "Gênero muito longo.").transform((value) => value || null),
  endereco: z.string().trim().max(240, "Endereço muito longo."),
  bairro: z.string().trim().max(120, "Bairro muito longo."),
  cep: z
    .string()
    .trim()
    .transform(digitsOnly)
    .refine((value) => !value || value.length === 8, "Informe um CEP válido."),
  profissao: z.string().trim().max(120, "Profissão muito longa."),
  bio: z.string().trim().max(500, "Bio muito longa."),
  preferencias_notificacao: z.boolean(),
  aceita_promocoes: z.boolean(),
});

export const businessReviewReplySchema = z.object({
  reviewId: uuidSchema,
  replyText: requiredText("Resposta", 500),
});
