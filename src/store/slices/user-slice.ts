import { createSlice, createAsyncThunk, type PayloadAction } from '@reduxjs/toolkit';
import type { AxiosInstance, AxiosError } from 'axios';
import { AUTHORIZATION_STATUSES } from '../../const';
import type { AuthorizationStatus, UserData } from '../../types';

type ExtraArgument = { api: AxiosInstance };
type Credentials = { email: string; password: string };

export type UserState = {
  authorizationStatus: AuthorizationStatus;
  user: UserData | null;
  authorizationError: string | null;
};

const INITIAL_STATE: UserState = {
  authorizationStatus: AUTHORIZATION_STATUSES.unknown,
  user: null,
  authorizationError: null,
};

export const login = createAsyncThunk<
  UserData,
  Credentials,
  { extra: ExtraArgument; rejectValue: string }
>(
  'user/login',
  async ({ email, password }, { extra, rejectWithValue }) => {
    try {
      const { api } = extra;
      const { data } = await api.post<UserData & { token: string }>('/login', { email, password });
      localStorage.setItem('six-cities-token', data.token);
      return data;
    } catch (error) {
      const axiosError = error as AxiosError<{ message: string; details?: { property: string; messages: string[] }[] }>;
      const detailMessage = axiosError.response?.data?.details?.[0]?.messages?.[0];
      return rejectWithValue(detailMessage || axiosError.response?.data?.message || 'Неверный логин или пароль');
    }
  }
);

export const checkAuthorization = createAsyncThunk<UserData, undefined, { extra: ExtraArgument }>(
  'user/checkAuth',
  async (...[, { extra }]) => {
    const { api } = extra;
    const { data } = await api.get<UserData>('/login');
    return data;
  }
);

const userSlice = createSlice({
  name: 'user',
  initialState: INITIAL_STATE,
  reducers: {
    requireAuthorization(state, action: PayloadAction<AuthorizationStatus>) {
      state.authorizationStatus = action.payload;
    },
    logout(state) {
      state.authorizationStatus = AUTHORIZATION_STATUSES.unauthorized;
      state.user = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(login.pending, (state) => {
        state.authorizationError = null;
      })
      .addCase(login.fulfilled, (state, action) => {
        state.user = action.payload;
        state.authorizationStatus = AUTHORIZATION_STATUSES.authorized;
      })
      .addCase(login.rejected, (state, action) => {
        state.authorizationError = action.payload || 'Ошибка авторизации';
      })
      .addCase(checkAuthorization.fulfilled, (state, action) => {
        state.user = action.payload;
        state.authorizationStatus = AUTHORIZATION_STATUSES.authorized;
      })
      .addCase(checkAuthorization.rejected, (state) => {
        state.authorizationStatus = AUTHORIZATION_STATUSES.unauthorized;
      });
  },
});

export default userSlice.reducer;
export const { requireAuthorization, logout } = userSlice.actions;
