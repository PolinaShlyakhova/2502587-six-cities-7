import { describe, expect, it } from 'vitest';
import { review, newerReview } from '../../test-utils/fixtures';
import { makeTestStore } from '../../test-utils/test-store';
import { selectIsReviewPosting, selectIsReviewsLoading } from '../review-selectors';
import reducer, { fetchReviews, postReview } from './reviews-slice';

const initialState = reducer(undefined, { type: 'unknown' });
const requestId = 'request';
const offerId = 'apartment';
const error = new Error('Ошибка запроса');
const reviewInput = { offerId, comment: newerReview.comment, rating: newerReview.rating };

describe('Редьюсер отзывов', () => {
  it('Начинает с пустого списка отзывов и сброшенных признаков загрузки и ошибки', () => {
    expect(initialState).toEqual({ reviews: [], fetchRequestId: null, reviewError: null, postRequestId: null });
  });

  it('Отмечает начало загрузки и заменяет отзывы после успешного запроса', () => {
    const state = { ...initialState, reviews: [review] };
    const pending = reducer(state, fetchReviews.pending(requestId, offerId));

    expect(pending).toEqual({ ...initialState, fetchRequestId: requestId });
    expect(reducer(pending, fetchReviews.fulfilled([newerReview], requestId, offerId))).toEqual({
      ...initialState, reviews: [newerReview],
    });
  });

  it('Завершает загрузку и оставляет список пустым при ошибке запроса', () => {
    const state = { ...initialState, reviews: [review] };
    const pending = reducer(state, fetchReviews.pending(requestId, offerId));
    expect(reducer(pending, fetchReviews.rejected(error, requestId, offerId))).toEqual(initialState);
  });

  it('Сбрасывает предыдущую ошибку при отправке отзыва', () => {
    const state = { ...initialState, reviewError: 'Предыдущая ошибка' };
    expect(reducer(state, postReview.pending(requestId, reviewInput))).toEqual({
      ...initialState, postRequestId: requestId,
    });
  });

  it('Добавляет отправленный отзыв в начало списка и завершает загрузку', () => {
    const state = reducer({ ...initialState, reviews: [review] }, postReview.pending(requestId, reviewInput));
    expect(reducer(state, postReview.fulfilled(newerReview, requestId, reviewInput))).toEqual({
      ...initialState, reviews: [newerReview, review],
    });
  });

  it.each([
    ['Ошибка отправки', 'Ошибка отправки'],
    [undefined, 'Ошибка отправки отзыва'],
  ])('Сохраняет ошибку отправки отзыва при значении %s и завершает загрузку', (payload, expectedError) => {
    const state = reducer({ ...initialState, reviews: [review] }, postReview.pending(requestId, reviewInput));
    expect(reducer(state, postReview.rejected(error, requestId, reviewInput, payload))).toEqual({
      ...initialState, reviews: [review], reviewError: expectedError,
    });
  });

  it('Игнорирует завершение отправки отзыва после перехода на другое предложение', () => {
    const posting = reducer(initialState, postReview.pending(requestId, reviewInput));
    const nextOffer = reducer(posting, fetchReviews.pending('next-request', 'next-offer'));

    expect(reducer(nextOffer, postReview.fulfilled(newerReview, requestId, reviewInput))).toEqual(nextOffer);
    expect(reducer(nextOffer, postReview.rejected(error, requestId, reviewInput))).toEqual(nextOffer);
  });

  it('Вычисляет признак загрузки по активным запросам и игнорирует отмену старого запроса', () => {
    const store = makeTestStore();
    const nextRequestId = 'next-request';
    const nextOfferId = 'next-offer';
    expect(selectIsReviewsLoading(store.getState())).toBe(false);

    store.dispatch(fetchReviews.pending(requestId, offerId));
    expect(selectIsReviewsLoading(store.getState())).toBe(true);
    expect(selectIsReviewPosting(store.getState())).toBe(false);
    store.dispatch(fetchReviews.pending(nextRequestId, nextOfferId));
    const abortError = { name: 'AbortError', message: 'Запрос отменён' };
    store.dispatch(fetchReviews.rejected(abortError, requestId, offerId));
    expect(selectIsReviewsLoading(store.getState())).toBe(true);

    store.dispatch(fetchReviews.fulfilled([], nextRequestId, nextOfferId));
    expect(selectIsReviewsLoading(store.getState())).toBe(false);
    store.dispatch(postReview.pending(requestId, reviewInput));
    expect(selectIsReviewsLoading(store.getState())).toBe(true);
    expect(selectIsReviewPosting(store.getState())).toBe(true);
    store.dispatch(postReview.fulfilled(newerReview, requestId, reviewInput));
    expect(selectIsReviewsLoading(store.getState())).toBe(false);
    expect(selectIsReviewPosting(store.getState())).toBe(false);
  });
});
