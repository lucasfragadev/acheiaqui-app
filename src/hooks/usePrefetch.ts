import { useQueryClient } from "@tanstack/react-query";
import { reviewsQueryOptions } from "./useReviews";

export function usePrefetch() {
  const queryClient = useQueryClient();

  const prefetchReviews = (comercioId: string) => {
    queryClient.prefetchQuery(reviewsQueryOptions(comercioId));
  };

  return { prefetchReviews };
}
