import { useState, useMemo } from "react";
import { useFeedback } from "../contexts/FeedbackContext";
import { Send, LogIn, Trash2, Shield, Pencil } from "lucide-react";
import { RatingStars } from "./RatingStars";
import { ConfirmDeleteModal } from "./ConfirmDeleteModal";
import { useAuth } from "../contexts/AuthContext";
import {
  getReviewErrorMessage,
  useCreateReview,
  useMinhaAvaliacao,
  useReviews,
  useUpdateReview,
} from "../hooks/useReviews";
import type { Review, Comercio } from "../types/database";

interface ReviewsSectionProps {
  comercio: Comercio;
  reviews: Review[];
  onLoginRequired?: () => void;
  onReviewAdded?: () => void;
}

export function ReviewsSection({
  comercio,
  reviews,
  onLoginRequired,
  onReviewAdded,
}: ReviewsSectionProps) {
  const feedback = useFeedback();
  const { usuario, isAuthenticated, isAdmin } = useAuth();
  const { deleteReview, isDeleting, canDeleteReview } = useReviews();
  const { mutateAsync: createReview, isPending: isCreating } =
    useCreateReview();
  const { mutateAsync: updateReview, isPending: isUpdating } =
    useUpdateReview();
  const { data: minhaAvaliacao, isLoading: carregandoMinha } =
    useMinhaAvaliacao(comercio.id, usuario?.id);

  const [rating, setRating] = useState(5);
  const [comentario, setComentario] = useState("");
  const [submitted, setSubmitted] = useState<string | null>(null);
  const [editando, setEditando] = useState(false);
  const isSaving = isCreating || isUpdating;

  const comecarEdicao = () => {
    if (!minhaAvaliacao) return;
    setRating(minhaAvaliacao.rating);
    setComentario(minhaAvaliacao.comentario ?? "");
    setEditando(true);
  };

  const cancelarEdicao = () => {
    setEditando(false);
    setComentario("");
    setRating(5);
  };
  const [showAllReviews, setShowAllReviews] = useState(false);
  const [reviewToDelete, setReviewToDelete] = useState<Review | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!isAuthenticated) {
      onLoginRequired?.();
      return;
    }

    if (!usuario || !comentario.trim()) return;

    try {
      if (minhaAvaliacao) {
        await updateReview({
          reviewId: minhaAvaliacao.id,
          comercioId: comercio.id,
          rating,
          comentario: comentario.trim(),
        });
        setSubmitted("Avaliação atualizada!");
      } else {
        await createReview({
          comercioId: comercio.id,
          rating,
          comentario: comentario.trim(),
          userId: usuario.id,
        });
        setSubmitted("Avaliação publicada com sucesso!");
        onReviewAdded?.();
      }

      setEditando(false);
      setComentario("");
      setRating(5);
      setTimeout(() => setSubmitted(null), 3000);
    } catch (error) {
      console.error("Erro ao salvar review:", error);
      feedback.error(getReviewErrorMessage(error));
    }
  };

  const handleDeleteClick = (review: Review) => {
    setReviewToDelete(review);
  };

  const handleConfirmDelete = async () => {
    if (!reviewToDelete) return;

    try {
      const result = await deleteReview(reviewToDelete.id, comercio.id);

      if (result.success) {
        setReviewToDelete(null);
      } else {
        feedback.error(result.error || "Erro ao deletar comentário");
      }
    } catch (error) {
      console.error("Erro ao deletar review:", error);
      feedback.error("Erro inesperado ao deletar comentário");
    }
  };

  const isAdminDeleting = useMemo(
    () =>
      Boolean(
        reviewToDelete && isAdmin && reviewToDelete.user_id !== usuario?.id,
      ),
    [reviewToDelete, isAdmin, usuario?.id],
  );
  const visibleReviews = showAllReviews ? reviews : reviews.slice(0, 2);
  const canToggleReviews = reviews.length > 2;

  return (
    <div className="space-y-5">
      {reviews.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-xl font-bold text-gold-base">
              Avaliações ({reviews.length})
            </h3>
            {canToggleReviews ? (
              <button
                type="button"
                onClick={() => setShowAllReviews((current) => !current)}
                className="text-xs font-semibold text-gold-highlight transition-colors hover:text-gold-base"
              >
                {showAllReviews ? "Mostrar menos" : "Ver todas"}
              </button>
            ) : isAdmin ? (
              <div className="flex items-center gap-1 rounded-full border border-status-closed/30 bg-status-closed/10 px-2 py-1 text-xs text-status-closed">
                <Shield className="h-3 w-3" />
                <span>Modo Admin</span>
              </div>
            ) : null}
          </div>

          {isAdmin && canToggleReviews && (
            <div className="flex w-fit items-center gap-1 rounded-full border border-status-closed/30 bg-status-closed/10 px-2 py-1 text-xs text-status-closed">
              <Shield className="h-3 w-3" />
              <span>Modo Admin</span>
            </div>
          )}

          {visibleReviews.map((review) => (
            <ReviewCard
              key={review.id}
              review={review}
              businessName={comercio.nome}
              canDelete={canDeleteReview(review)}
              onDelete={() => handleDeleteClick(review)}
              isAdmin={isAdmin}
              currentUserId={usuario?.id}
            />
          ))}
        </div>
      )}

      <div
        className={
          isAuthenticated
            ? "rounded-xl border border-gold-subtle bg-brand-shadow/60 p-4 backdrop-blur-sm"
            : "rounded-xl border border-dashed border-gold-subtle/60 bg-brand-shadow/55 p-5 backdrop-blur-sm"
        }
      >
        {isAuthenticated && carregandoMinha ? (
          <p className="py-4 text-center text-sm text-content-muted">
            Carregando...
          </p>
        ) : isAuthenticated && minhaAvaliacao && !editando ? (
          <div className="space-y-3 text-center">
            <p className="text-sm text-content-subtitle">
              Você já avaliou este comércio com{" "}
              <strong className="text-content-primary">
                {minhaAvaliacao.rating}{" "}
                {minhaAvaliacao.rating === 1 ? "estrela" : "estrelas"}
              </strong>
              .
            </p>
            <button
              type="button"
              onClick={comecarEdicao}
              className="mx-auto flex items-center gap-2 rounded-lg border border-gold-subtle px-4 py-2 text-sm font-medium text-gold-highlight transition-colors hover:border-gold-base hover:text-gold-base"
            >
              <Pencil className="h-4 w-4" />
              Editar minha avaliação
            </button>
            {submitted && (
              <p className="text-sm text-status-open">{submitted}</p>
            )}
          </div>
        ) : isAuthenticated ? (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-8 h-8 bg-gold-gradient rounded-full flex items-center justify-center text-brand-shadow text-sm font-bold">
                {usuario!.nome.charAt(0).toUpperCase()}
              </div>
              <div className="flex items-center gap-2">
                <span className="text-sm text-content-subtitle">
                  Avaliando como{" "}
                  <strong className="text-content-primary">
                    {usuario!.nome}
                  </strong>
                </span>
                {isAdmin && (
                  <div className="flex items-center gap-1 px-2 py-1 bg-status-closed/20 text-status-closed text-xs rounded-full font-medium border border-status-closed/30">
                    <Shield className="w-3 h-3" />
                    ADMIN
                  </div>
                )}
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-content-primary mb-2">
                Sua avaliação
              </label>
              <RatingStars
                rating={rating}
                onRate={setRating}
                interactive
                size="md"
              />
            </div>

            <div>
              <textarea
                value={comentario}
                onChange={(e) => setComentario(e.target.value)}
                placeholder="Compartilhe sua experiência..."
                maxLength={300}
                rows={3}
                className="w-full px-4 py-2 bg-brand-shadow border border-gold-subtle rounded-lg focus:border-gold-base focus:ring-4 focus:ring-gold-base/10 outline-none transition-all resize-none text-content-primary placeholder:text-content-muted"
              />
              <p className="text-xs text-content-muted mt-1">
                {comentario.length}/300
              </p>
            </div>

            <button
              type="submit"
              disabled={!comentario.trim() || isSaving}
              className="w-full bg-gold-gradient text-brand-shadow py-2 rounded-lg font-medium hover:shadow-gold transition-all disabled:bg-brand-shadow/60 disabled:text-content-muted flex items-center justify-center gap-2"
            >
              <Send className="w-4 h-4" />
              {isSaving
                ? "Enviando..."
                : minhaAvaliacao
                  ? "Salvar alterações"
                  : "Publicar Avaliação"}
            </button>

            {minhaAvaliacao && (
              <button
                type="button"
                onClick={cancelarEdicao}
                disabled={isSaving}
                className="w-full py-2 text-sm text-content-muted transition-colors hover:text-content-primary"
              >
                Cancelar
              </button>
            )}

            {submitted && (
              <p className="text-sm text-status-open text-center">
                {submitted}
              </p>
            )}
          </form>
        ) : (
          <div className="py-5 text-center">
            <LogIn className="mx-auto mb-3 h-12 w-12 text-gold-base/80" />
            <h3 className="mb-2 text-xl font-bold text-content-primary">
              Faça login para avaliar
            </h3>
            <p className="mx-auto mb-4 max-w-xs text-sm leading-relaxed text-content-subtitle">
              Entre na sua conta para compartilhar sua experiência
            </p>
            <button onClick={onLoginRequired} className="btn-gold">
              Fazer Login
            </button>
          </div>
        )}
      </div>

      <ConfirmDeleteModal
        isOpen={!!reviewToDelete}
        onClose={() => setReviewToDelete(null)}
        onConfirm={handleConfirmDelete}
        loading={isDeleting}
        isAdmin={isAdminDeleting}
        title="Deletar Comentário (Admin)"
        message={`Você está prestes a deletar o comentário de "${reviewToDelete?.nome_usuario}". Esta ação não pode ser desfeita e deve ser usada apenas para moderar conteúdo inadequado.`}
      />
    </div>
  );
}

interface ReviewCardProps {
  review: Review;
  businessName: string;
  canDelete?: boolean;
  onDelete?: () => void;
  isAdmin?: boolean;
  currentUserId?: string;
}

function ReviewCard({
  review,
  businessName,
  canDelete = false,
  onDelete,
  isAdmin = false,
  currentUserId,
}: ReviewCardProps) {
  const isOwnReview = review.user_id === currentUserId;
  const isAdminAction = isAdmin && !isOwnReview;
  const reviewDate = new Date(review.created_at);
  const replyDate = review.replied_at ? new Date(review.replied_at) : null;

  return (
    <div className="rounded-xl border border-gold-subtle/50 bg-brand-shadow/70 p-4 shadow-brand backdrop-blur-sm">
      <div className="flex items-center gap-3 mb-3">
        <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full border border-gold-subtle/40 bg-gold-base/20 text-sm font-semibold text-gold-highlight">
          {review.nome_usuario.charAt(0).toUpperCase()}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <p className="truncate font-medium text-content-primary text-sm">
              {review.nome_usuario}
            </p>
            {isOwnReview && (
              <span className="shrink-0 rounded-full border border-gold-subtle/40 bg-gold-base/20 px-2 py-0.5 text-xs text-gold-highlight">
                Você
              </span>
            )}
          </div>
          <p className="text-xs text-content-muted">
            {reviewDate.toLocaleDateString("pt-BR")} às{" "}
            {reviewDate.toLocaleTimeString("pt-BR", {
              hour: "2-digit",
              minute: "2-digit",
            })}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <RatingStars rating={review.rating} size="sm" />
          {canDelete && onDelete && (
            <button
              onClick={onDelete}
              className={`p-1.5 rounded-lg transition-colors group ${
                isAdminAction
                  ? "text-status-closed hover:bg-status-closed/10 border border-status-closed/30"
                  : "text-content-muted hover:bg-brand-base/50"
              }`}
              title={
                isAdminAction
                  ? "Deletar comentário (Admin)"
                  : "Deletar comentário"
              }
            >
              <Trash2 className="w-4 h-4 group-hover:scale-110 transition-transform" />
            </button>
          )}
        </div>
      </div>

      <p className="mb-1 text-sm leading-relaxed text-content-primary">
        {review.comentario}
      </p>

      {review.reply_text && review.is_business_reply && (
        <div className="mt-4 rounded-lg border border-gold-subtle/40 bg-brand-light/20 p-3 sm:ml-4">
          <div className="mb-2">
            <div className="flex min-w-0 items-center gap-2">
              <span className="truncate text-sm font-medium text-content-primary">
                {businessName}
              </span>

              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="16"
                height="16"
                viewBox="0 0 48 48"
                className="flex-shrink-0"
                style={{ display: "block" }}
              >
                <polygon
                  fill="#D9C281"
                  points="29.62,3 33.053,8.308 39.367,8.624 39.686,14.937 44.997,18.367 42.116,23.995 45,29.62 39.692,33.053 39.376,39.367 33.063,39.686 29.633,44.997 24.005,42.116 18.38,45 14.947,39.692 8.633,39.376 8.314,33.063 3.003,29.633 5.884,24.005 3,18.38 8.308,14.947 8.624,8.633 14.937,8.314 18.367,3.003 23.995,5.884"
                />
                <polygon
                  fill="#01377C"
                  points="21.396,31.255 14.899,24.76 17.021,22.639 21.428,27.046 30.996,17.772 33.084,19.926"
                />
              </svg>
            </div>

            {replyDate && (
              <p className="mt-0.5 text-xs text-content-muted">
                {replyDate.toLocaleDateString("pt-BR")} às{" "}
                {replyDate.toLocaleTimeString("pt-BR", {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </p>
            )}
          </div>

          <p className="text-sm leading-relaxed text-content-primary">
            {review.reply_text}
          </p>
        </div>
      )}
    </div>
  );
}
