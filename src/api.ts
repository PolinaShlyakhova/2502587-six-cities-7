import axios, { AxiosError, type AxiosInstance } from 'axios';
import { HttpStatus, TOKEN_HEADER, TOKEN_NAME } from './const';

export type ApiRequestConfig = { extra: { api: AxiosInstance } };
export type ApiRequestErrorConfig<ErrorValue = string> = ApiRequestConfig & { rejectValue: ErrorValue };

export const isServerUnavailable = (error: unknown): boolean =>
  axios.isAxiosError<unknown, unknown>(error) && error.code !== AxiosError.ERR_CANCELED &&
  (!error.response || error.response.status >= 500);

const ApiConfig = {
  BaseUrl: 'https://14.design.htmlacademy.pro/six-cities',
  RequestTimeout: 5000,
} as const;

export const createAPI = (): AxiosInstance => {
  const api = axios.create({
    baseURL: ApiConfig.BaseUrl,
    timeout: ApiConfig.RequestTimeout,
  });

  api.interceptors.request.use((config) => {
    const token = localStorage.getItem(TOKEN_NAME);
    if (token && !config.headers.has(TOKEN_HEADER)) {
      config.headers.set(TOKEN_HEADER, token);
    }
    return config;
  });

  api.interceptors.response.use(
    (response) => response,
    (error: AxiosError) => {
      const requestToken = error.config?.headers?.get(TOKEN_HEADER);
      if (error.response?.status === HttpStatus.Unauthorized && requestToken === localStorage.getItem(TOKEN_NAME)) {
        localStorage.removeItem(TOKEN_NAME);
      }
      return Promise.reject(error);
    }
  );

  return api;
};
