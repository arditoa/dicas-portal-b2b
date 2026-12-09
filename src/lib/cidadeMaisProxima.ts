// 07/12/2026 — descobre a cidade da pessoa quando o celular não devolve o nome (versão web, ou o GPS
// respondeu sem cidade): usa a cidade do local cadastrado mais perto, até 40 km. Nada sai do app
// (sem serviço de mapa de terceiros). Longe de qualquer local cadastrado, devolve CIDADE_SEM_LOCAIS:
// assim as listas mostram "ainda não temos lugares aqui" em vez de mostrar São Paulo.
import { supabase } from './supabase';

export const CIDADE_SEM_LOCAIS = 'sua cidade';
let pontos: { cidade: string; lat: number; lng: number }[] | null = null;

function km(a: number, b: number, c: number, d: number) {
  const R = 6371, rad = Math.PI / 180;
  const x = Math.sin(((c - a) * rad) / 2) ** 2 + Math.cos(a * rad) * Math.cos(c * rad) * Math.sin(((d - b) * rad) / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}

export async function cidadeMaisProxima(lat: number, lng: number): Promise<string> {
  if (!pontos) {
    const { data } = await supabase.from('locais').select('cidade, lat, lng').eq('status', 'aprovado').not('lat', 'is', null).limit(5000);
    pontos = ((data as any[]) || []).filter((x) => x.cidade && x.lat != null && x.lng != null);
  }
  let melhor: string | null = null;
  let menor = Infinity;
  for (const p of pontos) {
    const d = km(lat, lng, p.lat, p.lng);
    if (d < menor) { menor = d; melhor = p.cidade; }
  }
  return melhor && menor <= 40 ? melhor : CIDADE_SEM_LOCAIS;
}
