import { lazy, Suspense, useState, useEffect, useRef } from "react";
import { ArrowLeft, Store, Star, MessageCircle, AlertCircle } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { PageTransition } from "../components/transitions/PageTransition";
import { SkeletonBusinessCard } from "../components/skeletons/SkeletonLoader";
import type { UserBusiness } from "../types/database";

const GerenciarNegocio = lazy(() =>
  import("../components/GerenciarNegocio").then(({ GerenciarNegocio }) => ({
    default: GerenciarNegocio,
  })),
);

function BusinessManagerLoader() {
  return (
    <div className="min-h-screen bg-brand-base flex items-center justify-center">
      <div className="w-8 h-8 border-4 border-gold-base border-t-transparent rounded-full animate-spin"></div>
    </div>
  );
}

export function MeusNegociosPage() {
  const navigate = useNavigate();
  const { usuario, refreshUserBusinesses, isBusinessOwner, loading: authLoading } = useAuth();
  const [selectedBusiness, setSelectedBusiness] = useState<string | null>(null);
  const [pageLoading, setPageLoading] = useState(true);
  const hasLoadedRef = useRef(false); // Avoid multiple calls

  useEffect(() => {
    // Check whether the user has permission to access this page
    if (!authLoading && !isBusinessOwner) {
      navigate('/');
      return;
    }

    // Load the businesses data only once
    if (!authLoading && isBusinessOwner && !hasLoadedRef.current) {
      hasLoadedRef.current = true;
      
      const loadData = async () => {
        setPageLoading(true);
        try {
          await refreshUserBusinesses();
        } catch (error) {
          console.error('Erro ao carregar negócios:', error);
        } finally {
          // Small delay to show the skeleton
          setTimeout(() => setPageLoading(false), 300);
        }
      };

      loadData();
    }

    // If auth has loaded and there are businesses, stop the loading
    if (!authLoading && usuario?.businesses !== undefined) {
      setPageLoading(false);
    }
  }, [authLoading, isBusinessOwner, navigate, refreshUserBusinesses, usuario?.businesses]);

  // If auth is still loading, show loading
  if (authLoading) {
    return (
      <PageTransition>
        <div className="min-h-screen bg-brand-base flex items-center justify-center">
          <div className="w-8 h-8 border-4 border-gold-base border-t-transparent rounded-full animate-spin"></div>
        </div>
      </PageTransition>
    );
  }

  const businesses = usuario?.businesses || [];
  const totalPendingReviews = businesses.reduce(
    (total, business) => total + business.pending_reviews_count, 
    0
  );

  // If a specific business was selected, show the management screen
  if (selectedBusiness) {
    const business = businesses.find(b => b.business_id === selectedBusiness);
    if (business) {
      return (
        <PageTransition>
          <Suspense fallback={<BusinessManagerLoader />}>
            <GerenciarNegocio
              business={business}
              onBack={() => {
                setSelectedBusiness(null);
                // Refresh data when coming back
                refreshUserBusinesses();
              }}
              onClose={() => navigate('/')}
            />
          </Suspense>
        </PageTransition>
      );
    }
  }

  return (
    <PageTransition>
      <div className="min-h-screen bg-brand-base">
        {/* Header */}
        <div className="sticky top-0 z-40 bg-brand-shadow border-b border-gold-subtle shadow-brand">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex items-center justify-between h-16">
              <div className="flex items-center gap-3">
                <button
                  onClick={() => navigate('/')}
                  className="p-2 hover:bg-brand-base/50 rounded-xl transition-colors"
                >
                  <ArrowLeft className="w-5 h-5 text-content-subtitle" />
                </button>
                <div>
                  <h1 className="text-xl font-bold text-content-primary flex items-center gap-2">
                    <Store className="w-6 h-6 text-gold-base" />
                    Meus Negócios
                  </h1>
                  {!pageLoading && businesses.length > 0 && (
                    <p className="text-sm text-content-subtitle">
                      {businesses.length} {businesses.length === 1 ? 'negócio' : 'negócios'}
                    </p>
                  )}
                </div>
              </div>
              
              {!pageLoading && totalPendingReviews > 0 && (
                <div className="bg-gold-deep/20 text-gold-highlight px-3 py-1 rounded-full text-sm font-medium border border-gold-deep/30">
                  {totalPendingReviews} pendente{totalPendingReviews !== 1 ? 's' : ''}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Content */}
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          {pageLoading ? (
            // Loading State with Skeleton
            <div className="space-y-4">
              <div className="bg-gold-deep/10 border border-gold-deep/30 rounded-lg p-3 animate-pulse">
                <div className="h-4 bg-gold-deep/20 rounded w-64" />
              </div>
              
              <div className="space-y-3">
                {[...Array(2)].map((_, i) => (
                  <SkeletonBusinessCard key={i} />
                ))}
              </div>
            </div>
          ) : businesses.length === 0 ? (
            // Estado vazio
            <div className="text-center py-16">
              <Store className="w-16 h-16 text-gold-deep/40 mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-content-primary mb-2">
                Nenhum negócio vinculado
              </h3>
              <p className="text-content-subtitle text-sm max-w-md mx-auto">
                Entre em contato com o administrador para vincular seu negócio à sua conta.
              </p>
              <button
                onClick={() => navigate('/')}
                className="mt-6 btn-gold"
              >
                Voltar ao Início
              </button>
            </div>
          ) : (
            <>
              {/* Resumo */}
              {totalPendingReviews > 0 && (
                <div className="bg-gold-deep/10 border border-gold-deep/30 rounded-lg p-4 mb-6">
                  <div className="flex items-center gap-2">
                    <AlertCircle className="w-5 h-5 text-gold-highlight" />
                    <span className="font-medium text-gold-highlight">
                      {totalPendingReviews} {totalPendingReviews === 1 ? 'review aguardando' : 'reviews aguardando'} resposta
                    </span>
                  </div>
                </div>
              )}

              {/* Business List */}
              <div className="space-y-4">
                <h2 className="text-lg font-semibold text-content-primary mb-4">
                  Seus Negócios
                </h2>
                
                <div className="grid gap-4 md:grid-cols-2">
                  {businesses.map((business) => (
                    <BusinessCard
                      key={business.business_id}
                      business={business}
                      onClick={() => setSelectedBusiness(business.business_id)}
                    />
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </PageTransition>
  );
}

interface BusinessCardProps {
  business: UserBusiness;
  onClick: () => void;
}

function BusinessCard({ business, onClick }: BusinessCardProps) {
  return (
    <div
      onClick={onClick}
      className="bg-brand-shadow/60 backdrop-blur-sm border border-gold-subtle rounded-lg p-6 hover:shadow-gold transition-all cursor-pointer hover:border-gold-base"
    >
      <div className="flex items-start justify-between mb-4">
        <div className="flex-1">
          <h3 className="font-semibold text-content-primary mb-2 text-lg">
            {business.business_name}
          </h3>
          <div className="flex items-center gap-4 text-sm text-content-subtitle">
            <div className="flex items-center gap-1">
              <Star className="w-4 h-4 text-gold-base fill-current" />
              <span className="font-medium">{business.average_rating.toFixed(1)}</span>
              <span>({business.total_reviews_count})</span>
            </div>
          </div>
        </div>
      </div>

      {/* Reviews Status */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <MessageCircle className="w-4 h-4 text-gold-base" />
          {business.pending_reviews_count > 0 ? (
            <span className="text-sm text-gold-highlight font-medium">
              {business.pending_reviews_count} pendente{business.pending_reviews_count !== 1 ? 's' : ''}
            </span>
          ) : (
            <span className="text-sm text-status-open font-medium">
              Todos respondidos
            </span>
          )}
        </div>
        
        {business.pending_reviews_count > 0 && (
          <div className="bg-gold-deep/20 text-gold-highlight text-xs px-2 py-1 rounded-full font-medium border border-gold-deep/30">
            {business.pending_reviews_count}
          </div>
        )}
      </div>

      {/* Action Button */}
      <div className="flex items-center justify-between">
        <span className="text-sm text-content-muted">
          Clique para gerenciar
        </span>
        <div className="text-gold-base font-medium">
          →
        </div>
      </div>
    </div>
  );
}
