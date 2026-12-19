import { useState, useCallback } from "react";
import {
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { supabase } from "../lib/supabase";
import { comerciosQueryKeys } from "../services/comerciosService";
import { useAuth } from "../contexts/AuthContext";
import {
  getValidationMessage,
  reviewCreateSchema,
  reviewUpdateSchema,
} from "../lib/validation";
import type { Review } from "../types/database";

const REVIEW_FIELDS = `
  id,
  comercio_id,
  user_id,
  nome_usuario,
  rating,
  comentario,
  reply_text,
  replied_by,
  replied_at,
  is_business_reply,
  created_at
`;

export interface UseReviewsReturn {
  deleteReview: (
    reviewId: string,
    comercioId?: string,
  ) => Promise<{ success: boolean; error?: string }>;
  isDeleting: boolean;
  canDeleteReview: (review: Review) => boolean;
}

export function reviewsQueryOptions(comercioId?: string) {
  return queryOptions({
    queryKey: ["reviews", comercioId],
    queryFn: async () => {
      if (!comercioId) return [];

      const { data, error } = await supabase
        .from("reviews")
        .select(REVIEW_FIELDS)
        .eq("comercio_id", comercioId)
        .order("created_at", { ascending: false })
        .limit(30);

      if (error) throw error;
      return (data || []) as Review[];
    },
    staleTime: 1000 * 60 * 2,
  });
}

export function useReviewsByComercio(comercioId?: string, enabled = true) {
  return useQuery({
    ...reviewsQueryOptions(comercioId),
    enabled: Boolean(comercioId) && enabled,
  });
}

/** The user's review of this business (only one per person) */
export function useMinhaAvaliacao(comercioId?: string, userId?: string) {
  return useQuery({
    queryKey: ["reviews", comercioId, "minha", userId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("reviews")
        .select(REVIEW_FIELDS)
        .eq("comercio_id", comercioId!)
        .eq("user_id", userId!)
        .maybeSingle();

      if (error) throw error;
      return (data as Review | null) ?? null;
    },
    enabled: Boolean(comercioId && userId),
    staleTime: 1000 * 60 * 2,
  });
}

/** The message for the user when the database rejects the review */
export function getReviewErrorMessage(error: unknown) {
  const code =
    error && typeof error === "object" && "code" in error
      ? String(error.code)
      : "";

  if (code === "23505") {
    return "Você já avaliou este comércio. Edite a sua avaliação.";
  }
  if (code === "42900") {
    return "Você publicou várias avaliações seguidas. Espere alguns minutos e tente de novo.";
  }
  if (error instanceof Error && !("code" in error)) {
    // Rejection from validation on the site itself, already written for the user
    return error.message;
  }
  return "Não foi possível salvar a avaliação. Tente novamente.";
}

function invalidateReviews(
  queryClient: ReturnType<typeof useQueryClient>,
  comercioId: string,
) {
  queryClient.invalidateQueries({ queryKey: ["reviews", comercioId] });
  queryClient.invalidateQueries({ queryKey: comerciosQueryKeys.root });
}

export function useCreateReview() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      comercioId,
      rating,
      comentario,
      userId,
    }: {
      comercioId: string;
      rating: number;
      comentario: string;
      userId: string;
    }) => {
      const parsedReview = reviewCreateSchema.safeParse({
        comercioId,
        rating,
        comentario,
        userId,
      });
      if (!parsedReview.success) {
        throw new Error(getValidationMessage(parsedReview.error));
      }
      const reviewInput = parsedReview.data;

      // The author's name, photo and date come from the profile, written by the database
      const { error } = await supabase.from("reviews").insert([
        {
          comercio_id: reviewInput.comercioId,
          rating: reviewInput.rating,
          comentario: reviewInput.comentario,
          user_id: reviewInput.userId,
        },
      ]);

      if (error) throw error;
    },
    onSuccess: (_, variables) => {
      invalidateReviews(queryClient, variables.comercioId);
    },
  });
}

export function useUpdateReview() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      reviewId,
      rating,
      comentario,
    }: {
      reviewId: string;
      comercioId: string;
      rating: number;
      comentario: string;
    }) => {
      const parsedReview = reviewUpdateSchema.safeParse({ rating, comentario });
      if (!parsedReview.success) {
        throw new Error(getValidationMessage(parsedReview.error));
      }

      const { error } = await supabase
        .from("reviews")
        .update(parsedReview.data)
        .eq("id", reviewId);

      if (error) throw error;
    },
    onSuccess: (_, variables) => {
      invalidateReviews(queryClient, variables.comercioId);
    },
  });
}

export function useReviews(): UseReviewsReturn {
  const { isAdmin } = useAuth();
  const queryClient = useQueryClient();
  const [isDeleting, setIsDeleting] = useState(false);

  const canDeleteReview = useCallback((): boolean => isAdmin, [isAdmin]);

  const deleteReview = useCallback(
    async (reviewId: string, comercioId?: string) => {
      try {
        setIsDeleting(true);

        const { error } = await supabase
          .from("reviews")
          .delete()
          .eq("id", reviewId);

        if (error) {
          console.error("Erro ao deletar review:", error);
          return {
            success: false,
            error: "Erro ao deletar comentário. Verifique suas permissões.",
          };
        }

        if (comercioId) {
          queryClient.invalidateQueries({
            queryKey: ["reviews", comercioId],
          });

          queryClient.invalidateQueries({
            queryKey: comerciosQueryKeys.root,
          });
        }

        return { success: true };
      } catch (error) {
        console.error("Erro inesperado ao deletar review:", error);
        return {
          success: false,
          error: "Erro inesperado. Tente novamente.",
        };
      } finally {
        setIsDeleting(false);
      }
    },
    [queryClient],
  );

  return {
    deleteReview,
    isDeleting,
    canDeleteReview,
  };
}
