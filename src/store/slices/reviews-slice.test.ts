import { describe, expect, it } from 'vitest';
import { review, newerReview } from '../../test-utils/fixtures';
import reducer, { fetchReviews, postReview } from './reviews-slice';

const initialState = reducer(undefined, { type: 'unknown' });
const requestId = 'request';
const offerId = 'apartment';
const error = new Error('Ошибка запроса');
const reviewInput = { offerId, comment: newerReview.comment, rating: newerReview.rating };

describe('Редьюсер отзывов', () => {
  it('Начинает с пустого списка отзывов и сброшенных признаков загрузки и ошибки', () => {
    expect(initialState).toEqual({ reviews: [], isReviewsLoading: false, reviewError: null });
  });

  it('Отмечает начало загрузки и заменяет отзывы после успешного запроса', () => {
    const state = { ...initialState, reviews: [review] };
    const pending = reducer(state, fetchReviews.pending(requestId, offerId));

    expect(pending).toEqual({ ...state, isReviewsLoading: true });
    expect(reducer(pending, fetchReviews.fulfilled([newerReview], requestId, offerId))).toEqual({
      ...initialState, reviews: [newerReview],
    });
  });

  it('Завершает загрузку и сохраняет прежние отзывы при ошибке запроса', () => {
    const state = { ...initialState, reviews: [review] };
    const pending = { ...state, isReviewsLoading: true };
    expect(reducer(pending, fetchReviews.rejected(error, requestId, offerId))).toEqual(state);
  });

  it('Сбрасывает предыдущую ошибку при отправке отзыва', () => {
    const state = { ...initialState, reviewError: 'Предыдущая ошибка' };
    expect(reducer(state, postReview.pending(requestId, reviewInput))).toEqual({
      ...initialState, isReviewsLoading: true,
    });
  });

  it('Добавляет отправленный отзыв в начало списка и завершает загрузку', () => {
    const state = { ...initialState, reviews: [review], isReviewsLoading: true };
    expect(reducer(state, postReview.fulfilled(newerReview, requestId, reviewInput))).toEqual({
      ...initialState, reviews: [newerReview, review],
    });
  });

  it.each([
    ['Ошибка отправки', 'Ошибка отправки'],
    [undefined, 'Ошибка отправки отзыва'],
  ])('Сохраняет ошибку отправки отзыва при значении %s и завершает загрузку', (payload, expectedError) => {
    const state = { ...initialState, reviews: [review], isReviewsLoading: true };
    expect(reducer(state, postReview.rejected(error, requestId, reviewInput, payload))).toEqual({
      ...initialState, reviews: [review], reviewError: expectedError,
    });
  });
});
