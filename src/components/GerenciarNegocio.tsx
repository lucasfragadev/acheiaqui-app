import { lazy, Suspense, useState } from "react";
import { ArrowLeft, Star, MessageCircle, Send } from "lucide-react";
import { SkeletonReviewCard } from "./skeletons/SkeletonLoader";
import { BusinessNotificationSettings } from "./BusinessNotificationSettings";
import { PanelNotice } from "./PanelNotice";
import { PanelErrorState } from "./PanelErrorState";
import { PanelActionDialog } from "./PanelActionDialog";
import { useBusinessReviews } from "../hooks/useBusinessReviews";
import { getDashboardErrorMessage } from "../services/businessDashboardService";
import type { UserBusiness, Review } from "../types/database";

const BusinessOrdersPanel = lazy(() =>
  import("./BusinessOrdersPanel").then(({ BusinessOrdersPanel }) => ({
    default: BusinessOrdersPanel,
  })),
);
const BusinessMenuManager = lazy(() =>
  import("./BusinessMenuManager").then(({ BusinessMenuManager }) => ({
    default: BusinessMenuManager,
  })),
);
const BusinessSummaryPanel = lazy(() =>
  import("./BusinessSummaryPanel").then(({ BusinessSummaryPanel }) => ({
    default: BusinessSummaryPanel,
  })),
);

function PanelLoader() {
  return (
    <div className="py-16 flex items-center justify-center">
      <div className="w-8 h-8 border-4 border-gold-base border-t-transparent rounded-full animate-spin" />
    </div>
  );
}

interface GerenciarNegocioProps {
  business: UserBusiness;
  onBack: () => void;
  onClose: () => void;
}

export function GerenciarNegocio({
  business,
  onBack,
}: GerenciarNegocioProps) {
  const [activeTab, setActiveTab] = useState<
    "summary" | "orders" | "menu" | "reviews"
  >("summary");
  const {
    reviews,
    pendingReviews,
    repliedReviews,
    loading,
    reviewsError,
    fetchReviews,
    replyingTo,
    setReplyingTo,
    replyText,
    setReplyText,
    submitting,
    notice,
    setNotice,
    replyToDelete,
    setReplyToDelete,
    handleReply,
    handleDeleteReply,
  } = useBusinessReviews({ businessId: business.business_id });

  return (
    <div className="min-h-screen bg-brand-base">
      <PanelNotice notice={notice} onClose={() => setNotice(null)} />
      <PanelActionDialog
        open={Boolean(replyToDelete)}
        title="Remover resposta"
        description="A resposta do comércio será removida desta avaliação."
        confirmLabel="Remover"
        onCancel={() => setReplyToDelete(null)}
        onConfirm={handleDeleteReply}
      />

      {/* Header */}
      <div className="sticky top-0 z-40 bg-brand-shadow border-b border-gold-subtle shadow-brand">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 py-3 min-h-[56px]">
            <button
              onClick={onBack}
              className="p-2 hover:bg-brand-base/50 rounded-xl transition-colors flex-shrink-0"
            >
              <ArrowLeft className="w-5 h-5 text-content-subtitle" />
            </button>

            <div className="flex-1 min-w-0">
              <h1 className="text-base font-bold text-content-primary truncate leading-tight">
                {business.business_name}
              </h1>
              <div className="flex items-center gap-2 text-xs text-content-subtitle mt-0.5">
                <Star className="w-3 h-3 text-gold-base fill-current flex-shrink-0" />
                <span>
                  {business.average_rating.toFixed(1)} (
                  {business.total_reviews_count})
                </span>
                <span>•</span>
                <span>
                  {pendingReviews.length} review
                  {pendingReviews.length !== 1 ? "s" : ""} pendente
                  {pendingReviews.length !== 1 ? "s" : ""}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <BusinessNotificationSettings />

              {pendingReviews.length > 0 && (
                <div className="bg-gold-deep/20 text-gold-highlight px-2.5 py-1 rounded-full text-xs font-medium flex-shrink-0">
                  {pendingReviews.length} review
                  {pendingReviews.length !== 1 ? "s" : ""}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="mb-6 grid grid-cols-2 rounded-xl bg-brand-shadow/60 p-1 border border-gold-subtle/40 sm:grid-cols-4">
          <button
            onClick={() => setActiveTab("summary")}
            className={`rounded-lg px-4 py-3 text-sm font-semibold transition-colors ${
              activeTab === "summary"
                ? "bg-gold-gradient text-brand-shadow"
                : "text-content-subtitle"
            }`}
          >
            Resumo
          </button>
          <button
            onClick={() => setActiveTab("orders")}
            className={`rounded-lg px-4 py-3 text-sm font-semibold transition-colors ${
              activeTab === "orders"
                ? "bg-gold-gradient text-brand-shadow"
                : "text-content-subtitle"
            }`}
          >
            Pedidos
          </button>
          <button
            onClick={() => setActiveTab("menu")}
            className={`rounded-lg px-4 py-3 text-sm font-semibold transition-colors ${
              activeTab === "menu"
                ? "bg-gold-gradient text-brand-shadow"
                : "text-content-subtitle"
            }`}
          >
            Cardápio
          </button>
          <button
            onClick={() => setActiveTab("reviews")}
            className={`rounded-lg px-4 py-3 text-sm font-semibold transition-colors ${
              activeTab === "reviews"
                ? "bg-gold-gradient text-brand-shadow"
                : "text-content-subtitle"
            }`}
          >
            Reviews
          </button>
        </div>

        {activeTab === "summary" ? (
          <Suspense fallback={<PanelLoader />}>
            <BusinessSummaryPanel
              businessId={business.business_id}
              businessName={business.business_name}
              onNavigate={setActiveTab}
            />
          </Suspense>
        ) : activeTab === "orders" ? (
          <Suspense fallback={<PanelLoader />}>
            <BusinessOrdersPanel businessId={business.business_id} />
          </Suspense>
        ) : activeTab === "menu" ? (
          <Suspense fallback={<PanelLoader />}>
            <BusinessMenuManager businessId={business.business_id} />
          </Suspense>
        ) : loading ? (
          // Loading State with Skeleton
          <div className="space-y-6">
            <div>
              <div className="h-6 bg-brand-shadow/60 rounded w-48 mb-4 animate-pulse" />
              <div className="space-y-4">
                {[...Array(3)].map((_, i) => (
                  <SkeletonReviewCard key={i} />
                ))}
              </div>
            </div>
          </div>
        ) : reviewsError ? (
          <PanelErrorState
            title="Não foi possível carregar as avaliações"
            message={getDashboardErrorMessage(
              reviewsError,
              "As avaliações do comércio não foram carregadas. Tente novamente.",
            )}
            onRetry={() => void fetchReviews()}
          />
        ) : reviews.length === 0 ? (
          // Estado vazio
          <div className="text-center py-16">
            <MessageCircle className="w-16 h-16 text-gold-deep/40 mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-content-primary mb-2">
              Nenhum review ainda
            </h3>
            <p className="text-content-subtitle text-sm max-w-md mx-auto">
              Quando clientes avaliarem seu negócio, você poderá responder aqui.
            </p>
          </div>
        ) : (
          <div className="space-y-8">
            {/* Reviews Pendentes */}
            {pendingReviews.length > 0 && (
              <div>
                <h2 className="text-lg font-semibold text-content-primary mb-4 flex items-center gap-2">
                  <div className="w-3 h-3 bg-gold-highlight rounded-full"></div>
                  Aguardando Resposta ({pendingReviews.length})
                </h2>
                <div className="space-y-4">
                  {pendingReviews.map((review) => (
                    <ReviewCard
                      key={review.id}
                      review={review}
                      isReplying={replyingTo === review.id}
                      replyText={replyText}
                      onReplyTextChange={setReplyText}
                      onStartReply={() => {
                        setReplyingTo(review.id);
                        setReplyText("");
                      }}
                      onCancelReply={() => {
                        setReplyingTo(null);
                        setReplyText("");
                      }}
                      onSubmitReply={() => handleReply(review.id)}
                      submitting={submitting}
                      businessName={business.business_name}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* Reviews Respondidos */}
            {repliedReviews.length > 0 && (
              <div>
                <h2 className="text-lg font-semibold text-content-primary mb-4 flex items-center gap-2">
                  <div className="w-3 h-3 bg-status-open rounded-full"></div>
                  Respondidos ({repliedReviews.length})
                </h2>
                <div className="space-y-4">
                  {repliedReviews.map((review) => (
                    <ReviewCard
                      key={review.id}
                      review={review}
                      onDeleteReply={() => setReplyToDelete(review)}
                      businessName={business.business_name}
                    />
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

interface ReviewCardProps {
  review: Review;
  isReplying?: boolean;
  replyText?: string;
  onReplyTextChange?: (text: string) => void;
  onStartReply?: () => void;
  onCancelReply?: () => void;
  onSubmitReply?: () => void;
  onDeleteReply?: () => void;
  submitting?: boolean;
  businessName: string;
}

function ReviewCard({
  review,
  isReplying = false,
  replyText = "",
  onReplyTextChange,
  onStartReply,
  onCancelReply,
  onSubmitReply,
  onDeleteReply,
  submitting = false,
  businessName,
}: ReviewCardProps) {
  const renderStars = (rating: number) => {
    return Array.from({ length: 5 }, (_, i) => (
      <Star
        key={i}
        className={`w-4 h-4 ${
          i < rating ? "text-gold-base fill-current" : "text-content-muted"
        }`}
      />
    ));
  };

  return (
    <div className="bg-brand-shadow/60 backdrop-blur-sm rounded-lg border border-gold-subtle p-6">
      {/* Review Original */}
      <div className="mb-4">
        <div className="flex items-start justify-between mb-3">
          <div>
            <p className="font-medium text-content-primary mb-1">
              {review.nome_usuario}
            </p>
            <div className="flex items-center gap-2">
              <div className="flex">{renderStars(review.rating)}</div>
              <span className="text-sm text-content-subtitle">
                {new Date(review.created_at).toLocaleDateString("pt-BR")}
              </span>
            </div>
          </div>
        </div>
        <p className="text-content-subtitle leading-relaxed">{review.comentario}</p>
      </div>

      {/* Resposta Existente */}
      {review.reply_text && (
        <div className="bg-gold-base/10 border-l-4 border-gold-base p-4 mt-4">
          <div className="flex items-start justify-between mb-2">
            <p className="text-sm font-medium text-gold-highlight">
              Resposta de {businessName}
            </p>
            {onDeleteReply && (
              <button
                onClick={onDeleteReply}
                className="text-xs text-status-closed hover:text-status-closed/80 font-medium"
              >
                Remover
              </button>
            )}
          </div>
          <p className="text-sm text-content-primary leading-relaxed">
            {review.reply_text}
          </p>
          {review.replied_at && (
            <p className="text-xs text-content-muted mt-2">
              {new Date(review.replied_at).toLocaleDateString("pt-BR")} às{" "}
              {new Date(review.replied_at).toLocaleTimeString("pt-BR", {
                hour: "2-digit",
                minute: "2-digit",
              })}
            </p>
          )}
        </div>
      )}

      {/* Reply Interface */}
      {!review.reply_text && (
        <div className="mt-4 pt-4 border-t border-gold-subtle/40">
          {!isReplying ? (
            <button
              onClick={onStartReply}
              className="text-gold-base hover:text-gold-highlight text-sm font-medium flex items-center gap-2 px-4 py-2 hover:bg-gold-base/10 rounded-lg transition-colors"
            >
              <MessageCircle className="w-4 h-4" />
              Responder
            </button>
          ) : (
            <div className="space-y-4">
              <textarea
                value={replyText}
                onChange={(e) => onReplyTextChange?.(e.target.value)}
                placeholder="Escreva sua resposta..."
                rows={3}
                className="w-full px-4 py-3 bg-brand-shadow border border-gold-subtle rounded-lg focus:border-gold-base focus:ring-4 focus:ring-gold-base/10 outline-none resize-none text-content-primary placeholder:text-content-muted"
                maxLength={500}
              />
              <div className="flex items-center justify-between">
                <span className="text-xs text-content-muted">
                  {replyText.length}/500
                </span>
                <div className="flex gap-3">
                  <button
                    onClick={onCancelReply}
                    className="px-4 py-2 text-sm text-content-subtitle hover:text-content-primary hover:bg-brand-base/50 rounded-lg transition-colors"
                    disabled={submitting}
                  >
                    Cancelar
                  </button>
                  <button
                    onClick={onSubmitReply}
                    disabled={!replyText.trim() || submitting}
                    className="px-4 py-2 bg-gold-gradient text-brand-shadow text-sm rounded-lg hover:shadow-gold disabled:bg-brand-shadow/60 disabled:text-content-muted flex items-center gap-2 transition-all"
                  >
                    {submitting ? (
                      <div className="w-4 h-4 border-2 border-brand-shadow border-t-transparent rounded-full animate-spin" />
                    ) : (
                      <Send className="w-4 h-4" />
                    )}
                    {submitting ? "Enviando..." : "Enviar Resposta"}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
