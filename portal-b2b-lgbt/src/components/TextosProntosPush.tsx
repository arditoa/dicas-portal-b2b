'use client';
// 14/12/2026 — Portal ADM › Avisos: "Textos prontos" (fórmula iFood/Shein).
// Título curto que provoca + uma linha com UM benefício e UM prazo.
// A equipe escolhe o modelo e a casa/festa; o painel preenche {casa}, {festa}, {dia}, {hora} e {cidade}.
// O que não dá para preencher sozinho (ex.: {destino}) fica entre chaves e o envio só libera depois de trocado.
import { useEffect, useMemo, useState } from 'react';
import { supabase } from '../lib/supabase';

type Tipo = 'festas' | 'cupons' | 'lembretes' | 'novidades';
type Modelo = { id: string; titulo: string; corpo: string; abre?: 'festa' | 'casa' | 'cupons' | 'eventos' | 'trip' };

export const MODELOS_PUSH: Record<Tipo, Modelo[]> = {
  festas: [
    { id: 'f1', titulo: 'Já tem rolê pra sábado? 🎉', corpo: '{festa} no {casa}, a partir das {hora}. Lista VIP liberada no app.', abre: 'festa' },
    { id: 'f2', titulo: 'Hoje tem {festa}', corpo: 'Começa às {hora}. Entre pela lista do app e fure a fila.', abre: 'festa' },
    { id: 'f3', titulo: 'Ingressos acabando', corpo: '{festa} ({dia}) está quase esgotada. Garanta o seu antes do lote virar.', abre: 'festa' },
    { id: 'f4', titulo: 'Fim de semana em {cidade}', corpo: 'As festas de sexta a domingo já estão no app. Escolha a sua.', abre: 'eventos' },
  ],
  cupons: [
    { id: 'c1', titulo: '{casa} liberou um cupom 🍻', corpo: '20% OFF na sua conta até 22h. Mostre o cupom no caixa.', abre: 'casa' },
    { id: 'c2', titulo: 'Sexta pede happy hour?', corpo: 'Drink em dobro no {casa} até 21h. Só pelo app.', abre: 'casa' },
    { id: 'c3', titulo: 'Seu cupom vence hoje', corpo: 'Os 15% OFF no {casa} acabam à meia-noite. Não perde, né?', abre: 'cupons' },
  ],
  lembretes: [
    { id: 'l1', titulo: 'Sua festa é amanhã', corpo: '{festa} às {hora}. Seu QR da lista já está em Conta.', abre: 'festa' },
    { id: 'l2', titulo: 'Curtiu o {casa}?', corpo: 'Avalie em 10 segundos e ganhe ponto na fidelidade.', abre: 'casa' },
    { id: 'l3', titulo: 'Falta 1 visita', corpo: 'Mais um check-in no {casa} e o próximo drink é por conta da casa.', abre: 'casa' },
  ],
  novidades: [
    { id: 'n1', titulo: 'Carnaval 2027 vem aí 🎊', corpo: 'Blocos com trajeto e metrô no app. Ative o aviso e saia na frente.' },
    { id: 'n2', titulo: 'Lugar novo em {cidade}', corpo: '{casa} acabou de chegar ao Dicas. Veja fotos e o cupom de estreia.', abre: 'casa' },
    { id: 'n3', titulo: 'Viajando nas férias?', corpo: 'Roteiros do Dicas Trip pra {destino}: onde comer, sair e ficar.', abre: 'trip' },
  ],
};

const DIAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
type Festa = { id: string; titulo: string; data_inicio: string; local_id: string | null; locais: { nome: string; cidade: string | null } | null };
type Casa = { id: string; nome: string; cidade: string | null };

// Palavras que expõem a pessoa na tela bloqueada (o aviso aparece para quem olhar o celular).
export const PALAVRAS_EXPOEM = /\b(lgbt\w*|gays?|l[eé]sbicas?|sapat[aã]o|bissexua\w*|trans\b|travestis?|queer|bichas?|viados?)/i;
export const TEM_LACUNA = /\{\w+\}/;

export default function TextosProntosPush({ tipo, aoAplicar }: { tipo: Tipo; aoAplicar: (titulo: string, corpo: string, rota?: string) => void }) {
  const [modeloId, setModeloId] = useState('');
  const [casaId, setCasaId] = useState('');
  const [festaId, setFestaId] = useState('');
  const [casas, setCasas] = useState<Casa[]>([]);
  const [festas, setFestas] = useState<Festa[]>([]);

  useEffect(() => {
    void supabase.from('locais').select('id, nome, cidade').eq('status', 'aprovado').order('nome').limit(1000)
      .then(({ data }) => setCasas((data as Casa[]) || []));
    const agora = Date.now();
    void supabase.from('eventos').select('id, titulo, data_inicio, local_id, locais(nome, cidade)').eq('status', 'aprovado')
      .gte('data_inicio', new Date(agora - 12 * 36e5).toISOString()).lte('data_inicio', new Date(agora + 45 * 864e5).toISOString())
      .order('data_inicio').limit(300)
      .then(({ data }) => setFestas((data as unknown as Festa[]) || []));
  }, []);

  useEffect(() => { setModeloId(''); }, [tipo]);

  const modelos = MODELOS_PUSH[tipo];
  const modelo = modelos.find((m) => m.id === modeloId);
  const precisa = useMemo(() => {
    const txt = modelo ? modelo.titulo + modelo.corpo : '';
    return { festa: /\{(festa|dia|hora)\}/.test(txt), casa: /\{casa\}/.test(txt) };
  }, [modelo]);

  const aplicar = (m: Modelo | undefined, cId: string, fId: string) => {
    if (!m) return;
    const festa = festas.find((f) => f.id === fId);
    const casa = casas.find((c) => c.id === (festa?.local_id || cId));
    const d = festa ? new Date(festa.data_inicio) : null;
    const valores: Record<string, string | undefined> = {
      festa: festa?.titulo?.trim(),
      casa: casa?.nome?.trim() || festa?.locais?.nome?.trim(),
      cidade: casa?.cidade || festa?.locais?.cidade || undefined,
      dia: d ? `${DIAS[d.getDay()]} ${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}` : undefined,
      hora: d ? `${d.getHours()}h${d.getMinutes() ? String(d.getMinutes()).padStart(2, '0') : ''}` : undefined,
    };
    const preencher = (s: string) => s.replace(/\{(\w+)\}/g, (todo, k) => valores[k] || todo);
    let rota: string | undefined;
    if (m.abre === 'festa' && festa) rota = `/evento/${festa.id}`;
    else if ((m.abre === 'casa' || m.abre === 'festa') && casa) rota = `/business/${casa.id}`;
    else if (m.abre === 'cupons') rota = '/coupons';
    else if (m.abre === 'eventos') rota = '/(tabs)/events';
    else if (m.abre === 'trip') rota = '/(tabs)/tourism';
    aoAplicar(preencher(m.titulo), preencher(m.corpo), rota);
  };

  const campo = 'w-full bg-[#12121A] border border-[#232230] rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-[#E1306C]';
  const fmtFesta = (f: Festa) => {
    const d = new Date(f.data_inicio);
    return `${DIAS[d.getDay()]} ${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')} · ${f.titulo}${f.locais?.nome ? ' · ' + f.locais.nome : ''}`;
  };

  return (
    <div className="rounded-xl border border-[#232230] bg-[#12121A]/60 p-4 flex flex-col gap-3">
      <div>
        <label className="text-xs font-bold text-[#A0A0B2]">Textos prontos</label>
        <p className="text-[11px] text-[#626274] mt-0.5">Título que provoca + um benefício e um prazo. Toque num modelo e ajuste à vontade.</p>
      </div>
      <div className="flex flex-col gap-2">
        {modelos.map((m) => (
          <button key={m.id} type="button" onClick={() => { setModeloId(m.id); aplicar(m, casaId, festaId); }}
            className={`text-left rounded-xl border px-3 py-2 transition ${modeloId === m.id ? 'border-[#E1306C] bg-[#E1306C]/10' : 'border-[#232230] hover:border-[#3a3950]'}`}>
            <span className="block text-sm font-bold text-white">{m.titulo}</span>
            <span className="block text-[12px] text-[#A0A0B2] mt-0.5">{m.corpo}</span>
          </button>
        ))}
      </div>
      {modelo && (precisa.festa || precisa.casa) && (
        <div className="grid gap-2 sm:grid-cols-2">
          {precisa.festa && (
            <div className={precisa.casa ? 'sm:col-span-2' : ''}>
              <label className="text-[11px] font-bold text-[#A0A0B2]">Festa</label>
              <select className={`${campo} mt-1`} value={festaId} onChange={(e) => { setFestaId(e.target.value); aplicar(modelo, casaId, e.target.value); }}>
                <option value="">Escolha a festa…</option>
                {festas.map((f) => <option key={f.id} value={f.id}>{fmtFesta(f)}</option>)}
              </select>
            </div>
          )}
          {precisa.casa && !(precisa.festa && festaId) && (
            <div className="sm:col-span-2">
              <label className="text-[11px] font-bold text-[#A0A0B2]">Casa</label>
              <select className={`${campo} mt-1`} value={casaId} onChange={(e) => { setCasaId(e.target.value); aplicar(modelo, e.target.value, festaId); }}>
                <option value="">Escolha a casa…</option>
                {casas.map((c) => <option key={c.id} value={c.id}>{c.nome}{c.cidade ? ` · ${c.cidade}` : ''}</option>)}
              </select>
            </div>
          )}
          <p className="text-[11px] text-[#626274] sm:col-span-2">A casa da festa entra sozinha. Ao tocar no aviso, a pessoa vai direto para a página escolhida.</p>
        </div>
      )}
    </div>
  );
}
