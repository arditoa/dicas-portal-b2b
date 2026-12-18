// 17/12/2026 — Página pública da CASA (/c/<id>) e de um dia da agenda (/c/<id>?d=AAAA-MM-DD).
// Feita para o compartilhar do app: no WhatsApp o link aparece com o flyer do dia (ou o de hoje, ou a foto da casa),
// o nome e o endereço. Mostra o flyer, a programação dos próximos dias, "Ver no app" e "Como chegar".
import type { Metadata } from 'next';
import { createClient } from '@supabase/supabase-js';

export const revalidate = 300;

type Casa = { id: string; nome: string; endereco: string | null; bairro: string | null; bairro_exibicao: string | null; cidade: string | null; foto_capa_url: string | null; logo_url: string | null; descricao: string | null };
type Dia = { id: string; data: string | null; dia_semana: number | null; tipo: string | null; titulo: string | null; horario: string | null; foto_url: string | null };

const PORTAL = process.env.NEXT_PUBLIC_URL_PORTAL || 'https://dicas-portal-b2b-dun.vercel.app';
const sb = () => createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } });
const hojeSP = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
const somaDias = (iso: string, n: number) => { const d = new Date(`${iso}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const diaSemana = (iso: string) => new Date(`${iso}T12:00:00Z`).getUTCDay();
const DIAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const rotulo = (iso: string) => { const [, m, d] = iso.split('-'); return iso === hojeSP() ? 'Hoje' : iso === somaDias(hojeSP(), 1) ? 'Amanhã' : `${DIAS[diaSemana(iso)]} ${d}/${m}`; };
const titulo = (t: string | null) => (t && t !== 'Programação do dia' ? t : 'Programação');
const flyerLeve = (url: string) =>
  url.startsWith('https://fyisfucgzpdwupjterlh.supabase.co/storage/v1/object/public/') ? `${PORTAL}/_next/image?url=${encodeURIComponent(url)}&w=1080&q=75` : url;

async function ler(id: string, d?: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const c = sb();
  const { data: casa } = await c.from('locais').select('id, nome, endereco, bairro, bairro_exibicao, cidade, foto_capa_url, logo_url, descricao').eq('id', id).eq('status', 'aprovado').maybeSingle();
  if (!casa) return null;
  const hoje = hojeSP();
  const ate = somaDias(hoje, 6);
  const { data: ag } = await c.from('agenda_semanal').select('id, data, dia_semana, tipo, titulo, horario, foto_url').eq('local_id', id).eq('ativo', true);
  const agenda = ((ag as Dia[]) || []).filter((a) => a.tipo !== 'semana');
  // Um item por dia: o que tem data vale sobre o fixo do dia da semana.
  const doDia = (iso: string) => { const datados = agenda.filter((a) => a.data === iso); return datados.length ? datados : agenda.filter((a) => !a.data && a.dia_semana === diaSemana(iso)); };
  const proximos = Array.from({ length: 7 }, (_, i) => somaDias(hoje, i)).flatMap((iso) => doDia(iso).map((a) => ({ ...a, dia: iso })));
  const alvo = d && /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : hoje;
  const escolhido = doDia(alvo).find((a) => a.foto_url) || (d ? null : proximos.find((a) => a.foto_url && a.dia <= ate)) || null;
  return { casa: casa as Casa, proximos, escolhido: escolhido ? { ...escolhido, dia: (escolhido as { dia?: string }).dia || alvo } : null };
}

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ d?: string }> };

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const r = await ler((await params).id, (await searchParams).d);
  if (!r) return { title: 'Dicas LGBT+' };
  const { casa, escolhido } = r;
  const bairro = casa.bairro_exibicao || casa.bairro;
  const tit = escolhido ? `${titulo(escolhido.titulo)} · ${casa.nome}` : casa.nome;
  const desc = escolhido
    ? `${rotulo(escolhido.dia)}${escolhido.horario ? `, ${escolhido.horario.slice(0, 5)}` : ''}${bairro ? ` · ${bairro}` : ''}. Veja no Dicas LGBT+.`
    : `${[bairro, casa.cidade].filter(Boolean).join(', ')}. Veja a programação no Dicas LGBT+.`;
  const img = escolhido?.foto_url || casa.foto_capa_url || casa.logo_url;
  const imagem = img ? flyerLeve(img) : null;
  return {
    title: `${tit} · Dicas LGBT+`, description: desc,
    openGraph: { title: tit, description: desc, siteName: 'Dicas LGBT+', locale: 'pt_BR', type: 'website', images: imagem ? [{ url: imagem, alt: tit }] : undefined },
    twitter: { card: imagem ? 'summary_large_image' : 'summary', title: tit, description: desc, images: imagem ? [imagem] : undefined },
  };
}

export default async function Pagina({ params, searchParams }: Props) {
  const id = (await params).id;
  const r = await ler(id, (await searchParams).d);
  if (!r) {
    return <main className="min-h-screen bg-[#0B0B0E] text-white flex items-center justify-center p-6"><p className="text-[#A0A0B2]">Não achamos esta casa.</p></main>;
  }
  const { casa, proximos, escolhido } = r;
  const bairro = casa.bairro_exibicao || casa.bairro;
  const img = escolhido?.foto_url || casa.foto_capa_url;
  const mapa = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([casa.nome, casa.endereco, casa.cidade].filter(Boolean).join(', '))}`;
  return (
    <main className="min-h-screen bg-[#0B0B0E] text-white">
      <div className="max-w-xl mx-auto px-5 py-8">
        <p className="text-xs font-black tracking-[0.2em] text-[#E1306C] mb-6">DICAS LGBT+</p>
        {img && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={flyerLeve(img)} alt={escolhido ? `Flyer: ${titulo(escolhido.titulo)}` : casa.nome} className="w-full rounded-2xl mb-5" />
        )}
        {escolhido && <p className="text-[#E1306C] font-black text-sm tracking-wider uppercase">{rotulo(escolhido.dia)}{escolhido.horario ? ` · ${escolhido.horario.slice(0, 5)}` : ''}</p>}
        <h1 className="text-3xl font-black mt-1">{escolhido ? titulo(escolhido.titulo) : casa.nome}</h1>
        <p className="text-[#A0A0B2] mt-2">{escolhido ? `${casa.nome} · ` : ''}{[casa.endereco, bairro, casa.cidade].filter(Boolean).join(' · ')}</p>
        {!escolhido && casa.descricao && <p className="text-[#D0D0DA] mt-4 whitespace-pre-line">{casa.descricao.slice(0, 600)}</p>}

        {proximos.length > 0 && (
          <div className="mt-6 bg-[#161520] border border-[#232230] rounded-2xl p-4">
            <p className="text-xs font-black tracking-wider text-[#8888A0] mb-2">PRÓXIMOS DIAS</p>
            {proximos.map((a) => (
              <a key={`${a.id}-${a.dia}`} href={`/c/${id}?d=${a.dia}`} className="flex gap-3 py-2 border-t border-[#232230] first:border-t-0">
                <span className="w-20 shrink-0 text-[#E1306C] font-bold text-sm">{rotulo(a.dia)}</span>
                <span className="flex-1 text-sm">{titulo(a.titulo)}{a.horario ? <span className="text-[#8888A0]"> · {a.horario.slice(0, 5)}</span> : null}</span>
              </a>
            ))}
          </div>
        )}

        <div className="mt-6 grid gap-3">
          <a href={`dicaslgbt://business/${id}`} className="block text-center bg-[#E1306C] hover:bg-[#C2285C] text-white font-bold py-4 rounded-xl">Ver no app Dicas LGBT+</a>
          <a href={mapa} className="block text-center border border-[#3A3950] text-white font-bold py-3.5 rounded-xl">Como chegar</a>
        </div>
        <p className="text-[#A0A0B2] text-xs mt-4 text-center">
          Não tem o app? Baixe para <a className="underline" href="https://apps.apple.com/br/app/dicas-lgbt/id6842511969">iPhone</a> ou <a className="underline" href="https://play.google.com/store/apps/details?id=com.dicaslgbt.app">Android</a>.
        </p>
        <p className="text-[#626274] text-[11px] mt-6 text-center">Programação informada pela casa. Confira antes de sair.</p>
      </div>
    </main>
  );
}
