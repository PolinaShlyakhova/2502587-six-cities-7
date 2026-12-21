import { createSlice, createAsyncThunk, createSelector, type PayloadAction } from '@reduxjs/toolkit';
import type { AxiosError } from 'axios';
import type { ApiRequestConfig, ApiRequestErrorConfig } from '../../api';
import type { RootState } from '../store';
import { ApiRoute, CITIES, CityName, HttpStatus, FavoriteStatus } from '../../const';
import type { City, Offer, SortType, FullOffer } from '../../types';
import { logout } from './user-slice';

type FavoriteChange = { offerId: string; isFavorite: boolean };
type FavoritesRequest = { id: string; changes: Offer[] };
type FavoritesRequestConfig = ApiRequestErrorConfig & {
  state: { offers: { favoritesRequest: FavoritesRequest | null } };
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
  sortType: SortType;
  isOffersLoading: boolean;
  offersError: string | null;
  offerDetails: FullOffer | null;
  nearbyOffers: Offer[];
  isOfferLoading: boolean;
  offerDetailsFailure: OfferDetailsFailure | null;
  favoriteOffers: Offer[];
  favoritesRequest: FavoritesRequest | null;
  favoritesError: string | null;
};

const DEFAULT_CITY = CITIES.find((city) => city.name === CityName.Paris) || CITIES[0];

const INITIAL_STATE: OffersState = {
  city: DEFAULT_CITY,
  offers: [],
  sortType: 'popular',
  isOffersLoading: false,
  offersError: null,
  offerDetails: null,
  nearbyOffers: [],
  isOfferLoading: false,
  offerDetailsFailure: null,
  favoriteOffers: [],
  favoritesRequest: null,
  favoritesError: null,
};

export const fetchOffers = createAsyncThunk<Offer[], undefined, ApiRequestErrorConfig>(
  'offers/fetchOffers',
  async (...[, { extra, rejectWithValue }]) => {
    try {
      const { api } = extra;
      const { data: offers } = await api.get<Offer[]>(ApiRoute.Offers);
      return offers;
    } catch {
      return rejectWithValue('Не удалось загрузить предложения. Проверьте соединение.');
    }
  }
);

export const fetchOfferDetails = createAsyncThunk<FullOffer, string, ApiRequestErrorConfig<OfferDetailsError>>(
  'offers/fetchOfferDetails',
  async (offerId, { extra, rejectWithValue, signal }) => {
    try {
      const { api } = extra;
      const { data } = await api.get<FullOffer>(`${ApiRoute.Offers}/${offerId}`, { signal });
      return data;
    } catch (error) {
      const axiosError = error as AxiosError;
      if (axiosError.response?.status === HttpStatus.NotFound) {
        return rejectWithValue(OfferDetailsError.NotFound);
      }
      return rejectWithValue(OfferDetailsError.RequestFailed);
    }
  }
);

export const fetchNearbyOffers = createAsyncThunk<Offer[], string, ApiRequestConfig>(
  'offers/fetchNearbyOffers',
  async (offerId, { extra, signal }) => {
    const { api } = extra;
    const { data: nearbyOffers } = await api.get<Offer[]>(`${ApiRoute.Offers}/${offerId}/${ApiRoute.Nearby}`, { signal });
    return nearbyOffers;
  }
);

export const toggleFavorite = createAsyncThunk<
  Offer,
  FavoriteChange,
  ApiRequestErrorConfig
>(
  'offers/toggleFavorite',
  async ({ offerId, isFavorite }, { extra, rejectWithValue }) => {
    try {
      const { api } = extra;
      const status = isFavorite ? FavoriteStatus.Remove : FavoriteStatus.Add;
      const { data } = await api.post<Offer>(`${ApiRoute.Favorites}/${offerId}/${status}`);
      return data;
    } catch {
      return rejectWithValue('Не удалось изменить статус избранного');
    }
  }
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
        state.offers = action.payload;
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
      })
      .addCase(fetchOfferDetails.fulfilled, (state, action) => {
        state.isOfferLoading = false;
        state.offerDetails = action.payload;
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
        state.nearbyOffers = action.payload;
      })
      .addCase(toggleFavorite.fulfilled, (state, action) => {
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
      .addCase(fetchFavorites.pending, (state, action) => {
        state.favoritesRequest = { id: action.meta.requestId, changes: [] };
        state.favoritesError = null;
      })
      .addCase(fetchFavorites.fulfilled, (state, action) => {
        const request = state.favoritesRequest;
        if (request?.id !== action.meta.requestId) {
          return;
        }

        const favorites = [...action.payload];
        request.changes.forEach((updatedOffer) => updateFavoriteOffers(favorites, updatedOffer));
        state.favoriteOffers = favorites;
        state.favoritesRequest = null;
      })
      .addCase(fetchFavorites.rejected, (state, action) => {
        if (state.favoritesRequest?.id !== action.meta.requestId) {
          return;
        }
        state.favoritesRequest = null;
        state.favoritesError = action.payload || FAVORITES_LOAD_ERROR;
      })
      .addCase(logout, (state) => {
        state.favoriteOffers = [];
        state.favoritesRequest = null;
        state.favoritesError = null;
      });
  },
});

const selectOffers = (state: RootState) => state.offers.offers;
const selectNearbyOffers = (state: RootState) => state.offers.nearbyOffers;
const selectFavoriteOffers = (state: RootState) => state.offers.favoriteOffers;

export const selectCity = (state: RootState) => state.offers.city;
export const selectSortType = (state: RootState) => state.offers.sortType;
export const selectIsOffersLoading = (state: RootState) => state.offers.isOffersLoading;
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
