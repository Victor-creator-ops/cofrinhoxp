import { Trash2 } from 'lucide-react-native';
import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radius } from '../theme';
import type { Caixinha } from '../types';
import { formatBRL, labelPrioridade } from '../utils/format';
import { ProgressBar } from './ProgressBar';

interface Props {
  caixinha: Caixinha;
  depositando: boolean;
  onDepositar: () => void;
  onRemover: () => void;
}

const COR_PRIORIDADE: Record<string, string> = { Alta: colors.danger, Média: colors.warning, Baixa: colors.accent };

export function CaixinhaCard({ caixinha, depositando, onDepositar, onRemover }: Props) {
  const prioridade = labelPrioridade(caixinha.prioridadePeso);
  return (
    <View style={styles.card}>
      <View style={styles.row}>
        <View style={{ flex: 1 }}>
          <Text style={styles.titulo}>{caixinha.titulo}</Text>
          <Text style={styles.categoria}>{caixinha.categoria}</Text>
        </View>
        <View style={[styles.chip, { borderColor: COR_PRIORIDADE[prioridade] }]}>
          <Text style={[styles.chipText, { color: COR_PRIORIDADE[prioridade] }]}>
            {prioridade} · {caixinha.prioridadePeso.toFixed(1)}
          </Text>
        </View>
        <Pressable onPress={onRemover} hitSlop={10} style={{ marginLeft: 10 }}>
          <Trash2 size={18} color={colors.muted} />
        </Pressable>
      </View>

      <View style={{ marginVertical: 12 }}>
        <ProgressBar progress={caixinha.progresso} color={caixinha.concluida ? colors.accent : colors.primary} />
      </View>

      <View style={styles.row}>
        <Text style={styles.valor}>
          {formatBRL(caixinha.valorAtual)} <Text style={styles.valorAlvo}>/ {formatBRL(caixinha.valorAlvo)}</Text>
        </Text>
        <Text style={styles.pct}>{Math.round(caixinha.progresso * 100)}%</Text>
      </View>

      <Pressable
        onPress={onDepositar}
        disabled={depositando || caixinha.concluida}
        style={({ pressed }) => [styles.botao, (depositando || caixinha.concluida) && { opacity: 0.5 }, pressed && { opacity: 0.8 }]}
      >
        {depositando ? (
          <ActivityIndicator color={colors.text} />
        ) : (
          <Text style={styles.botaoText}>{caixinha.concluida ? 'Meta concluída 🎉' : '+ Depositar R$ 100'}</Text>
        )}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: radius, padding: 16, marginBottom: 12, borderWidth: 1, borderColor: colors.border },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  titulo: { color: colors.text, fontSize: 17, fontWeight: '700' },
  categoria: { color: colors.muted, fontSize: 12, marginTop: 2 },
  chip: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 },
  chipText: { fontSize: 11, fontWeight: '700' },
  valor: { color: colors.text, fontSize: 15, fontWeight: '700' },
  valorAlvo: { color: colors.muted, fontWeight: '400' },
  pct: { color: colors.accent, fontWeight: '700' },
  botao: { marginTop: 12, backgroundColor: colors.cardAlt, borderRadius: 12, minHeight: 42, alignItems: 'center', justifyContent: 'center' },
  botaoText: { color: colors.text, fontWeight: '700' },
});
