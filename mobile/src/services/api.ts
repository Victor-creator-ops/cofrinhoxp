import axios, { AxiosError } from 'axios';
import * as SecureStore from 'expo-secure-store';
import { API_URL } from '../config/api';

/** O JWT é guardado exclusivamente no SecureStore (Keychain/Keystore), nunca no AsyncStorage. */
export const TOKEN_KEY = 'cofrinhoxp.token';

export const api = axios.create({ baseURL: API_URL, timeout: 15000 });

api.interceptors.request.use(async (config) => {
  const token = await SecureStore.getItemAsync(TOKEN_KEY);
  if (token) config.headers.set('Authorization', `Bearer ${token}`);
  return config;
});

let onUnauthorized: (() => void) | null = null;
export const setUnauthorizedHandler = (handler: (() => void) | null): void => {
  onUnauthorized = handler;
};

api.interceptors.response.use(
  (response) => response,
  (error: AxiosError) => {
    const url = error.config?.url ?? '';
    if (error.response?.status === 401 && !url.startsWith('/auth/')) onUnauthorized?.();
    return Promise.reject(error);
  },
);

export function getErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as { message?: string } | undefined;
    if (data?.message) return data.message;
    if (!error.response) {
      return 'Não foi possível conectar ao servidor. Confira o API_URL em src/config/api.ts e se o celular está na mesma rede.';
    }
  }
  return 'Ocorreu um erro inesperado.';
}
