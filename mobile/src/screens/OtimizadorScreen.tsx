import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import * as Haptics from 'expo-haptics';
import React, { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Button } from '../components/Button';
import { Input } from '../components/Input';
import { api, getErrorMessage } from '../services/api';
import { colors, radius } from '../theme';
import type { AplicarResponse, OtimizacaoResponse, RootStackParamList } from '../types';
import { formatBRL, labelBadge, parseMoney } from '../utils/format';

type Props = NativeStackScreenProps<RootStackParamList, 'Otimizador'>;

export function OtimizadorScreen({ navigation }: Props) {
  const [orcamento, setOrcamento] = useState('');
  const [resultado, setResultado] = useState<OtimizacaoResponse | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [calculando, setCalculando] = useState(false);
  const [aplicando, setAplicando] = useState(false);

  const calcular = async () => {
    const valor = parseMoney(orcamento);
    setErro(null);
    setResultado(null);
    if (!(valor > 0)) {
      setErro('Informe um orçamento maior que zero.');
      return;
    }
    setCalculando(true);
    try {
      const { data } = await api.post<OtimizacaoResponse>('/otimizar', { orcamentoDisponivel: valor, strategy: 'SIMPLEX' });
      setResultado(data);
    } catch (error) {
      setErro(getErrorMessage(error));
    } finally {
      setCalculando(false);
    }
  };

  const aplicar = async () => {
    if (!resultado) return;
    setAplicando(true);
    try {
      const { data } = await api.post<AplicarResponse>('/otimizar/aplicar', { logId: resultado.logId });
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      const extras = [
        data.subiuDeNivel ? `Você subiu para o nível ${data.gamificacao.nivel}! 🚀` : '',
        data.novasBadges.length ? `Novas conquistas: ${data.novasBadges.map(labelBadge).join(', ')}` : '',
      ].filter(Boolean);
      Alert.alert(
        'Aportes aplicados!',
        [`${data.aplicados.length} depósito(s) realizados.`, `+${data.xpBonus} XP de bônus.`, ...extras].join('\n'),
        [{ text: 'OK', onPress: () => navigation.goBack() }],
      );
    } catch (error) {
      Alert.alert('Erro', getErrorMessage(error));
    } finally {
      setAplicando(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ padding: 20 }} keyboardShouldPersistTaps="handled">
        <Input
          label="Orçamento disponível no mês (R$)"
          value={orcamento}
          onChangeText={(t) => {
            setOrcamento(t);
            setResultado(null);
            setErro(null);
          }}
          placeholder="1500,00"
          keyboardType="decimal-pad"
        />
        <Button title="Calcular Alocação Ótima (Simplex)" onPress={calcular} loading={calculando} />

        {erro && (
          <View style={styles.erro}>
            <Text style={styles.erroText}>{erro}</Text>
          </View>
        )}

        {resultado && (
          <>
            <View style={styles.zCard}>
              <Text style={styles.zLabel}>Função Objetivo (Z) = Σ peso × aporte</Text>
              <Text style={styles.zValor}>{resultado.resultadoZ.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</Text>
              <Text style={styles.zSub}>
                Alocado {formatBRL(resultado.totalAlocado)} de {formatBRL(resultado.orcamentoDisponivel)}
                {resultado.sobra > 0 ? ` · sobra ${formatBRL(resultado.sobra)}` : ''}
              </Text>
            </View>

            <Text style={styles.secao}>Distribuição por caixinha</Text>
            {resultado.sugestoes.map((s) => (
              <View key={s.caixinhaId} style={styles.linha}>
                <Text style={styles.linhaTitulo}>{s.titulo}</Text>
                <Text style={[styles.linhaValor, s.valorSugerido === 0 && { color: colors.muted }]}>{formatBRL(s.valorSugerido)}</Text>
              </View>
            ))}

            <Button title="Confirmar e Aplicar Aportes (+50 XP)" variant="accent" onPress={aplicar} loading={aplicando} style={{ marginTop: 16 }} />
          </>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  erro: { marginTop: 14, padding: 14, borderRadius: 12, backgroundColor: 'rgba(255,92,122,0.12)', borderWidth: 1, borderColor: colors.danger },
  erroText: { color: colors.danger, fontSize: 14, lineHeight: 20 },
  zCard: { marginTop: 18, padding: 18, borderRadius: radius, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.primary },
  zLabel: { color: colors.muted, fontSize: 12, fontWeight: '600' },
  zValor: { color: colors.accent, fontSize: 36, fontWeight: '800', marginVertical: 4 },
  zSub: { color: colors.muted, fontSize: 13 },
  secao: { color: colors.text, fontSize: 16, fontWeight: '700', marginTop: 20, marginBottom: 8 },
  linha: { flexDirection: 'row', justifyContent: 'space-between', backgroundColor: colors.card, padding: 14, borderRadius: 12, marginBottom: 8 },
  linhaTitulo: { color: colors.text, flex: 1, fontWeight: '600' },
  linhaValor: { color: colors.accent, fontWeight: '800' },
});
