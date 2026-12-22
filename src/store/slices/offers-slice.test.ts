import { describe, expect, it } from 'vitest';
import { CITIES } from '../../const';
import { fullOffer, offer, otherOffer } from '../../test-utils/fixtures';
import { makeTestStore } from '../../test-utils/test-store';
import { logout } from './user-slice';
import reducer, {
  changeCity, changeSortType, fetchOffers,
  fetchOfferDetails, fetchNearbyOffers, fetchFavorites, toggleFavorite,
  selectCurrentOfferId, selectFavoriteOffersByCity, selectIsOfferNotFound, selectLimitedNearbyOffers, selectSortedOffers,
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
      hasLoadedOffers: false,
      sortType: 'popular',
      isOffersLoading: false,
      offersError: null,
      offerDetails: null,
      nearbyOffers: [],
      isOfferLoading: false,
      offerDetailsFailure: null,
      favoriteOffers: [],
      hasLoadedFavorites: false,
      favoritesRequest: null,
      favoritesError: null,
      favoriteUpdateRequests: {},
      favoriteSession: 0,
      favoriteRevision: 0,
      accountSources: {},
    });
  });

  it('Меняет город и порядок сортировки', () => {
    expect(reducer(initialState, changeCity(CITIES[1]))).toEqual({ ...initialState, city: CITIES[1] });
    expect(reducer(initialState, changeSortType('price-high'))).toEqual({ ...initialState, sortType: 'price-high' });
  });

  it('Очищает данные предыдущего предложения при начале запроса', () => {
    const state = {
      ...initialState,
      offerDetailsFailure: { offerId: 'missing-offer', reason: 'NOT_FOUND' as const },
      offerDetails: fullOffer,
      nearbyOffers: [otherOffer],
    };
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
      ...initialState, offers: [offer], hasLoadedOffers: true,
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
      ...initialState, offerDetails: fullOffer,
    });
  });

  it.each(['NOT_FOUND', 'ERROR'] as const)('Обрабатывает ошибку загрузки предложения с причиной %s', (reason) => {
    const state = { ...initialState, isOfferLoading: true };
    expect(reducer(state, fetchOfferDetails.rejected(error, requestId, offer.id, reason))).toEqual({
      ...initialState, offerDetailsFailure: { offerId: offer.id, reason },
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

    expect(pending).toEqual({ ...state, favoritesRequest: { id: requestId, changes: [] } });
    expect(reducer(pending, fetchFavorites.fulfilled([favoriteOffer], requestId, undefined))).toEqual({
      ...initialState, favoriteOffers: [favoriteOffer], hasLoadedFavorites: true,
    });
    const failed = reducer(pending, fetchFavorites.rejected(error, requestId, undefined));
    expect(failed).toEqual({ ...state, favoritesError: 'Не удалось загрузить избранное.' });
    expect(reducer(failed, fetchFavorites.pending(requestId, undefined))).toEqual(pending);
  });

  it('Учитывает изменения закладок, подтверждённые во время загрузки избранного', () => {
    const savedOffer = { ...offer, isFavorite: true };
    const newFavorite = { ...otherOffer, isFavorite: true };
    const pending = reducer({ ...initialState, favoriteOffers: [savedOffer] }, fetchFavorites.pending(requestId, undefined));
    const removal = { offerId: offer.id, isFavorite: true };
    const addition = { offerId: otherOffer.id, isFavorite: false };
    const removing = reducer(pending, toggleFavorite.pending('remove', removal));
    const afterRemoval = reducer(removing, toggleFavorite.fulfilled(offer, 'remove', removal));
    const adding = reducer(afterRemoval, toggleFavorite.pending('add', addition));
    const afterAddition = reducer(adding, toggleFavorite.fulfilled(newFavorite, 'add', addition));
    expect(afterAddition.favoriteOffers).toEqual([newFavorite]);

    const loaded = reducer(afterAddition, fetchFavorites.fulfilled([savedOffer], requestId, undefined));
    expect(loaded.favoriteOffers).toEqual([newFavorite]);
  });

  it('Сбрасывает избранное при выходе и игнорирует запоздавший ответ', () => {
    const favorite = { ...offer, isFavorite: true };
    const pending = reducer({ ...initialState, favoriteOffers: [favorite] }, fetchFavorites.pending(requestId, undefined));
    const loggedOut = reducer(pending, logout());

    expect(loggedOut).toEqual({ ...initialState, favoriteSession: 1 });
    expect(reducer(loggedOut, fetchFavorites.fulfilled([favorite], requestId, undefined))).toBe(loggedOut);
  });

  it('Игнорирует запись из прежнего сеанса, даже если новый сеанс меняет ту же закладку', () => {
    const request = { offerId: offer.id, isFavorite: false };
    const favorite = { ...offer, isFavorite: true };
    const state = { ...initialState, offers: [offer], hasLoadedFavorites: true };
    const saving = reducer(state, toggleFavorite.pending('old-session', request));
    const loggedOut = reducer(saving, logout());
    const loading = reducer(loggedOut, fetchFavorites.pending(requestId, undefined));
    const loaded = reducer(loading, fetchFavorites.fulfilled([], requestId, undefined));
    const savingAgain = reducer(loaded, toggleFavorite.pending('new-session', request));

    expect(reducer(savingAgain, toggleFavorite.fulfilled(favorite, 'old-session', request))).toBe(savingAgain);
    expect(reducer(savingAgain, toggleFavorite.rejected(error, 'old-session', request))).toBe(savingAgain);
    expect(reducer(savingAgain, toggleFavorite.fulfilled(favorite, 'new-session', request)).favoriteOffers).toEqual([favorite]);
  });

  it('Сверяет закладки с текущим избранным, даже если ответ со страницей пришёл позже', () => {
    const pending = reducer(initialState, fetchFavorites.pending(requestId, undefined));
    const favorite = { ...otherOffer, isFavorite: true };
    const loaded = reducer(pending, fetchFavorites.fulfilled([favorite], requestId, undefined));
    const offers = reducer(loaded, fetchOffers.fulfilled([{ ...offer, isFavorite: true }, otherOffer], requestId, undefined));
    const details = reducer(offers, fetchOfferDetails.fulfilled({ ...fullOffer, isFavorite: true }, requestId, offer.id));
    const nearby = reducer(details, fetchNearbyOffers.fulfilled([otherOffer], requestId, offer.id));

    expect(nearby.offers).toEqual([offer, favorite]);
    expect(nearby.offerDetails).toEqual(fullOffer);
    expect(nearby.nearbyOffers).toEqual([favorite]);
  });

  it('Сохраняет статус карточек из ответа для текущего сеанса и сбрасывает его при выходе', () => {
    const meta = { bookmarkSnapshot: { session: initialState.favoriteSession, revision: 0 } };
    const loadedOffers = reducer(initialState, fetchOffers.fulfilled([offer], requestId, undefined, meta));
    const pending = reducer(loadedOffers, fetchFavorites.pending(requestId, undefined));
    const favorite = { ...offer, isFavorite: true };
    const loaded = reducer(pending, fetchFavorites.fulfilled([favorite], requestId, undefined));

    expect(loaded.offers).toEqual([offer]);
    expect(loaded.favoriteOffers).toEqual([favorite]);

    const loggedOut = reducer(loaded, logout());
    const staleOffers = reducer(loggedOut, fetchOffers.fulfilled([favorite], 'old', undefined, meta));
    expect(staleOffers.offers).toEqual([offer]);
    expect(staleOffers.favoriteOffers).toEqual([]);
  });

  it('Обновляет статус предложения во всех списках и добавляет его в избранное один раз', () => {
    const state = {
      ...initialState,
      offers: [offer, otherOffer],
      nearbyOffers: [offer, otherOffer],
      offerDetails: fullOffer,
    };
    const favorite = { ...offer, isFavorite: true };
    const request = { offerId: offer.id, isFavorite: false };
    const action = toggleFavorite.fulfilled(favorite, requestId, request);
    const updated = reducer(reducer(state, toggleFavorite.pending(requestId, request)), action);

    expect(updated).toEqual({
      ...state,
      offers: [favorite, otherOffer],
      nearbyOffers: [favorite, otherOffer],
      offerDetails: { ...fullOffer, isFavorite: true },
      favoriteOffers: [favorite],
      favoriteRevision: 1,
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
    const request = { offerId: offer.id, isFavorite: true };
    const action = toggleFavorite.fulfilled(offer, requestId, request);

    expect(reducer(reducer(state, toggleFavorite.pending(requestId, request)), action)).toEqual({
      ...state,
      offers: [offer, otherFavorite],
      nearbyOffers: [offer],
      offerDetails: fullOffer,
      favoriteOffers: [otherFavorite],
      favoriteRevision: 1,
    });
  });
});

describe('Селекторы предложений', () => {
  const cologneOffer = { ...offer, id: 'cologne-room', city: CITIES[1] };

  it('Определяет идентификатор предложения по результату загрузки', () => {
    const store = makeTestStore();
    const missingOfferId = 'missing-offer';

    expect(selectCurrentOfferId(store.getState())).toBeNull();
    store.dispatch(fetchOfferDetails.rejected(error, requestId, missingOfferId, 'NOT_FOUND'));
    expect(selectCurrentOfferId(store.getState())).toBe(missingOfferId);
    expect(selectIsOfferNotFound(store.getState())).toBe(true);

    store.dispatch(fetchOfferDetails.pending(requestId, offer.id));
    expect(selectCurrentOfferId(store.getState())).toBeNull();
    store.dispatch(fetchOfferDetails.fulfilled(fullOffer, requestId, offer.id));
    expect(selectCurrentOfferId(store.getState())).toBe(fullOffer.id);
    expect(selectIsOfferNotFound(store.getState())).toBe(false);
  });

  it('Фильтрует предложения по городу, сортирует их и переиспользует результат при посторонних обновлениях', () => {
    const cheaperOffer = { ...otherOffer, price: offer.price - 10, rating: offer.rating + 0.1 };
    const offers = [offer, cologneOffer, cheaperOffer];
    const store = makeTestStore({ offers: { ...initialState, offers } });
    const sorted = selectSortedOffers(store.getState());
    expect(sorted).toEqual([offer, cheaperOffer]);

    store.dispatch(fetchFavorites.pending(requestId, undefined));
    expect(selectSortedOffers(store.getState())).toBe(sorted);

    store.dispatch(changeSortType('price-low'));
    expect(selectSortedOffers(store.getState())).toEqual([cheaperOffer, offer]);
    store.dispatch(changeSortType('price-high'));
    expect(selectSortedOffers(store.getState())).toEqual([offer, cheaperOffer]);
    store.dispatch(changeSortType('rating'));
    expect(selectSortedOffers(store.getState())).toEqual([cheaperOffer, offer]);
    store.dispatch(changeSortType('popular'));
    expect(selectSortedOffers(store.getState())).toEqual([offer, cheaperOffer]);
    expect(store.getState().offers.offers).toEqual([offer, cologneOffer, cheaperOffer]);

    store.dispatch(changeCity(CITIES[1]));
    expect(selectSortedOffers(store.getState())).toEqual([cologneOffer]);
  });

  it('Группирует избранное по городам и пересчитывает группы после удаления', () => {
    const favoriteOffers = [offer, cologneOffer, otherOffer].map((item) => ({ ...item, isFavorite: true }));
    const store = makeTestStore({ offers: { ...initialState, favoriteOffers } });
    const groups = selectFavoriteOffersByCity(store.getState());
    expect(groups).toEqual({ Paris: [favoriteOffers[0], favoriteOffers[2]], Cologne: [favoriteOffers[1]] });

    store.dispatch(changeSortType('rating'));
    expect(selectFavoriteOffersByCity(store.getState())).toBe(groups);

    const request = { offerId: cologneOffer.id, isFavorite: true };
    store.dispatch(toggleFavorite.pending(requestId, request));
    store.dispatch(toggleFavorite.fulfilled(cologneOffer, requestId, request));
    expect(selectFavoriteOffersByCity(store.getState())).toEqual({ Paris: groups.Paris });
  });

  it('Возвращает первые три предложения поблизости и сохраняет ссылку при смене сортировки', () => {
    const fourthOffer = { ...otherOffer, id: 'fourth-offer' };
    const nearbyOffers = [offer, otherOffer, cologneOffer, fourthOffer];
    const store = makeTestStore({ offers: { ...initialState, nearbyOffers } });
    const limited = selectLimitedNearbyOffers(store.getState());
    expect(limited).toEqual([offer, otherOffer, cologneOffer]);

    store.dispatch(changeSortType('rating'));
    expect(selectLimitedNearbyOffers(store.getState())).toBe(limited);

    store.dispatch(fetchNearbyOffers.fulfilled([fourthOffer], requestId, offer.id));
    expect(selectLimitedNearbyOffers(store.getState())).toEqual([fourthOffer]);
  });
});
