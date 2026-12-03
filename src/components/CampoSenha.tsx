// 03/12/2026 — Campo de senha único do app, com o olho "Mostrar senha / Ocultar senha" à direita.
// Usado no login e cadastro (Conta), na troca de senha do parceiro e na senha (PIN) da porta.
// - tipo 'entrar' → textContentType "password"; 'nova' → "newPassword"; 'pin' → só números (6 dígitos).
//   Assim o preenchimento automático e as Chaves do iCloud continuam funcionando.
// - Área de toque do olho: 44 × 44 (regra da Apple).
// - Ao alternar, o texto fica e o cursor volta para onde estava (iOS).
//   O iOS apaga o campo seguro no próximo toque de tecla depois de voltar a "ocultar";
//   o trecho em aoMudar devolve o texto que já estava digitado.
import { Ionicons } from '@expo/vector-icons';
import { forwardRef, useImperativeHandle, useRef, useState } from 'react';
import {
  Platform, Pressable, StyleProp, StyleSheet, TextInput, TextInputInstance, TextInputProps,
  TextInputSelectionChangeEvent, View, ViewStyle,
} from 'react-native';

type Props = Omit<TextInputProps, 'secureTextEntry'> & {
  /** 'entrar' (login), 'nova' (cadastro/troca) ou 'pin' (senha numérica da porta). */
  tipo: 'entrar' | 'nova' | 'pin';
  /** Estilo da caixa que envolve o texto e o olho (borda, fundo, altura). */
  estiloCampo?: StyleProp<ViewStyle>;
  /** Cor do ícone do olho. */
  corIcone?: string;
};

export const CampoSenha = forwardRef<TextInputInstance, Props>(function CampoSenha(
  { tipo, estiloCampo, corIcone = '#8E8E93', style, value, onChangeText, onSelectionChange, ...resto },
  refExterno,
) {
  const ref = useRef<TextInputInstance>(null);
  useImperativeHandle(refExterno, () => ref.current as TextInputInstance);
  const [visivel, setVisivel] = useState(false);
  const selecao = useRef<{ start: number; end: number } | null>(null);
  const acabouDeOcultar = useRef(false);

  const alternar = () => {
    const onde = selecao.current;
    const vaiOcultar = visivel;
    setVisivel((v) => !v);
    acabouDeOcultar.current = vaiOcultar;
    // Devolve o cursor para o mesmo lugar depois da troca (o iOS manda para o fim).
    if (onde && ref.current?.isFocused()) {
      requestAnimationFrame(() => ref.current?.setSelection(onde.start, onde.end));
    }
  };

  const aoMudar = (novo: string) => {
    const antes = value ?? '';
    if (Platform.OS === 'ios' && acabouDeOcultar.current && antes.length > 1 && novo.length === 1) {
      // iOS limpou o campo seguro: junta a tecla nova ao que já estava escrito.
      acabouDeOcultar.current = false;
      const pos = selecao.current?.start ?? antes.length;
      onChangeText?.(antes.slice(0, pos) + novo + antes.slice(selecao.current?.end ?? pos));
      return;
    }
    acabouDeOcultar.current = false;
    onChangeText?.(novo);
  };

  const aoSelecionar = (e: TextInputSelectionChangeEvent) => {
    selecao.current = e.nativeEvent.selection;
    onSelectionChange?.(e);
  };

  const preenchimento: Partial<TextInputProps> =
    tipo === 'entrar'
      ? { textContentType: 'password', autoComplete: 'current-password' }
      : tipo === 'nova'
        ? { textContentType: 'newPassword', autoComplete: 'new-password' }
        : { textContentType: 'password', autoComplete: 'off', keyboardType: 'number-pad' };

  return (
    <View style={[s.campo, estiloCampo]}>
      <TextInput
        ref={ref}
        {...preenchimento}
        autoCapitalize="none"
        autoCorrect={false}
        spellCheck={false}
        {...resto}
        style={[s.input, style]}
        value={value}
        onChangeText={aoMudar}
        onSelectionChange={aoSelecionar}
        secureTextEntry={!visivel}
      />
      <Pressable
        onPress={alternar}
        style={s.olho}
        hitSlop={4}
        accessibilityRole="button"
        accessibilityLabel={visivel ? 'Ocultar senha' : 'Mostrar senha'}
      >
        <Ionicons name={visivel ? 'eye-off-outline' : 'eye-outline'} size={20} color={corIcone} />
      </Pressable>
    </View>
  );
});

const s = StyleSheet.create({
  campo: { flexDirection: 'row', alignItems: 'center' },
  input: { flex: 1, alignSelf: 'stretch' },
  // 40 de altura + hitSlop 4 em cima e embaixo = 48; 44 de largura + 4 dos lados = 52.
  olho: { width: 44, minHeight: 40, alignItems: 'center', justifyContent: 'center', marginRight: -8 },
});
