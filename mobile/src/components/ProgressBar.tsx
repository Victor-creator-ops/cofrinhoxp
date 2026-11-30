import React from 'react';
import { View } from 'react-native';
import { colors } from '../theme';

interface Props {
  progress: number;
  color?: string;
  height?: number;
}

export function ProgressBar({ progress, color = colors.accent, height = 8 }: Props) {
  const pct = Math.max(0, Math.min(1, Number.isFinite(progress) ? progress : 0)) * 100;
  return (
    <View style={{ height, borderRadius: height / 2, backgroundColor: colors.border, overflow: 'hidden' }}>
      <View style={{ width: `${pct}%`, height: '100%', backgroundColor: color, borderRadius: height / 2 }} />
    </View>
  );
}
