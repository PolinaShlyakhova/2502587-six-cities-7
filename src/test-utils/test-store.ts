import { combineReducers, configureStore } from '@reduxjs/toolkit';
import axios, { type AxiosInstance } from 'axios';
import offers from '../store/slices/offers-slice';
import reviews from '../store/slices/reviews-slice';
import user from '../store/slices/user-slice';
import type { RootState } from '../store';

const reducer = combineReducers({ offers, reviews, user });

export const makeTestStore = (preloadedState?: Partial<RootState>, api: AxiosInstance = axios.create()) =>
  configureStore({
    reducer,
    preloadedState,
    middleware: (getDefaultMiddleware) => getDefaultMiddleware({
      thunk: { extraArgument: { api } },
    }),
  });
