// Página pública da festa, com ou sem venda de ingressos (/e/<id da festa>): para mandar no WhatsApp, Instagram e bio.
// Quem não tem o app compra aqui (Pix ou cartão pelo Mercado Pago). O link mostra flyer e nome ao ser compartilhado.
import type { Metadata } from 'next';
import { createClient } from '@supabase/supabase-js';
import PaginaFesta from '../../../components/ingressos/PaginaFesta';

type Festa = { id: string; titulo: string; descricao: string | null; data_inicio: string; foto_capa_url: string | null; onde_nome: string | null; locais: { nome: string; cidade: string | null } | null };

async function lerFesta(id: string): Promise<Festa | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } });
  const { data } = await sb.from('eventos').select('id, titulo, descricao, data_inicio, foto_capa_url, onde_nome, locais(nome, cidade)').eq('id', id).eq('status', 'aprovado').maybeSingle();
  return (data as unknown as Festa) || null;
}

// O WhatsApp só mostra a imagem se ela for leve (algumas centenas de KB). Flyer do nosso armazenamento passa pelo
// redutor do Next (1080 px, qualidade 75); imagem de outro site vai como está.
const PORTAL = process.env.NEXT_PUBLIC_URL_PORTAL || 'https://dicas-portal-b2b-dun.vercel.app';
const flyerLeve = (url: string) =>
  url.startsWith('https://fyisfucgzpdwupjterlh.supabase.co/storage/v1/object/public/')
    ? `${PORTAL}/_next/image?url=${encodeURIComponent(url)}&w=1080&q=75`
    : url;

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const f = await lerFesta((await params).id);
  if (!f) return { title: 'Festa · Dicas LGBT+' };
  const quando = new Date(f.data_inicio).toLocaleString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' });
  const onde = f.onde_nome || f.locais?.nome;
  const desc = `${quando}${onde ? ` · ${onde}` : ''}. Veja no Dicas LGBT+.`;
  const flyer = f.foto_capa_url ? flyerLeve(f.foto_capa_url) : null;
  return {
    title: `${f.titulo} · Dicas LGBT+`,
    description: desc,
    openGraph: { title: f.titulo, description: desc, siteName: 'Dicas LGBT+', locale: 'pt_BR', images: flyer ? [{ url: flyer, alt: `Flyer de ${f.titulo}` }] : undefined, type: 'website' },
    twitter: { card: flyer ? 'summary_large_image' : 'summary', title: f.titulo, description: desc, images: flyer ? [flyer] : undefined },
  };
}

export default async function Pagina({ params }: { params: Promise<{ id: string }> }) {
  return <PaginaFesta id={(await params).id} />;
}
