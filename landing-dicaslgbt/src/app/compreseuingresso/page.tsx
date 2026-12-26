// 26/12/2026 — dicaslgbt.com.br/compreseuingresso: festas com venda aberta pelo Dicas (migration 200, festas_com_ingresso).
// Cada festa abre /e/<id> (página da festa no portal), onde a compra é feita com Pix ou cartão pelo Mercado Pago,
// sem precisar do app. A lista se atualiza sozinha a cada minuto.
import type { Metadata } from 'next';
import { createClient } from '@supabase/supabase-js';
import Footer from '../../components/Footer';
import Header from '../../components/Header';

export const revalidate = 60;

export const metadata: Metadata = {
  title: 'Compre seu ingresso',
  description: 'Ingressos das festas LGBT+ com venda pelo Dicas LGBT+. Pix ou cartão, com QR Code na hora.',
  openGraph: { title: 'Compre seu ingresso · Dicas LGBT+', description: 'Pix ou cartão, com QR Code na hora.', siteName: 'Dicas LGBT+', locale: 'pt_BR', type: 'website' },
};

type Festa = {
  id: string; titulo: string; data_inicio: string; foto_capa_url: string | null;
  onde: string | null; bairro: string | null; cidade: string | null;
  a_partir_centavos: number | null; abre_em: string | null;
};

async function lerFestas(): Promise<Festa[]> {
  const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } });
  const { data, error } = await sb.rpc('festas_com_ingresso');
  return error || !Array.isArray(data) ? [] : (data as Festa[]);
}

const SP = 'America/Sao_Paulo';
const quando = (iso: string) => {
  const d = new Date(iso);
  const sem = new Intl.DateTimeFormat('pt-BR', { timeZone: SP, weekday: 'short' }).format(d).replace('.', '');
  const dia = new Intl.DateTimeFormat('pt-BR', { timeZone: SP, day: '2-digit', month: '2-digit' }).format(d);
  const hora = new Intl.DateTimeFormat('pt-BR', { timeZone: SP, hour: '2-digit', minute: '2-digit' }).format(d).replace(':00', 'h').replace(':', 'h');
  return `${sem.toUpperCase()} ${dia} · ${hora}`;
};
const reais = (c: number) => (c % 100 === 0 ? `R$ ${c / 100}` : `R$ ${(c / 100).toFixed(2).replace('.', ',')}`);
const situacao = (f: Festa): [string, boolean] => {
  if (f.a_partir_centavos != null) return [f.a_partir_centavos === 0 ? 'Grátis com ingresso' : `A partir de ${reais(f.a_partir_centavos)}`, true];
  if (f.abre_em) return [`Vendas abrem ${new Intl.DateTimeFormat('pt-BR', { timeZone: SP, day: '2-digit', month: '2-digit' }).format(new Date(f.abre_em))}`, false];
  return ['Esgotado', false];
};

export default async function CompreSeuIngresso() {
  const festas = await lerFestas();
  const cidades = Array.from(new Set(festas.map((f) => f.cidade || 'Outras')));
  return (
    <main className="min-h-screen bg-[#0B0B0E] text-white">
      <Header />
      <section className="w-full max-w-5xl mx-auto px-6 pt-10 pb-6 text-center sm:text-left">
        <h1 className="text-3xl sm:text-5xl font-black tracking-tight">Compre seu ingresso</h1>
        <p className="text-[#C9C4DA] text-base sm:text-lg mt-4 leading-relaxed">
          Pix ou cartão, sem precisar do app. O ingresso chega com QR Code para mostrar na porta.
        </p>
      </section>

      <section className="w-full max-w-5xl mx-auto px-6 pb-16">
        {festas.length === 0 && (
          <div className="rounded-2xl bg-white/[0.04] border border-white/10 px-6 py-12 text-center">
            <p className="text-lg font-bold">Nenhuma venda aberta agora.</p>
            <p className="text-[#C9C4DA] mt-2">Quando uma festa abrir a venda pelo Dicas, ela aparece aqui.</p>
            <a href="/baixe" className="inline-block mt-6 rounded-full bg-[#FF4FA3] px-6 py-3 font-bold text-white">Baixe o app</a>
          </div>
        )}

        {cidades.map((cidade) => (
          <div key={cidade} className="mt-8 first:mt-0">
            {cidades.length > 1 && <h2 className="text-xl font-extrabold mb-4">{cidade}</h2>}
            <ul className="grid gap-4 grid-cols-2 sm:grid-cols-3 lg:grid-cols-4">
              {festas.filter((f) => (f.cidade || 'Outras') === cidade).map((f) => {
                const [txt, aVenda] = situacao(f);
                const onde = [f.onde, f.bairro].filter(Boolean).join(' · ');
                return (
                  <li key={f.id}>
                    <a href={`/e/${f.id}`} className="group block rounded-2xl overflow-hidden bg-[#1C1530] border border-white/5 hover:border-[#FF4FA3]/60 transition">
                      <div className="aspect-[4/5] bg-[#3B1B5E] overflow-hidden">
                        {f.foto_capa_url
                          // eslint-disable-next-line @next/next/no-img-element
                          ? <img src={f.foto_capa_url} alt={`Flyer de ${f.titulo}`} loading="lazy" className="w-full h-full object-cover group-hover:scale-[1.02] transition" />
                          : <div className="w-full h-full flex items-center justify-center text-4xl" aria-hidden>🎉</div>}
                      </div>
                      <div className="p-3">
                        <p className="text-[#FF8AC4] text-xs font-extrabold">{quando(f.data_inicio)}</p>
                        <p className="font-bold leading-snug mt-1 line-clamp-2">{f.titulo}</p>
                        {!!onde && <p className="text-[#A0A0B2] text-sm mt-1 truncate">{onde}</p>}
                        <span className={`inline-block mt-3 rounded-lg px-2.5 py-1 text-sm font-extrabold ${aVenda ? 'bg-[#FF4FA3]/15 text-[#FF4FA3]' : 'bg-white/5 text-[#C9C4DA]'}`}>{txt}</span>
                        {aVenda && <span className="block mt-3 rounded-full bg-[#FF4FA3] text-center py-2 text-sm font-bold">Comprar</span>}
                      </div>
                    </a>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}

        {festas.length > 0 && (
          <p className="text-[#7D7494] text-sm mt-10 text-center">
            Já comprou? Seus ingressos ficam em <a href="/meus-ingressos" className="text-[#FF4FA3] font-bold">Meus ingressos</a>, no site e no app.
          </p>
        )}
      </section>
      <Footer />
    </main>
  );
}
