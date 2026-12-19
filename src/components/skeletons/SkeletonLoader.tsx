interface SkeletonLoaderProps {
  className?: string;
}

export function SkeletonLoader({ className = "" }: SkeletonLoaderProps) {
  return <div className={`animate-pulse bg-brand-shadow/60 rounded ${className}`} />;
}

export function SkeletonCard() {
  return (
    <div className="bg-brand-shadow/40 backdrop-blur-sm rounded-xl border border-gold-subtle/30 p-4 animate-pulse">
      <div className="flex items-center gap-3 mb-3">
        <div className="w-10 h-10 bg-brand-shadow/80 rounded-lg" />
        <div className="flex-1">
          <div className="h-4 bg-brand-shadow/80 rounded mb-2 w-3/4" />
          <div className="h-3 bg-brand-shadow/60 rounded w-1/2" />
        </div>
      </div>
      <div className="space-y-2">
        <div className="h-3 bg-brand-shadow/60 rounded w-full" />
        <div className="h-3 bg-brand-shadow/60 rounded w-2/3" />
      </div>
      <div className="flex gap-2 mt-3">
        <div className="h-8 bg-brand-shadow/60 rounded flex-1" />
        <div className="h-8 bg-brand-shadow/60 rounded w-16" />
      </div>
    </div>
  );
}

export function SkeletonBusinessCard() {
  return (
    <div className="bg-brand-shadow/40 backdrop-blur-sm border border-gold-subtle/30 rounded-lg p-4 animate-pulse">
      <div className="flex items-start justify-between mb-3">
        <div className="flex-1">
          <div className="h-5 bg-brand-shadow/80 rounded mb-2 w-3/4" />
          <div className="flex items-center gap-4">
            <div className="h-4 bg-brand-shadow/60 rounded w-20" />
            <div className="h-4 bg-brand-shadow/60 rounded w-16" />
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 bg-brand-shadow/60 rounded" />
          <div className="h-4 bg-brand-shadow/60 rounded w-24" />
        </div>
        <div className="w-6 h-6 bg-brand-shadow/60 rounded-full" />
      </div>

      <div className="h-10 bg-brand-shadow/60 rounded w-full" />
    </div>
  );
}

export function SkeletonReviewCard() {
  return (
    <div className="bg-brand-shadow/30 backdrop-blur-sm rounded-lg p-4 animate-pulse border border-gold-subtle/20">
      <div className="mb-3">
        <div className="flex items-start justify-between mb-2">
          <div className="h-4 bg-brand-shadow/60 rounded w-32" />
          <div className="flex gap-1">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="w-4 h-4 bg-brand-shadow/60 rounded" />
            ))}
          </div>
        </div>
        <div className="space-y-2">
          <div className="h-3 bg-brand-shadow/50 rounded w-full" />
          <div className="h-3 bg-brand-shadow/50 rounded w-3/4" />
        </div>
        <div className="h-3 bg-brand-shadow/40 rounded w-24 mt-2" />
      </div>
    </div>
  );
}