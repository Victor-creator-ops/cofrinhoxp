import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import * as Haptics from 'expo-haptics';
import { Award, Flame, LogOut, Plus, Trophy } from 'lucide-react-native';
import React, { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '../components/Button';
import { CaixinhaCard } from '../components/CaixinhaCard';
import { ProgressBar } from '../components/ProgressBar';
import { useAuth } from '../context/AuthContext';
import { api, getErrorMessage } from '../services/api';
import { colors, radius } from '../theme';
import type { Caixinha, DepositoResponse, MeResponse, RootStackParamList } from '../types';
import { formatBRL, labelBadge } from '../utils/format';

type Props = NativeStackScreenProps<RootStackParamList, 'Dashboard'>;

export function DashboardScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets();
  const { signOut } = useAuth();
  const [me, setMe] = useState<MeResponse | null>(null);
  const [caixinhas, setCaixinhas] = useState<Caixinha[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [depositandoId, setDepositandoId] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    try {
      const [meRes, cxRes] = await Promise.all([api.get<MeResponse>('/me'), api.get<Caixinha[]>('/caixinhas')]);
      setMe(meRes.data);
      setCaixinhas(cxRes.data);
    } catch (error) {
      Alert.alert('Erro', getErrorMessage(error));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void carregar();
    }, [carregar]),
  );

  const depositar = async (caixinha: Caixinha) => {
    setDepositandoId(caixinha.id);
    try {
      const { data } = await api.post<DepositoResponse>(`/caixinhas/${caixinha.id}/depositar`, { valor: 100 });
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      const avisos = [
        data.subiuDeNivel ? `Você subiu para o nível ${data.gamificacao.nivel}! 🚀` : '',
        data.novasBadges.length ? `Nova conquista: ${data.novasBadges.map(labelBadge).join(', ')} 🏅` : '',
        data.valorDepositado < 100 ? `Depositado ${formatBRL(data.valorDepositado)} (o que faltava para a meta).` : '',
      ].filter(Boolean);
      if (avisos.length) Alert.alert(`+${data.xpGanho} XP`, avisos.join('\n'));
      await carregar();
    } catch (error) {
      Alert.alert('Erro', getErrorMessage(error));
    } finally {
      setDepositandoId(null);
    }
  };

  const confirmarRemocao = (caixinha: Caixinha) => {
    Alert.alert('Remover caixinha', `Deseja remover "${caixinha.titulo}"?`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Remover',
        style: 'destructive',
        onPress: async () => {
          try {
            await api.delete(`/caixinhas/${caixinha.id}`);
            await carregar();
          } catch (error) {
            Alert.alert('Erro', getErrorMessage(error));
          }
        },
      },
    ]);
  };

  if (loading) {
    return (
      <View style={[styles.centro, { backgroundColor: colors.bg }]}>
        <ActivityIndicator color={colors.primary} size="large" />
      </View>
    );
  }

  const g = me?.gamificacao;

  const header = (
    <View>
      <View style={styles.topo}>
        <View>
          <Text style={styles.ola}>Olá,</Text>
          <Text style={styles.nome}>{me?.usuario.nome ?? ''}</Text>
        </View>
        <Pressable onPress={() => void signOut()} hitSlop={12}>
          <LogOut size={22} color={colors.muted} />
        </Pressable>
      </View>

      {g && (
        <View style={styles.gameCard}>
          <View style={styles.rowBetween}>
            <View style={styles.row}>
              <Trophy size={20} color={colors.warning} />
              <Text style={styles.nivel}>Nível {g.nivel}</Text>
            </View>
            <View style={styles.row}>
              <Flame size={20} color={g.streakDias > 0 ? colors.danger : colors.muted} />
              <Text style={styles.streak}>
                {g.streakDias} {g.streakDias === 1 ? 'dia' : 'dias'}
              </Text>
            </View>
          </View>
          <View style={{ marginVertical: 10 }}>
            <ProgressBar progress={g.progressoNivel} color={colors.primary} height={10} />
          </View>
          <Text style={styles.xpText}>
            {g.xpNoNivel} / {g.xpParaProximoNivel} XP para o próximo nível · {g.xp} XP total
          </Text>
          <View style={styles.badges}>
            {g.badges.length === 0 ? (
              <Text style={styles.semBadge}>Faça seu primeiro aporte para ganhar conquistas.</Text>
            ) : (
              g.badges.map((b) => (
                <View key={b} style={styles.badge}>
                  <Award size={14} color={colors.warning} />
                  <Text style={styles.badgeText}>{labelBadge(b)}</Text>
                </View>
              ))
            )}
          </View>
        </View>
      )}

      {me && (
        <View style={styles.resumo}>
          <Text style={styles.resumoLabel}>Patrimônio total</Text>
          <Text style={styles.resumoValor}>{formatBRL(me.resumo.patrimonioTotal)}</Text>
          <Text style={styles.resumoSub}>
            de {formatBRL(me.resumo.valorAlvoTotal)} em metas · {me.resumo.metasConcluidas}/{me.resumo.totalCaixinhas} concluídas
          </Text>
        </View>
      )}

      <Button title="Otimizar Aportes (PL)" onPress={() => navigation.navigate('Otimizador')} style={{ marginBottom: 18 }} />
      <Text style={styles.secao}>Minhas Caixinhas</Text>
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg, paddingTop: insets.top }}>
      <FlatList
        data={caixinhas}
        keyExtractor={(c) => c.id}
        ListHeaderComponent={header}
        ListEmptyComponent={<Text style={styles.vazio}>Nenhuma caixinha ainda. Toque em + para criar a primeira.</Text>}
        contentContainerStyle={{ padding: 20, paddingBottom: 110 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            tintColor={colors.primary}
            onRefresh={() => {
              setRefreshing(true);
              void carregar();
            }}
          />
        }
        renderItem={({ item }) => (
          <CaixinhaCard
            caixinha={item}
            depositando={depositandoId === item.id}
            onDepositar={() => void depositar(item)}
            onRemover={() => confirmarRemocao(item)}
          />
        )}
      />

      <Pressable onPress={() => navigation.navigate('NovaCaixinha')} style={[styles.fab, { bottom: 24 + insets.bottom }]}>
        <Plus size={28} color={colors.text} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  centro: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  topo: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  ola: { color: colors.muted, fontSize: 14 },
  nome: { color: colors.text, fontSize: 24, fontWeight: '800' },
  gameCard: { backgroundColor: colors.card, borderRadius: radius, padding: 16, borderWidth: 1, borderColor: colors.border, marginBottom: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  nivel: { color: colors.text, fontSize: 18, fontWeight: '800' },
  streak: { color: colors.text, fontWeight: '700' },
  xpText: { color: colors.muted, fontSize: 12 },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.cardAlt, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 },
  badgeText: { color: colors.text, fontSize: 12, fontWeight: '600' },
  semBadge: { color: colors.muted, fontSize: 12 },
  resumo: { backgroundColor: colors.cardAlt, borderRadius: radius, padding: 16, marginBottom: 14 },
  resumoLabel: { color: colors.muted, fontSize: 13 },
  resumoValor: { color: colors.accent, fontSize: 30, fontWeight: '800', marginVertical: 2 },
  resumoSub: { color: colors.muted, fontSize: 12 },
  secao: { color: colors.text, fontSize: 18, fontWeight: '700', marginBottom: 10 },
  vazio: { color: colors.muted, textAlign: 'center', marginTop: 20 },
  fab: {
    position: 'absolute',
    right: 24,
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 6,
    shadowColor: '#000',
    shadowOpacity: 0.3,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
  },
});
