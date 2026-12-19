import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "../contexts/AuthContext";
import {
  businessDashboardQueryKeys,
  deleteBusinessReviewReply,
  getBusinessReviews,
  replyToBusinessReview,
} from "../services/businessDashboardService";
import { businessReviewReplySchema, getValidationMessage } from "../lib/validation";
import type { PanelNoticeState } from "../components/PanelNotice";
import type { Review } from "../types/database";

export function useBusinessReviews({ businessId }: { businessId: string }) {
  const { usuario } = useAuth();
  const queryClient = useQueryClient();
  const [replyingTo, setReplyingTo] = useState<string | null>(null);
  const [replyText, setReplyText] = useState("");
  const [notice, setNotice] = useState<PanelNoticeState | null>(null);
  const [replyToDelete, setReplyToDelete] = useState<Review | null>(null);

  const reviewsQuery = useQuery({
    queryKey: businessDashboardQueryKeys.reviews(businessId),
    queryFn: () => getBusinessReviews(businessId),
  });

  const reviews = useMemo(() => reviewsQuery.data || [], [reviewsQuery.data]);
  const pendingReviews = useMemo(
    () => reviews.filter((review) => !review.reply_text),
    [reviews],
  );
  const repliedReviews = useMemo(
    () => reviews.filter((review) => review.reply_text),
    [reviews],
  );

  const invalidateReviews = () =>
    queryClient.invalidateQueries({
      queryKey: businessDashboardQueryKeys.reviews(businessId),
    });

  const replyMutation = useMutation({
    mutationFn: ({
      reviewId,
      reply,
    }: {
      reviewId: string;
      reply: string;
    }) => {
      if (!usuario) throw new Error("Usuário não autenticado.");
      return replyToBusinessReview({
        reviewId,
        replyText: reply,
        userId: usuario.id,
      });
    },
    onSuccess: () => {
      invalidateReviews();
    },
  });

  const deleteReplyMutation = useMutation({
    mutationFn: (reviewId: string) => deleteBusinessReviewReply(reviewId),
    onSuccess: () => {
      invalidateReviews();
    },
  });

  const handleReply = async (reviewId: string) => {
    const parsedReply = businessReviewReplySchema.safeParse({
      reviewId,
      replyText,
    });
    if (!parsedReply.success) {
      setNotice({
        type: "error",
        message: getValidationMessage(parsedReply.error),
      });
      return;
    }

    try {
      await replyMutation.mutateAsync({
        reviewId,
        reply: parsedReply.data.replyText,
      });
      setReplyText("");
      setReplyingTo(null);
      setNotice({ type: "success", message: "Resposta enviada." });
    } catch (error) {
      console.error("Erro ao responder review:", error);
      setNotice({
        type: "error",
        message: "Erro ao enviar resposta. Tente novamente.",
      });
    }
  };

  const handleDeleteReply = async () => {
    if (!replyToDelete) return;

    try {
      await deleteReplyMutation.mutateAsync(replyToDelete.id);
      setReplyToDelete(null);
      setNotice({ type: "success", message: "Resposta removida." });
    } catch (error) {
      console.error("Erro ao remover resposta:", error);
      setNotice({
        type: "error",
        message: "Erro ao remover resposta. Tente novamente.",
      });
    }
  };

  return {
    reviews,
    pendingReviews,
    repliedReviews,
    loading: reviewsQuery.isLoading,
    reviewsError: reviewsQuery.error,
    fetchReviews: reviewsQuery.refetch,
    replyingTo,
    setReplyingTo,
    replyText,
    setReplyText,
    submitting: replyMutation.isPending,
    notice,
    setNotice,
    replyToDelete,
    setReplyToDelete,
    handleReply,
    handleDeleteReply,
  };
}
