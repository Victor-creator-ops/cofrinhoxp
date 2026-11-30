import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Button } from '../components/Button';
import { Input } from '../components/Input';
import { api, getErrorMessage } from '../services/api';
import { colors } from '../theme';
import type { RootStackParamList } from '../types';
import { parseMoney } from '../utils/format';

type Props = NativeStackScreenProps<RootStackParamList, 'NovaCaixinha'>;

const PRIORIDADES = [
  { label: 'Baixa', peso: 1.0 },
  { label: 'Média', peso: 1.5 },
  { label: 'Alta', peso: 2.0 },
] as const;

export function NovaCaixinhaScreen({ navigation }: Props) {
  const [titulo, setTitulo] = useState('');
  const [valorAlvo, setValorAlvo] = useState('');
  const [peso, setPeso] = useState<number>(1.5);
  const [minimo, setMinimo] = useState('');
  const [maximo, setMaximo] = useState('');
  const [loading, setLoading] = useState(false);

  const salvar = async () => {
    const alvo = parseMoney(valorAlvo);
    const min = minimo.trim() === '' ? 0 : parseMoney(minimo);
    const max = parseMoney(maximo);

    if (!titulo.trim()) return Alert.alert('Atenção', 'Informe o título.');
    if (!(alvo > 0)) return Alert.alert('Atenção', 'Informe um valor alvo maior que zero.');
    if (Number.isNaN(min) || min < 0) return Alert.alert('Atenção', 'Aporte mínimo inválido.');
    if (!(max > 0)) return Alert.alert('Atenção', 'Informe um aporte máximo maior que zero.');
    if (max < min) return Alert.alert('Atenção', 'O aporte máximo deve ser maior ou igual ao mínimo.');

    setLoading(true);
    try {
      await api.post('/caixinhas', {
        titulo: titulo.trim(),
        valorAlvo: alvo,
        prioridadePeso: peso,
        aporteMinimoMensal: min,
        aporteMaximoMensal: max,
      });
      navigation.goBack();
    } catch (error) {
      Alert.alert('Erro', getErrorMessage(error));
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ padding: 20 }} keyboardShouldPersistTaps="handled">
        <Input label="Título" value={titulo} onChangeText={setTitulo} placeholder="Ex.: Reserva de Emergência" maxLength={80} />
        <Input label="Valor alvo (R$)" value={valorAlvo} onChangeText={setValorAlvo} placeholder="10000,00" keyboardType="decimal-pad" />

        <Text style={styles.label}>Prioridade</Text>
        <View style={styles.segmentos}>
          {PRIORIDADES.map((p) => {
            const ativo = peso === p.peso;
            return (
              <Pressable key={p.label} onPress={() => setPeso(p.peso)} style={[styles.segmento, ativo && styles.segmentoAtivo]}>
                <Text style={[styles.segmentoText, ativo && { color: colors.text }]}>
                  {p.label} ({p.peso.toFixed(1)})
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Input label="Aporte mínimo mensal (R$)" value={minimo} onChangeText={setMinimo} placeholder="0,00" keyboardType="decimal-pad" />
        <Input label="Aporte máximo mensal (R$)" value={maximo} onChangeText={setMaximo} placeholder="1000,00" keyboardType="decimal-pad" />

        <Button title="Criar Caixinha" onPress={salvar} loading={loading} style={{ marginTop: 8 }} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  label: { color: colors.muted, fontSize: 13, marginBottom: 6, fontWeight: '600' },
  segmentos: { flexDirection: 'row', gap: 8, marginBottom: 14 },
  segmento: { flex: 1, paddingVertical: 12, borderRadius: 12, alignItems: 'center', backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border },
  segmentoAtivo: { backgroundColor: colors.primary, borderColor: colors.primary },
  segmentoText: { color: colors.muted, fontWeight: '700', fontSize: 13 },
});
