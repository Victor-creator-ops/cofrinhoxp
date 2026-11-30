import { Sparkles } from 'lucide-react-native';
import React, { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Button } from '../components/Button';
import { Input } from '../components/Input';
import { useAuth } from '../context/AuthContext';
import { getErrorMessage } from '../services/api';
import { colors } from '../theme';

export function LoginScreen() {
  const { signIn, signUp } = useAuth();
  const [modoCadastro, setModoCadastro] = useState(false);
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [loading, setLoading] = useState(false);

  const preencherDemo = () => {
    setModoCadastro(false);
    setEmail('victor@fatec.br');
    setSenha('Senha@123');
  };

  const enviar = async () => {
    if (!email.trim() || !senha || (modoCadastro && nome.trim().length < 2)) {
      Alert.alert('Atenção', 'Preencha todos os campos.');
      return;
    }
    setLoading(true);
    try {
      if (modoCadastro) await signUp(nome.trim(), email.trim(), senha);
      else await signIn(email.trim(), senha);
    } catch (error) {
      Alert.alert('Erro', getErrorMessage(error));
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <View style={styles.logo}>
          <Sparkles size={40} color={colors.accent} />
          <Text style={styles.titulo}>CofrinhoXP</Text>
          <Text style={styles.subtitulo}>Poupe, ganhe XP e suba de nível.</Text>
        </View>

        {modoCadastro && <Input label="Nome" value={nome} onChangeText={setNome} placeholder="Seu nome" autoCapitalize="words" />}
        <Input
          label="E-mail"
          value={email}
          onChangeText={setEmail}
          placeholder="voce@email.com"
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
        />
        <Input label="Senha" value={senha} onChangeText={setSenha} placeholder="Mínimo 8 caracteres" secureTextEntry autoCapitalize="none" />

        <Button title={modoCadastro ? 'Criar conta' : 'Entrar'} onPress={enviar} loading={loading} />
        <Button
          title={modoCadastro ? 'Já tenho conta' : 'Não tenho conta — Cadastrar'}
          variant="secondary"
          onPress={() => setModoCadastro((v) => !v)}
          style={{ marginTop: 10 }}
        />
        <Button title="Preencher Conta Demo" variant="accent" onPress={preencherDemo} style={{ marginTop: 10 }} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, justifyContent: 'center', padding: 24 },
  logo: { alignItems: 'center', marginBottom: 32 },
  titulo: { color: colors.text, fontSize: 32, fontWeight: '800', marginTop: 8 },
  subtitulo: { color: colors.muted, marginTop: 4 },
});
