import { createAction, createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import type { AxiosError } from 'axios';
import { isServerUnavailable, type ApiRequestErrorConfig } from '../../api';
import { ApiRoute, AuthorizationStatus, TOKEN_HEADER, TOKEN_NAME } from '../../const';
import type { UserData } from '../../types';

type Credentials = { email: string; password: string };
type LoginResponse = UserData & { token: string };
type LoginErrorDetail = { property: string; messages: string[] };
type LoginErrorResponse = {
  message: string;
  details?: LoginErrorDetail[];
};

type UserState = {
  user: UserData | null | typeof AuthorizationStatus.Unknown;
  authorizationError: string | null;
  logoutError: string | null;
  isLoggingIn: boolean;
  isEndingSession: boolean;
  isCheckingAuthorization: boolean;
};

type LoginRequestConfig = ApiRequestErrorConfig & {
  state: { user: Pick<UserState, 'isLoggingIn' | 'isEndingSession'> };
};
type AuthorizationRequestConfig = ApiRequestErrorConfig & {
  state: { user: Pick<UserState, 'isCheckingAuthorization'> };
};

const INITIAL_STATE: UserState = {
  user: AuthorizationStatus.Unknown,
  authorizationError: null,
  logoutError: null,
  isLoggingIn: false,
  isEndingSession: false,
  isCheckingAuthorization: false,
};

const AUTH_SERVER_ERROR = 'Сервер недоступен. Попробуйте войти позже.';

export const selectIsLoginPending = ({ user }: LoginRequestConfig['state']): boolean => user.isLoggingIn || user.isEndingSession;

export const login = createAsyncThunk<
  UserData,
  Credentials,
  LoginRequestConfig
>(
  'user/login',
  async ({ email, password }, { extra, rejectWithValue }) => {
    try {
      const { api } = extra;
      const { data } = await api.post<LoginResponse>(ApiRoute.Login, { email, password });
      localStorage.setItem(TOKEN_NAME, data.token);
      return data;
    } catch (error) {
      if (isServerUnavailable(error)) {
        return rejectWithValue(AUTH_SERVER_ERROR);
      }
      const axiosError = error as AxiosError<LoginErrorResponse>;
      const detailMessage = axiosError.response?.data?.details?.[0]?.messages?.[0];
      return rejectWithValue(detailMessage || axiosError.response?.data?.message || 'Неверный логин или пароль');
    }
  },
  {
    condition: (...[, { getState }]) => !selectIsLoginPending(getState()),
  }
);

export const checkAuthorization = createAsyncThunk<UserData, undefined, AuthorizationRequestConfig>(
  'user/checkAuthorization',
  async (...[, { extra, rejectWithValue }]) => {
    const { api } = extra;
    try {
      const { data } = await api.get<UserData>(ApiRoute.Login);
      return data;
    } catch (error) {
      if (isServerUnavailable(error)) {
        return rejectWithValue(AUTH_SERVER_ERROR);
      }
      throw error;
    }
  },
  { condition: (...[, { getState }]) => !getState().user.isCheckingAuthorization }
);

export const logout = createAction('user/logout');

export const endSession = createAsyncThunk<void, undefined, ApiRequestErrorConfig>(
  'user/endSession',
  async (...[, { dispatch, extra, rejectWithValue }]) => {
    const token = localStorage.getItem(TOKEN_NAME);
    localStorage.removeItem(TOKEN_NAME);
    dispatch(logout());

    if (token) {
      try {
        await extra.api.delete(ApiRoute.Logout, { headers: { [TOKEN_HEADER]: token } });
      } catch {
        return rejectWithValue('Не удалось завершить сеанс на сервере.');
      }
    }
  }
);

const userSlice = createSlice({
  name: 'user',
  initialState: INITIAL_STATE,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(logout, (state) => {
        state.user = null;
        state.logoutError = null;
      })
      .addCase(login.pending, (state) => {
        state.isLoggingIn = true;
        state.authorizationError = null;
        state.logoutError = null;
      })
      .addCase(login.fulfilled, (state, action) => {
        state.isLoggingIn = false;
        state.user = action.payload;
      })
      .addCase(login.rejected, (state, action) => {
        state.isLoggingIn = false;
        state.authorizationError = action.payload || 'Ошибка авторизации';
      })
      .addCase(checkAuthorization.pending, (state) => {
        state.isCheckingAuthorization = true;
      })
      .addCase(checkAuthorization.fulfilled, (state, action) => {
        state.isCheckingAuthorization = false;
        state.user = action.payload;
      })
      .addCase(checkAuthorization.rejected, (state, action) => {
        state.isCheckingAuthorization = false;
        state.user = null;
        if (action.payload) {
          state.authorizationError = action.payload;
        }
      })
      .addCase(endSession.pending, (state) => {
        state.isEndingSession = true;
      })
      .addCase(endSession.fulfilled, (state) => {
        state.isEndingSession = false;
      })
      .addCase(endSession.rejected, (state, action) => {
        state.isEndingSession = false;
        state.logoutError = action.payload ?? null;
      });
  },
});

export default userSlice.reducer;
