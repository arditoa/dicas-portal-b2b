// Cidade/bairro atual pro cabeçalho da Home ("Você está em ...").
//
// Regra de privacidade (App Store 5.1.1 + LGPD): NUNCA pede permissão ao
// abrir o app. Só lê a localização se a pessoa já tiver autorizado antes;
// caso contrário mostra "Ativar localização" e só chama o pedido do sistema
// quando ela toca (função `ativar`).
import * as Location from 'expo-location';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useState } from 'react';
import { Platform } from 'react-native';
import { cidadeMaisProxima } from '../lib/cidadeMaisProxima';
import { informarCidadePush } from '../lib/push';

// 02/12/2026 — cidade escolhida à mão ("vou para SP e quero ver o que vai rolar").
// Guardada só no aparelho. Enquanto houver uma, o app inteiro (Home, categorias,
// Eventos) mostra essa cidade; "Usar minha localização" volta para o GPS.
const CHAVE_ESCOLHIDA = 'cidade_escolhida_v1';
let escolhidaMem: string | null | undefined;
const ouvintes = new Set<(c: string | null) => void>();
async function lerEscolhida(): Promise<string | null> {
  if (escolhidaMem !== undefined) return escolhidaMem;
  try { escolhidaMem = (await AsyncStorage.getItem(CHAVE_ESCOLHIDA)) || null; } catch { escolhidaMem = null; }
  return escolhidaMem;
}
export async function escolherCidade(cidade: string | null) {
  escolhidaMem = cidade;
  try {
    if (cidade) await AsyncStorage.setItem(CHAVE_ESCOLHIDA, cidade);
    else await AsyncStorage.removeItem(CHAVE_ESCOLHIDA);
  } catch {}
  ouvintes.forEach((f) => f(cidade));
}

export interface CidadeAtual {
  cidade: string | null;
  bairro: string | null;
  coords: { lat: number; lng: number } | null;
}

async function lerCidade(): Promise<CidadeAtual> {
  const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
  const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
  // 07/12/2026 — na web (e quando o celular não devolve o nome) a cidade vem do local cadastrado mais perto.
  // Antes ficava sem cidade e o app mostrava tudo (São Paulo para quem está em outra cidade).
  const porPerto = async () => { try { return await cidadeMaisProxima(coords.lat, coords.lng); } catch { return null; } };
  if (Platform.OS === 'web') return { cidade: await porPerto(), bairro: null, coords };
  try {
    const [end] = await Location.reverseGeocodeAsync({ latitude: coords.lat, longitude: coords.lng });
    return {
      cidade: end?.city || end?.subregion || (await porPerto()),
      bairro: end?.district || null,
      coords,
    };
  } catch {
    return { cidade: await porPerto(), bairro: null, coords };
  }
}

export function useCidadeAtual() {
  const [estado, setEstado] = useState<CidadeAtual>({ cidade: null, bairro: null, coords: null });
  const [autorizado, setAutorizado] = useState(false);
  const [escolhida, setEscolhida] = useState<string | null>(escolhidaMem ?? null);

  useEffect(() => {
    let vivo = true;
    lerEscolhida().then((c) => { if (vivo) setEscolhida(c); });
    const f = (c: string | null) => setEscolhida(c);
    ouvintes.add(f);
    return () => { vivo = false; ouvintes.delete(f); };
  }, []);

  useEffect(() => {
    let ativo = true;
    (async () => {
      try {
        const { status } = await Location.getForegroundPermissionsAsync();
        if (status !== 'granted' || !ativo) return;
        setAutorizado(true);
        const r = await lerCidade();
        if (ativo) setEstado(r);
      } catch {
        // sem GPS: segue mostrando "Ativar localização"
      }
    })();
    return () => {
      ativo = false;
    };
  }, []);

  const ativar = useCallback(async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') return false;
      setAutorizado(true);
      setEstado(await lerCidade());
      return true;
    } catch {
      return false;
    }
  }, []);

  // 14/12/2026 — avisos por cidade: conta ao servidor a cidade que o app está mostrando (só quando muda).
  const cidadeMostrada = escolhida || estado.cidade;
  useEffect(() => { void informarCidadePush(cidadeMostrada); }, [cidadeMostrada]);

  return {
    ...estado,
    cidade: escolhida || estado.cidade,
    cidadeGps: estado.cidade,
    escolhida,
    autorizado,
    ativar,
  };
}
