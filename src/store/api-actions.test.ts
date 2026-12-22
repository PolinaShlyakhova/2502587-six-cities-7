import axios from 'axios';
import MockAdapter from 'axios-mock-adapter';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createAPI } from '../api';
import { TOKEN_HEADER, TOKEN_NAME } from '../const';
import { fullOffer, newerReview, offer, otherOffer, review, user } from '../test-utils/fixtures';
import {changeCity, changeSortType, fetchFavorites, fetchNearbyOffers, fetchOfferDetails, fetchOffers, toggleFavorite,} from './slices/offers-slice';
import { fetchReviews, postReview } from './slices/reviews-slice';
import { checkAuthorization, endSession, login, logout } from './slices/user-slice';

const api = axios.create();
const dispatch = vi.fn();
const getState = () => ({
  offers: {
    favoritesRequest: null, hasLoadedFavorites: true, favoriteUpdateRequests: {},
    favoriteSession: 0, favoriteRevision: 0, isOffersLoading: false,
  },
  user: { isLoggingIn: false, isEndingSession: false, isCheckingAuthorization: false },
});
const extra = { api };
const detailsUrl = `/offers/${offer.id}`;
const nearbyUrl = `${detailsUrl}/nearby`;
const commentsUrl = `/comments/${offer.id}`;
const reviewInput = { offerId: offer.id, comment: review.comment, rating: review.rating };
const offerListRequests = [
  { thunk: fetchOffers, url: '/offers', message: 'Не удалось загрузить предложения. Проверьте соединение.' },
  { thunk: fetchFavorites, url: '/favorite', message: 'Не удалось загрузить избранное.' },
];
let apiMock: MockAdapter;

describe('Типы действий Redux', () => {
  it('Использует имена слайсов как домены синхронных действий', () => {
    expect([changeCity.type, changeSortType.type, logout.type]).toEqual([
      'offers/changeCity',
      'offers/changeSortType',
      'user/logout',
    ]);
  });

  it('Использует формат домен/действие для префиксов thunk', () => {
    expect([
      fetchOffers, fetchOfferDetails, fetchNearbyOffers, fetchFavorites, toggleFavorite,
      fetchReviews, postReview, login, checkAuthorization, endSession,
    ].map((thunk) => thunk.typePrefix)).toEqual([
      'offers/fetchOffers',
      'offers/fetchOfferDetails',
      'offers/fetchNearbyOffers',
      'offers/fetchFavorites',
      'offers/toggleFavorite',
      'reviews/fetchReviews',
      'reviews/postReview',
      'user/login',
      'user/checkAuthorization',
      'user/endSession',
    ]);
  });
});

beforeEach(() => {
  apiMock = new MockAdapter(api, { onNoMatch: 'throwException' });
  dispatch.mockClear();
});

afterEach(() => {
  apiMock.restore();
});

describe('Асинхронные операции', () => {
  it.each(offerListRequests)('Загружает предложения по адресу $url', async ({ thunk, url }) => {
    apiMock.onGet(url).reply(200, [offer]);

    await thunk()(dispatch, getState, extra);

    expect(dispatch.mock.calls).toEqual([
      [expect.objectContaining({ type: thunk.pending.type })],
      [expect.objectContaining({ type: thunk.fulfilled.type, payload: [offer] })],
    ]);
  });

  it.each(offerListRequests)('Возвращает сообщение об ошибке запроса к $url', async ({ thunk, url, message }) => {
    apiMock.onGet(url).reply(500);

    const action = await thunk()(dispatch, getState, extra);

    expect(action).toMatchObject({ type: thunk.rejected.type, payload: message });
    expect(apiMock.history.get.map(({ url: requestUrl }) => requestUrl)).toEqual([url]);
  });

  it('Загружает данные запрошенного предложения', async () => {
    apiMock.onGet(detailsUrl).reply(200, fullOffer);

    const action = await fetchOfferDetails(offer.id)(dispatch, getState, extra);

    expect(action).toMatchObject({ type: fetchOfferDetails.fulfilled.type, payload: fullOffer });
  });

  it.each([[404, 'NOT_FOUND'], [500, 'ERROR']])('Возвращает причину ошибки загрузки предложения при ответе HTTP %s', async (status, reason) => {
    apiMock.onGet(detailsUrl).reply(status);

    const action = await fetchOfferDetails(offer.id)(dispatch, getState, extra);

    expect(action).toMatchObject({ type: fetchOfferDetails.rejected.type, payload: reason });
  });

  it('Загружает предложения поблизости', async () => {
    apiMock.onGet(nearbyUrl).reply(200, [otherOffer]);

    const action = await fetchNearbyOffers(offer.id)(dispatch, getState, extra);

    expect(action).toMatchObject({ type: fetchNearbyOffers.fulfilled.type, payload: [otherOffer] });
  });

  it('Возвращает ошибку загрузки предложений поблизости', async () => {
    apiMock.onGet(nearbyUrl).reply(500);

    const action = await fetchNearbyOffers(offer.id)(dispatch, getState, extra);

    expect(action).toMatchObject({ type: fetchNearbyOffers.rejected.type, error: { message: 'Request failed with status code 500' } });
  });

  it.each([[1, true], [0, false]])('Отправляет статус избранного и возвращает обновлённое предложение', async (status, isFavorite) => {
    const updated = { ...offer, isFavorite };
    apiMock.onPost(`/favorite/${offer.id}/${status}`).reply(200, updated);

    const action = await toggleFavorite({ offerId: offer.id, isFavorite: !isFavorite })(dispatch, getState, extra);

    expect(action).toMatchObject({ type: toggleFavorite.fulfilled.type, payload: updated });
  });

  it('Возвращает сообщение об ошибке обновления избранного', async () => {
    const url = `/favorite/${offer.id}/1`;
    apiMock.onPost(url).reply(500);

    const action = await toggleFavorite({ offerId: offer.id, isFavorite: false })(dispatch, getState, extra);

    expect(action).toMatchObject({
      type: toggleFavorite.rejected.type, payload: 'Не удалось изменить статус избранного',
    });
    expect(apiMock.history.post.map((request) => request.url)).toEqual([url]);
  });

  it('Отправляет изменение избранного с токеном сеанса, в котором был начат запрос', async () => {
    const appApi = createAPI();
    const appApiMock = new MockAdapter(appApi, { onNoMatch: 'throwException' });
    const url = `/favorite/${offer.id}/1`;
    appApiMock.onPost(url).reply(200, { ...offer, isFavorite: true });

    try {
      localStorage.setItem(TOKEN_NAME, 'original-token');
      const pending = toggleFavorite({ offerId: offer.id, isFavorite: false })(dispatch, getState, { api: appApi });
      localStorage.setItem(TOKEN_NAME, 'next-token');

      expect(toggleFavorite.fulfilled.match(await pending)).toBe(true);
      expect(appApiMock.history.post[0].headers?.[TOKEN_HEADER]).toBe('original-token');
    } finally {
      appApiMock.restore();
      localStorage.removeItem(TOKEN_NAME);
    }
  });

  it('Загружает отзывы запрошенного предложения', async () => {
    apiMock.onGet(commentsUrl).reply(200, [review, newerReview]);

    const action = await fetchReviews(offer.id)(dispatch, getState, extra);

    expect(action).toMatchObject({ type: fetchReviews.fulfilled.type, payload: [review, newerReview] });
  });

  it('Возвращает ошибку загрузки отзывов', async () => {
    apiMock.onGet(commentsUrl).reply(500);

    const action = await fetchReviews(offer.id)(dispatch, getState, extra);

    expect(action).toMatchObject({ type: fetchReviews.rejected.type, error: { message: 'Request failed with status code 500' } });
  });

  it('Отправляет текст и оценку и возвращает сохранённый отзыв', async () => {
    const body = { comment: review.comment, rating: review.rating };
    apiMock.onPost(commentsUrl, body).reply(201, review);

    const action = await postReview(reviewInput)(dispatch, getState, extra);

    expect(action).toMatchObject({ type: postReview.fulfilled.type, payload: review });
  });

  it('Возвращает сообщение об ошибке отправки отзыва', async () => {
    apiMock.onPost(commentsUrl).reply(400);

    const action = await postReview(reviewInput)(dispatch, getState, extra);

    expect(action).toMatchObject({ type: postReview.rejected.type, payload: 'Не удалось отправить отзыв' });
    expect(apiMock.history.post.map(({ url }) => url)).toEqual([commentsUrl]);
  });

  it('Возвращает данные текущего пользователя после проверки авторизации', async () => {
    apiMock.onGet('/login').reply(200, user);

    const action = await checkAuthorization()(dispatch, getState, extra);

    expect(action).toMatchObject({ type: checkAuthorization.fulfilled.type, payload: user });
  });

  it('Возвращает ошибку проверки авторизации при ответе HTTP 401', async () => {
    apiMock.onGet('/login').reply(401);

    const action = await checkAuthorization()(dispatch, getState, extra);

    expect(action).toMatchObject({ type: checkAuthorization.rejected.type, error: { message: 'Request failed with status code 401' } });
  });
});

describe('Сеанс пользователя', () => {
  const credentials = { email: user.email, password: 'Password42' };
  const token = 'session-token';
  let previousToken: string | null;

  beforeEach(() => {
    previousToken = localStorage.getItem(TOKEN_NAME);
    localStorage.removeItem(TOKEN_NAME);
  });

  afterEach(() => {
    if (previousToken === null) {
      localStorage.removeItem(TOKEN_NAME);
    } else {
      localStorage.setItem(TOKEN_NAME, previousToken);
    }
  });

  it('Сохраняет токен после успешного входа', async () => {
    apiMock.onPost('/login', credentials).reply(200, { ...user, token });

    const action = await login(credentials)(dispatch, getState, extra);

    expect(action).toMatchObject({ type: login.fulfilled.type, payload: user });
    expect(localStorage.getItem(TOKEN_NAME)).toBe(token);
  });

  it('Передаёт сообщение сервера о неверных данных входа', async () => {
    const message = 'Проверьте пароль';
    apiMock.onPost('/login', credentials).reply(400, {
      message: 'Ошибка входа',
      details: [{ property: 'password', messages: [message] }],
    });

    const action = await login(credentials)(dispatch, getState, extra);

    expect(action).toMatchObject({ type: login.rejected.type, payload: message });
    expect(localStorage.getItem(TOKEN_NAME)).toBeNull();
  });

  it('Распознаёт недоступность сервера при проверке сеанса', async () => {
    apiMock.onGet('/login').networkError();

    const action = await checkAuthorization()(dispatch, getState, extra);

    expect(action).toMatchObject({
      type: checkAuthorization.rejected.type,
      payload: 'Сервер недоступен. Попробуйте войти позже.',
    });
  });

  it('Завершает текущий сеанс на сервере и удаляет токен', async () => {
    localStorage.setItem(TOKEN_NAME, token);
    apiMock.onDelete('/logout').reply(204);

    const action = await endSession()(dispatch, getState, extra);

    expect(action.type).toBe(endSession.fulfilled.type);
    expect(dispatch).toHaveBeenCalledWith(logout());
    expect(apiMock.history.delete[0].headers?.[TOKEN_HEADER]).toBe(token);
    expect(localStorage.getItem(TOKEN_NAME)).toBeNull();
  });

  it('Завершает локальный сеанс без запроса, если токен отсутствует', async () => {
    const action = await endSession()(dispatch, getState, extra);

    expect(action.type).toBe(endSession.fulfilled.type);
    expect(dispatch).toHaveBeenCalledWith(logout());
    expect(apiMock.history.delete).toHaveLength(0);
  });
});
