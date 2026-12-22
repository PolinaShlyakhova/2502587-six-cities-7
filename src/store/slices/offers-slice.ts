import { createSlice, createAsyncThunk, createSelector, type PayloadAction } from '@reduxjs/toolkit';
import type { AxiosError } from 'axios';
import type { ApiRequestErrorConfig } from '../../api';
import type { RootState } from '../store';
import { ApiRoute, CITIES, CityName, HttpStatus, FavoriteStatus, TOKEN_HEADER, TOKEN_NAME } from '../../const';
import type { City, Offer, SortType, FullOffer } from '../../types';
import { checkAuthorization, login, logout } from './user-slice';

type FavoriteChange = { offerId: string; isFavorite: boolean };
type FavoritesRequest = { id: string; changes: Offer[] };
type FavoritesRequestConfig = ApiRequestErrorConfig & {
  state: { offers: { favoritesRequest: FavoritesRequest | null } };
};
type FavoriteUpdateRequests = Partial<Record<string, string>>;
type FavoriteUpdateConfig = ApiRequestErrorConfig & {
  state: { offers: { hasLoadedFavorites: boolean; favoriteUpdateRequests: FavoriteUpdateRequests } };
};
type OfferSource = 'offers' | 'offerDetails' | 'nearbyOffers';
type BookmarkSnapshot = { session: number | null; revision: number };
type OfferReadState = { offers: Pick<OffersState, 'favoriteSession' | 'favoriteRevision' | 'isOffersLoading'> };
type OfferReadConfig<ErrorValue = string> = ApiRequestErrorConfig<ErrorValue> & {
  state: OfferReadState;
  fulfilledMeta: { bookmarkSnapshot: BookmarkSnapshot };
};

const OfferDetailsError = {
  NotFound: 'NOT_FOUND',
  RequestFailed: 'ERROR',
} as const;

type OfferDetailsError = typeof OfferDetailsError[keyof typeof OfferDetailsError];
type OfferDetailsFailure = { offerId: string; reason: OfferDetailsError };

const FAVORITES_LOAD_ERROR = 'Не удалось загрузить избранное.';
const NEARBY_OFFERS_LIMIT = 3;

export type OffersState = {
  city: City;
  offers: Offer[];
  hasLoadedOffers: boolean;
  sortType: SortType;
  isOffersLoading: boolean;
  offersError: string | null;
  offerDetails: FullOffer | null;
  nearbyOffers: Offer[];
  isOfferLoading: boolean;
  offerDetailsFailure: OfferDetailsFailure | null;
  favoriteOffers: Offer[];
  hasLoadedFavorites: boolean;
  favoritesRequest: FavoritesRequest | null;
  favoritesError: string | null;
  favoriteUpdateRequests: FavoriteUpdateRequests;
  favoriteSession: number;
  favoriteRevision: number;
  accountSources: Partial<Record<OfferSource, true>>;
};

const DEFAULT_CITY = CITIES.find((city) => city.name === CityName.Paris) || CITIES[0];

const INITIAL_STATE: OffersState = {
  city: DEFAULT_CITY,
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
};

function offerRequest({ offers }: OfferReadState, signal: AbortSignal) {
  const token = localStorage.getItem(TOKEN_NAME);
  return {
    options: { headers: { [TOKEN_HEADER]: token ?? false }, signal },
    meta: { bookmarkSnapshot: { session: token ? offers.favoriteSession : null, revision: offers.favoriteRevision } },
  };
}

export const fetchOffers = createAsyncThunk<Offer[], undefined, OfferReadConfig>(
  'offers/fetchOffers',
  async (...[, { extra, getState, signal, fulfillWithValue, rejectWithValue }]) => {
    try {
      const { api } = extra;
      const { options, meta } = offerRequest(getState(), signal);
      const { data: offers } = await api.get<Offer[]>(ApiRoute.Offers, options);
      return fulfillWithValue(offers, meta);
    } catch {
      return rejectWithValue('Не удалось загрузить предложения. Проверьте соединение.');
    }
  },
  { condition: (...[, { getState }]) => !getState().offers.isOffersLoading }
);

export const fetchOfferDetails = createAsyncThunk<FullOffer, string, OfferReadConfig<OfferDetailsError>>(
  'offers/fetchOfferDetails',
  async (offerId, { extra, getState, signal, fulfillWithValue, rejectWithValue }) => {
    try {
      const { api } = extra;
      const { options, meta } = offerRequest(getState(), signal);
      const { data } = await api.get<FullOffer>(`${ApiRoute.Offers}/${offerId}`, options);
      return fulfillWithValue(data, meta);
    } catch (error) {
      const axiosError = error as AxiosError;
      if (axiosError.response?.status === HttpStatus.NotFound) {
        return rejectWithValue(OfferDetailsError.NotFound);
      }
      return rejectWithValue(OfferDetailsError.RequestFailed);
    }
  }
);

export const fetchNearbyOffers = createAsyncThunk<Offer[], string, OfferReadConfig>(
  'offers/fetchNearbyOffers',
  async (offerId, { extra, getState, signal, fulfillWithValue }) => {
    const { api } = extra;
    const { options, meta } = offerRequest(getState(), signal);
    const { data: nearbyOffers } = await api.get<Offer[]>(`${ApiRoute.Offers}/${offerId}/${ApiRoute.Nearby}`, options);
    return fulfillWithValue(nearbyOffers, meta);
  }
);

export const selectIsFavoriteToggleDisabled = ({ offers }: FavoriteUpdateConfig['state'], offerId: string): boolean =>
  !offers.hasLoadedFavorites || Object.hasOwn(offers.favoriteUpdateRequests, offerId);

export const toggleFavorite = createAsyncThunk<
  Offer,
  FavoriteChange,
  FavoriteUpdateConfig
>(
  'offers/toggleFavorite',
  async ({ offerId, isFavorite }, { extra, rejectWithValue }) => {
    try {
      const { api } = extra;
      const status = isFavorite ? FavoriteStatus.Remove : FavoriteStatus.Add;
      const token = localStorage.getItem(TOKEN_NAME);
      const { data } = await api.post<Offer>(`${ApiRoute.Favorites}/${offerId}/${status}`, undefined, {
        headers: { [TOKEN_HEADER]: token ?? false },
      });
      return data;
    } catch {
      return rejectWithValue('Не удалось изменить статус избранного');
    }
  },
  { condition: ({ offerId }, { getState }) => !selectIsFavoriteToggleDisabled(getState(), offerId) }
);

export const fetchFavorites = createAsyncThunk<Offer[], undefined, FavoritesRequestConfig>(
  'offers/fetchFavorites',
  async (...[, { extra, rejectWithValue }]) => {
    try {
      const { api } = extra;
      const { data: favoriteOffers } = await api.get<Offer[]>(ApiRoute.Favorites);
      return favoriteOffers;
    } catch {
      return rejectWithValue(FAVORITES_LOAD_ERROR);
    }
  },
  { condition: (...[, { getState }]) => getState().offers.favoritesRequest === null }
);

function updateFavoriteOffers(favorites: Offer[], updatedOffer: Offer): void {
  const index = favorites.findIndex((offer) => offer.id === updatedOffer.id);
  if (updatedOffer.isFavorite && index === -1) {
    favorites.push(updatedOffer);
  }
  if (!updatedOffer.isFavorite && index !== -1) {
    favorites.splice(index, 1);
  }
}

const getFavoriteIds = (favorites: Offer[]): ReadonlySet<string> => new Set(favorites.map(({ id }) => id));

function withFavoriteStatus<T extends Offer>(offer: T, favoriteIds: ReadonlySet<string>): T {
  const isFavorite = favoriteIds.has(offer.id);
  return offer.isFavorite === isFavorite ? offer : { ...offer, isFavorite };
}

function syncFavoriteStatuses(state: OffersState, keepAccountSources = false): void {
  const favoriteIds = getFavoriteIds(state.favoriteOffers);
  if (!keepAccountSources || !state.accountSources.offers) {
    state.offers = state.offers.map((offer) => withFavoriteStatus(offer, favoriteIds));
  }
  if (!keepAccountSources || !state.accountSources.nearbyOffers) {
    state.nearbyOffers = state.nearbyOffers.map((offer) => withFavoriteStatus(offer, favoriteIds));
  }
  if (state.offerDetails && (!keepAccountSources || !state.accountSources.offerDetails)) {
    state.offerDetails = withFavoriteStatus(state.offerDetails, favoriteIds);
  }
}

function resolveBookmarkStatuses<T extends Offer>(state: OffersState, source: OfferSource, offers: T[], snapshot?: BookmarkSnapshot): T[] {
  if (snapshot?.session === state.favoriteSession && snapshot.revision === state.favoriteRevision) {
    state.accountSources[source] = true;
    return offers;
  }

  delete state.accountSources[source];
  const favoriteIds = getFavoriteIds(state.favoriteOffers);
  return offers.map((offer) => withFavoriteStatus(offer, favoriteIds));
}

function resetFavoriteSession(state: OffersState): void {
  state.favoriteSession += 1;
  state.favoriteRevision = 0;
  state.favoriteOffers = [];
  state.hasLoadedFavorites = false;
  state.favoritesRequest = null;
  state.favoritesError = null;
  state.favoriteUpdateRequests = {};
  state.accountSources = {};
  syncFavoriteStatuses(state);
}

const offersSlice = createSlice({
  name: 'offers',
  initialState: INITIAL_STATE,
  reducers: {
    changeCity: function cityReducer(state, action: PayloadAction<City>) {
      state.city = action.payload;
    },
    changeSortType: function sortTypeReducer(state, action: PayloadAction<SortType>) {
      state.sortType = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchOffers.pending, (state) => {
        state.isOffersLoading = true;
        state.offersError = null;
      })
      .addCase(fetchOffers.fulfilled, (state, action) => {
        state.isOffersLoading = false;
        state.hasLoadedOffers = true;
        state.offers = resolveBookmarkStatuses(state, 'offers', action.payload, action.meta.bookmarkSnapshot);
      })
      .addCase(fetchOffers.rejected, (state, action) => {
        state.isOffersLoading = false;
        state.offersError = action.payload || 'Неизвестная ошибка';
      })
      .addCase(fetchOfferDetails.pending, (state) => {
        state.isOfferLoading = true;
        state.offerDetailsFailure = null;
        state.offerDetails = null;
        state.nearbyOffers = [];
        delete state.accountSources.offerDetails;
        delete state.accountSources.nearbyOffers;
      })
      .addCase(fetchOfferDetails.fulfilled, (state, action) => {
        state.isOfferLoading = false;
        [state.offerDetails] = resolveBookmarkStatuses(state, 'offerDetails', [action.payload], action.meta.bookmarkSnapshot);
        state.offerDetailsFailure = null;
      })
      .addCase(fetchOfferDetails.rejected, (state, action) => {
        if (action.meta.aborted) {
          return;
        }
        state.isOfferLoading = false;
        state.offerDetails = null;
        state.offerDetailsFailure = {
          offerId: action.meta.arg,
          reason: action.payload ?? OfferDetailsError.RequestFailed,
        };
      })
      .addCase(fetchNearbyOffers.fulfilled, (state, action) => {
        state.nearbyOffers = resolveBookmarkStatuses(state, 'nearbyOffers', action.payload, action.meta.bookmarkSnapshot);
      })
      .addCase(toggleFavorite.pending, (state, { meta }) => {
        state.favoriteUpdateRequests[meta.arg.offerId] = meta.requestId;
      })
      .addCase(toggleFavorite.fulfilled, (state, action) => {
        const { arg: { offerId }, requestId } = action.meta;
        if (state.favoriteUpdateRequests[offerId] !== requestId) {
          return;
        }
        delete state.favoriteUpdateRequests[offerId];
        state.favoriteRevision += 1;

        const updatedOffer = action.payload;
        const offerIndex = state.offers.findIndex((offer) => offer.id === updatedOffer.id);
        if (offerIndex !== -1) {
          state.offers[offerIndex] = updatedOffer;
        }

        const nearbyIndex = state.nearbyOffers.findIndex((offer) => offer.id === updatedOffer.id);
        if (nearbyIndex !== -1) {
          state.nearbyOffers[nearbyIndex] = updatedOffer;
        }

        if (state.offerDetails && state.offerDetails.id === updatedOffer.id) {
          state.offerDetails.isFavorite = updatedOffer.isFavorite;
        }

        updateFavoriteOffers(state.favoriteOffers, updatedOffer);
        state.favoritesRequest?.changes.push(updatedOffer);
      })
      .addCase(toggleFavorite.rejected, (state, { meta }) => {
        const { arg: { offerId }, requestId } = meta;
        if (state.favoriteUpdateRequests[offerId] === requestId) {
          delete state.favoriteUpdateRequests[offerId];
        }
      })
      .addCase(fetchFavorites.pending, (state, action) => {
        state.favoritesRequest = { id: action.meta.requestId, changes: [] };
        state.favoritesError = null;
      })
      .addCase(fetchFavorites.fulfilled, (state, action) => {
        const request = state.favoritesRequest;
        if (request?.id !== action.meta.requestId) {
          return;
        }

        const favorites = action.payload.map((offer) => offer.isFavorite ? offer : { ...offer, isFavorite: true });
        request.changes.forEach((updatedOffer) => updateFavoriteOffers(favorites, updatedOffer));
        state.favoriteOffers = favorites;
        syncFavoriteStatuses(state, !state.hasLoadedFavorites);
        state.hasLoadedFavorites = true;
        state.favoritesRequest = null;
      })
      .addCase(fetchFavorites.rejected, (state, action) => {
        if (state.favoritesRequest?.id !== action.meta.requestId) {
          return;
        }
        state.favoritesRequest = null;
        state.favoritesError = action.payload || FAVORITES_LOAD_ERROR;
      })
      .addCase(logout, resetFavoriteSession)
      .addCase(checkAuthorization.rejected, resetFavoriteSession)
      .addCase(login.fulfilled, resetFavoriteSession);
  },
});

const selectOffers = (state: RootState) => state.offers.offers;
const selectNearbyOffers = (state: RootState) => state.offers.nearbyOffers;
const selectFavoriteOffers = (state: RootState) => state.offers.favoriteOffers;

export const selectCity = (state: RootState) => state.offers.city;
export const selectSortType = (state: RootState) => state.offers.sortType;
export const selectIsOffersLoading = (state: RootState) => state.offers.isOffersLoading;
export const selectHasLoadedOffers = (state: RootState) => state.offers.hasLoadedOffers;
export const selectOffersError = (state: RootState) => state.offers.offersError;
export const selectOfferDetails = (state: RootState) => state.offers.offerDetails;
export const selectIsOfferLoading = (state: RootState) => state.offers.isOfferLoading;
export const selectIsOfferNotFound = (state: RootState) =>
  state.offers.offerDetailsFailure?.reason === OfferDetailsError.NotFound;
export const selectCurrentOfferId = (state: RootState) =>
  selectOfferDetails(state)?.id ?? state.offers.offerDetailsFailure?.offerId ?? null;
export const selectFavoriteCount = (state: RootState) => selectFavoriteOffers(state).length;
export const selectIsFavoritesLoading = (state: RootState) => state.offers.favoritesRequest !== null;
export const selectFavoritesError = (state: RootState) => state.offers.favoritesError;

export const selectSortedOffers = createSelector(
  [selectOffers, selectCity, selectSortType],
  (offers, city, sortType) => {
    const cityOffers = offers.filter((offer) => offer.city.name === city.name);
    return cityOffers.sort((firstOffer, secondOffer) => {
      switch (sortType) {
        case 'price-low': return firstOffer.price - secondOffer.price;
        case 'price-high': return secondOffer.price - firstOffer.price;
        case 'rating': return secondOffer.rating - firstOffer.rating;
        default: return 0;
      }
    });
  }
);

export const selectLimitedNearbyOffers = createSelector(
  [selectNearbyOffers],
  (offers) => offers.slice(0, NEARBY_OFFERS_LIMIT)
);

export const selectFavoriteOffersByCity = createSelector(
  [selectFavoriteOffers],
  (offers) => offers.reduce<Record<string, Offer[]>>((cityGroups, offer) => {
    const city = offer.city.name;
    if (!cityGroups[city]) {
      cityGroups[city] = [];
    }
    cityGroups[city].push(offer);
    return cityGroups;
  }, {})
);

export default offersSlice.reducer;
export const { changeCity, changeSortType } = offersSlice.actions;
