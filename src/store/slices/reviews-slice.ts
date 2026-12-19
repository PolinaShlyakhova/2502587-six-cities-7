import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import type { ApiRequestConfig, ApiRequestErrorConfig } from '../../api';
import type { RootState } from '../store';
import { ApiRoute } from '../../const';
import type { ReviewData } from '../../types';

type ReviewSubmission = { offerId: string; comment: string; rating: number };

type ReviewsState = {
  reviews: ReviewData[];
  fetchRequestId: string | null;
  reviewError: string | null;
  postRequestId: string | null;
};

const INITIAL_STATE: ReviewsState = {
  reviews: [],
  fetchRequestId: null,
  reviewError: null,
  postRequestId: null,
};

export const fetchReviews = createAsyncThunk<ReviewData[], string, ApiRequestConfig>(
  'reviews/fetchReviews',
  async (offerId, { extra, signal }) => {
    const { api } = extra;
    const { data: reviews } = await api.get<ReviewData[]>(`${ApiRoute.Comments}/${offerId}`, { signal });
    return reviews.sort((firstReview, secondReview) => new Date(secondReview.date).getTime() - new Date(firstReview.date).getTime());
  }
);

export const postReview = createAsyncThunk<
  ReviewData,
  ReviewSubmission,
  ApiRequestErrorConfig
>(
  'reviews/postReview',
  async ({ offerId, comment, rating }, { extra, rejectWithValue }) => {
    try {
      const { api } = extra;
      const { data } = await api.post<ReviewData>(`${ApiRoute.Comments}/${offerId}`, { comment, rating });
      return data;
    } catch {
      return rejectWithValue('Не удалось отправить отзыв');
    }
  }
);

const reviewsSlice = createSlice({
  name: 'reviews',
  initialState: INITIAL_STATE,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchReviews.pending, (state, action) => {
        state.reviews = [];
        state.fetchRequestId = action.meta.requestId;
        state.reviewError = null;
        state.postRequestId = null;
      })
      .addCase(fetchReviews.fulfilled, (state, action) => {
        if (state.fetchRequestId !== action.meta.requestId) {
          return;
        }
        state.fetchRequestId = null;
        state.reviews = action.payload;
      })
      .addCase(fetchReviews.rejected, (state, action) => {
        if (state.fetchRequestId === action.meta.requestId) {
          state.fetchRequestId = null;
        }
      })
      .addCase(postReview.pending, (state, action) => {
        state.reviewError = null;
        state.postRequestId = action.meta.requestId;
      })
      .addCase(postReview.fulfilled, (state, action) => {
        if (state.postRequestId !== action.meta.requestId) {
          return;
        }
        state.postRequestId = null;
        state.reviews.unshift(action.payload);
      })
      .addCase(postReview.rejected, (state, action) => {
        if (state.postRequestId !== action.meta.requestId) {
          return;
        }
        state.postRequestId = null;
        state.reviewError = action.payload || 'Ошибка отправки отзыва';
      });
  },
});

export default reviewsSlice.reducer;
export const selectReviews = (state: RootState) => state.reviews.reviews;
export const selectIsReviewsLoading = ({ reviews }: RootState) =>
  reviews.fetchRequestId !== null || reviews.postRequestId !== null;
export const selectReviewError = (state: RootState) => state.reviews.reviewError;
