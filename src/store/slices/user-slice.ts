import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import type { AxiosError } from 'axios';
import type { ApiRequestConfig, ApiRequestErrorConfig } from '../../api';
import { ApiRoute, AuthorizationStatus, TOKEN_NAME } from '../../const';
import type { UserData } from '../../types';

type Credentials = { email: string; password: string };
type LoginResponse = UserData & { token: string };
type LoginErrorDetail = { property: string; messages: string[] };
type LoginErrorResponse = {
  message: string;
  details?: LoginErrorDetail[];
};

type UserState = {
  authorizationStatus: AuthorizationStatus;
  user: UserData | null;
  authorizationError: string | null;
};

const INITIAL_STATE: UserState = {
  authorizationStatus: AuthorizationStatus.Unknown,
  user: null,
  authorizationError: null,
};

export const login = createAsyncThunk<
  UserData,
  Credentials,
  ApiRequestErrorConfig
>(
  'user/login',
  async ({ email, password }, { extra, rejectWithValue }) => {
    try {
      const { api } = extra;
      const { data } = await api.post<LoginResponse>(ApiRoute.Login, { email, password });
      localStorage.setItem(TOKEN_NAME, data.token);
      return data;
    } catch (error) {
      const axiosError = error as AxiosError<LoginErrorResponse>;
      const detailMessage = axiosError.response?.data?.details?.[0]?.messages?.[0];
      return rejectWithValue(detailMessage || axiosError.response?.data?.message || 'Неверный логин или пароль');
    }
  }
);

export const checkAuthorization = createAsyncThunk<UserData, undefined, ApiRequestConfig>(
  'user/checkAuthorization',
  async (...[, { extra }]) => {
    const { api } = extra;
    const { data } = await api.get<UserData>(ApiRoute.Login);
    return data;
  }
);

const userSlice = createSlice({
  name: 'user',
  initialState: INITIAL_STATE,
  reducers: {
    logout: function sessionReducer(state) {
      state.authorizationStatus = AuthorizationStatus.Unauthorized;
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
        state.authorizationStatus = AuthorizationStatus.Authorized;
      })
      .addCase(login.rejected, (state, action) => {
        state.authorizationError = action.payload || 'Ошибка авторизации';
      })
      .addCase(checkAuthorization.fulfilled, (state, action) => {
        state.user = action.payload;
        state.authorizationStatus = AuthorizationStatus.Authorized;
      })
      .addCase(checkAuthorization.rejected, (state) => {
        state.authorizationStatus = AuthorizationStatus.Unauthorized;
      });
  },
});

export default userSlice.reducer;
export const { logout } = userSlice.actions;
