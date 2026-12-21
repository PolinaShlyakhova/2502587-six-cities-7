import type { RootState } from './store';

export const selectReviews = (state: RootState) => state.reviews.reviews;
export const selectIsReviewPosting = (state: RootState): boolean => state.reviews.postRequestId !== null;
export const selectIsReviewsLoading = (state: RootState): boolean =>
  state.reviews.fetchRequestId !== null || selectIsReviewPosting(state);
export const selectReviewError = (state: RootState) => state.reviews.reviewError;
