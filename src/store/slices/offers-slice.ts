import { createSlice, createAsyncThunk, createSelector, type PayloadAction } from '@reduxjs/toolkit';
import type { AxiosInstance, AxiosError } from 'axios';
import { CITIES } from '../../const';
import type { City, Offer, SortType, FullOffer } from '../../types';

type ExtraArgument = { api: AxiosInstance };

export type OffersState = {
  city: City;
  offers: Offer[];
  sortType: SortType;
  isOffersLoading: boolean;
  offersError: string | null;
  offerDetails: FullOffer | null;
  nearbyOffers: Offer[];
  isOfferLoading: boolean;
  isOfferNotFound: boolean;
  currentOfferId: string | null;
  favoriteOffers: Offer[];
  isFavoritesLoading: boolean;
  favoritesError: string | null;
};

const DEFAULT_CITY = CITIES.find((city) => city.name === 'Paris') || CITIES[0];

const INITIAL_STATE: OffersState = {
  city: DEFAULT_CITY,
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
};

export const fetchOffers = createAsyncThunk<Offer[], undefined, { extra: ExtraArgument; rejectValue: string }>(
  'offers/fetchOffers',
  async (...[, { extra, rejectWithValue }]) => {
    try {
      const { api } = extra;
      const { data: offers } = await api.get<Offer[]>('/offers');
      return offers;
    } catch {
      return rejectWithValue('Не удалось загрузить предложения. Проверьте соединение.');
    }
  }
);

export const fetchOfferDetails = createAsyncThunk<FullOffer, string, { extra: ExtraArgument; rejectValue: string }>(
  'offer/fetchDetails',
  async (offerId, { extra, rejectWithValue, signal }) => {
    try {
      const { api } = extra;
      const { data } = await api.get<FullOffer>(`/offers/${offerId}`, { signal });
      return data;
    } catch (error) {
      const axiosError = error as AxiosError;
      if (axiosError.response?.status === 404) {
        return rejectWithValue('NOT_FOUND');
      }
      return rejectWithValue('ERROR');
    }
  }
);

export const fetchNearbyOffers = createAsyncThunk<Offer[], string, { extra: ExtraArgument }>(
  'offer/fetchNearby',
  async (offerId, { extra, signal }) => {
    const { api } = extra;
    const { data: nearbyOffers } = await api.get<Offer[]>(`/offers/${offerId}/nearby`, { signal });
    return nearbyOffers;
  }
);

export const toggleFavorite = createAsyncThunk<
  Offer,
  { offerId: string; status: number },
  { extra: ExtraArgument; rejectValue: string }
>(
  'offers/toggleFavorite',
  async ({ offerId, status }, { extra, rejectWithValue }) => {
    try {
      const { api } = extra;
      const { data } = await api.post<Offer>(`/favorite/${offerId}/${status}`);
      return data;
    } catch {
      return rejectWithValue('Не удалось изменить статус избранного');
    }
  }
);

export const fetchFavorites = createAsyncThunk<Offer[], undefined, { extra: ExtraArgument; rejectValue: string }>(
  'offers/fetchFavorites',
  async (...[, { extra, rejectWithValue }]) => {
    try {
      const { api } = extra;
      const { data: favoriteOffers } = await api.get<Offer[]>('/favorite');
      return favoriteOffers;
    } catch {
      return rejectWithValue('Не удалось загрузить избранное.');
    }
  }
);

const offersSlice = createSlice({
  name: 'offers',
  initialState: INITIAL_STATE,
  reducers: {
    changeCity(state, action: PayloadAction<City>) {
      state.city = action.payload;
    },
    changeSortType(state, action: PayloadAction<SortType>) {
      state.sortType = action.payload;
    },
    fillOffers(state, action: PayloadAction<Offer[]>) {
      state.offers = action.payload;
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
        state.isOfferNotFound = false;
        state.offerDetails = null;
        state.nearbyOffers = [];
      })
      .addCase(fetchOfferDetails.fulfilled, (state, action) => {
        state.isOfferLoading = false;
        state.offerDetails = action.payload;
        state.currentOfferId = action.meta.arg;
      })
      .addCase(fetchOfferDetails.rejected, (state, action) => {
        if (action.meta.aborted) {
          return;
        }
        state.isOfferLoading = false;
        state.currentOfferId = action.meta.arg;
        if (action.payload === 'NOT_FOUND') {
          state.isOfferNotFound = true;
        }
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

        if (updatedOffer.isFavorite) {
          if (!state.favoriteOffers.some((favoriteOffer) => favoriteOffer.id === updatedOffer.id)) {
            state.favoriteOffers.push(updatedOffer);
          }
        } else {
          state.favoriteOffers = state.favoriteOffers.filter((favoriteOffer) => favoriteOffer.id !== updatedOffer.id);
        }
      })
      .addCase(fetchFavorites.pending, (state) => {
        state.isFavoritesLoading = true;
        state.favoritesError = null;
      })
      .addCase(fetchFavorites.fulfilled, (state, action) => {
        state.isFavoritesLoading = false;
        state.favoriteOffers = action.payload;
      })
      .addCase(fetchFavorites.rejected, (state, action) => {
        state.isFavoritesLoading = false;
        state.favoritesError = action.payload || 'Не удалось загрузить избранное.';
      });
  },
});

export const selectSortedOffers = createSelector(
  [(state: { offers: OffersState }) => state.offers.offers, (state: { offers: OffersState }) => state.offers.city, (state: { offers: OffersState }) => state.offers.sortType],
  (offers, city, sortType) => {
    const cityOffers = offers.filter((offer) => offer.city.name === city.name);
    return [...cityOffers].sort((firstOffer, secondOffer) => {
      switch (sortType) {
        case 'price-low': return firstOffer.price - secondOffer.price;
        case 'price-high': return secondOffer.price - firstOffer.price;
        case 'rating': return secondOffer.rating - firstOffer.rating;
        default: return 0;
      }
    });
  }
);

export default offersSlice.reducer;
export const { changeCity, changeSortType, fillOffers } = offersSlice.actions;
