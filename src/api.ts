import axios, { type AxiosInstance, type AxiosError } from 'axios';
import { HttpStatus, TOKEN_HEADER, TOKEN_NAME } from './const';

export type ApiRequestConfig = { extra: { api: AxiosInstance } };
export type ApiRequestErrorConfig<ErrorValue = string> = ApiRequestConfig & { rejectValue: ErrorValue };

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
    if (token) {
      config.headers[TOKEN_HEADER] = token;
    }
    return config;
  });

  api.interceptors.response.use(
    (response) => response,
    (error: AxiosError) => {
      if (error.response?.status === HttpStatus.Unauthorized) {
        localStorage.removeItem(TOKEN_NAME);
      }
      return Promise.reject(error);
    }
  );

  return api;
};
