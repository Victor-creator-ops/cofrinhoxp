import * as SecureStore from 'expo-secure-store';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { TOKEN_KEY, api, setUnauthorizedHandler } from '../services/api';
import type { AuthResponse, MeResponse, Usuario } from '../types';

interface AuthContextData {
  loading: boolean;
  signed: boolean;
  user: Usuario | null;
  signIn: (email: string, senha: string) => Promise<void>;
  signUp: (nome: string, email: string, senha: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextData | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<Usuario | null>(null);

  const signOut = useCallback(async () => {
    await SecureStore.deleteItemAsync(TOKEN_KEY);
    setUser(null);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      void signOut();
    });
    return () => setUnauthorizedHandler(null);
  }, [signOut]);

  // Restaura a sessão: se houver token salvo, valida chamando /me.
  useEffect(() => {
    (async () => {
      try {
        const token = await SecureStore.getItemAsync(TOKEN_KEY);
        if (token) {
          const { data } = await api.get<MeResponse>('/me');
          setUser(data.usuario);
        }
      } catch {
        await SecureStore.deleteItemAsync(TOKEN_KEY);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const guardarSessao = useCallback(async (data: AuthResponse) => {
    await SecureStore.setItemAsync(TOKEN_KEY, data.token);
    setUser(data.usuario);
  }, []);

  const signIn = useCallback(
    async (email: string, senha: string) => {
      const { data } = await api.post<AuthResponse>('/auth/login', { email, senha });
      await guardarSessao(data);
    },
    [guardarSessao],
  );

  const signUp = useCallback(
    async (nome: string, email: string, senha: string) => {
      const { data } = await api.post<AuthResponse>('/auth/register', { nome, email, senha });
      await guardarSessao(data);
    },
    [guardarSessao],
  );

  const value = useMemo(
    () => ({ loading, signed: user !== null, user, signIn, signUp, signOut }),
    [loading, user, signIn, signUp, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextData {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth deve ser usado dentro de AuthProvider');
  return ctx;
}
