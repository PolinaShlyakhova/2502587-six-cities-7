import { describe, expect, it } from 'vitest';
import { CITIES } from '../../const';
import { fullOffer, offer, otherOffer } from '../../test-utils/fixtures';
import reducer, {
  changeCity, changeSortType, fillOffers, fetchOffers,
  fetchOfferDetails, fetchNearbyOffers, fetchFavorites, toggleFavorite,
} from './offers-slice';

const unknownAction = { type: 'unknown' };
const initialState = reducer(undefined, unknownAction);
const requestId = 'request';
const error = new Error('Ошибка запроса');

describe('Редьюсер предложений', () => {
  it('По умолчанию выбирает Париж и сортировку по популярности, списки пусты', () => {
    expect(initialState).toEqual({
      city: CITIES[0],
      offers: [],
      sortType: 'popular',
      isOffersLoading: false,
      offersError: null,
      offerDetails: null,
      nearbyOffers: [],
      isOfferLoading: false,
      isOfferNotFound: false,
      currentOfferId: null,
      favoriteOffers: [],
      isFavoritesLoading: false,
      favoritesError: null,
    });
  });

  it('Меняет город и порядок сортировки', () => {
    expect(reducer(initialState, changeCity(CITIES[1]))).toEqual({ ...initialState, city: CITIES[1] });
    expect(reducer(initialState, changeSortType('price-high'))).toEqual({ ...initialState, sortType: 'price-high' });
  });

  it('Заменяет список предложений', () => {
    expect(reducer({ ...initialState, offers: [otherOffer] }, fillOffers([offer])).offers).toEqual([offer]);
  });

  it('Очищает данные предыдущего предложения при начале запроса', () => {
    const state = { ...initialState, isOfferNotFound: true, offerDetails: fullOffer, nearbyOffers: [otherOffer] };
    const expected = { ...initialState, isOfferLoading: true };

    expect(reducer(state, fetchOfferDetails.pending(requestId, offer.id))).toEqual(expected);
  });

  it('Сбрасывает предыдущую ошибку при загрузке предложений', () => {
    const state = { ...initialState, offersError: 'Предыдущая ошибка' };
    expect(reducer(state, fetchOffers.pending(requestId, undefined))).toEqual({
      ...initialState, isOffersLoading: true,
    });
  });

  it('Сохраняет загруженные предложения и завершает загрузку', () => {
    const state = { ...initialState, isOffersLoading: true, offers: [otherOffer] };
    expect(reducer(state, fetchOffers.fulfilled([offer], requestId, undefined))).toEqual({
      ...initialState, offers: [offer],
    });
  });

  it.each([
    ['Предложения недоступны', 'Предложения недоступны'],
    [undefined, 'Неизвестная ошибка'],
  ])('Сохраняет ошибку загрузки предложений при значении %s и завершает загрузку', (payload, expectedError) => {
    const state = { ...initialState, isOffersLoading: true };
    expect(reducer(state, fetchOffers.rejected(error, requestId, undefined, payload))).toEqual({
      ...initialState, offersError: expectedError,
    });
  });

  it('Сохраняет запрошенное предложение и его идентификатор', () => {
    const state = { ...initialState, isOfferLoading: true };
    expect(reducer(state, fetchOfferDetails.fulfilled(fullOffer, requestId, offer.id))).toEqual({
      ...initialState, offerDetails: fullOffer, currentOfferId: offer.id,
    });
  });

  it.each([
    ['NOT_FOUND', true],
    ['ERROR', false],
  ])('Обрабатывает ошибку загрузки предложения с причиной %s', (reason, isOfferNotFound) => {
    const state = { ...initialState, isOfferLoading: true };
    expect(reducer(state, fetchOfferDetails.rejected(error, requestId, offer.id, reason))).toEqual({
      ...initialState, currentOfferId: offer.id, isOfferNotFound,
    });
  });

  it('Заменяет список предложений поблизости', () => {
    const state = { ...initialState, nearbyOffers: [offer] };
    expect(reducer(state, fetchNearbyOffers.fulfilled([otherOffer], requestId, offer.id)).nearbyOffers).toEqual([otherOffer]);
  });

  it('Обрабатывает начало, успех и ошибку загрузки избранного', () => {
    const state = { ...initialState, favoriteOffers: [otherOffer] };
    const pending = reducer(state, fetchFavorites.pending(requestId, undefined));
    const favoriteOffer = { ...offer, isFavorite: true };

    expect(pending).toEqual({ ...state, isFavoritesLoading: true });
    expect(reducer(pending, fetchFavorites.fulfilled([favoriteOffer], requestId, undefined))).toEqual({
      ...initialState, favoriteOffers: [favoriteOffer],
    });
    const failed = reducer(pending, fetchFavorites.rejected(error, requestId, undefined));
    expect(failed).toEqual({ ...state, favoritesError: 'Не удалось загрузить избранное.' });
    expect(reducer(failed, fetchFavorites.pending(requestId, undefined))).toEqual(pending);
  });

  it('Обновляет статус предложения во всех списках и добавляет его в избранное один раз', () => {
    const state = {
      ...initialState,
      offers: [offer, otherOffer],
      nearbyOffers: [offer, otherOffer],
      offerDetails: fullOffer,
    };
    const favorite = { ...offer, isFavorite: true };
    const action = toggleFavorite.fulfilled(favorite, requestId, { offerId: offer.id, status: 1 });
    const updated = reducer(state, action);

    expect(updated).toEqual({
      ...state,
      offers: [favorite, otherOffer],
      nearbyOffers: [favorite, otherOffer],
      offerDetails: { ...fullOffer, isFavorite: true },
      favoriteOffers: [favorite],
    });
    expect(reducer(updated, action).favoriteOffers).toEqual([favorite]);
  });

  it('Удаляет предложение из избранного и сохраняет остальные', () => {
    const favorite = { ...offer, isFavorite: true };
    const otherFavorite = { ...otherOffer, isFavorite: true };
    const state = {
      ...initialState,
      offers: [favorite, otherFavorite],
      nearbyOffers: [favorite],
      offerDetails: { ...fullOffer, isFavorite: true },
      favoriteOffers: [favorite, otherFavorite],
    };
    const action = toggleFavorite.fulfilled(offer, requestId, { offerId: offer.id, status: 0 });

    expect(reducer(state, action)).toEqual({
      ...state,
      offers: [offer, otherFavorite],
      nearbyOffers: [offer],
      offerDetails: fullOffer,
      favoriteOffers: [otherFavorite],
    });
  });
});
