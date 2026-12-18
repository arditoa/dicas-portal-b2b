'use client';
// 18/12/2026 — "Trazer do meu Instagram" na Minha página do portal (galeria e vídeo do perfil no app).
// Usa as mesmas rotas do app: /api/ig/posts (últimos posts da conta conectada) e /api/ig/importar (copia a imagem
// para o nosso armazenamento, porque o link do Instagram expira). Só para casas que conectaram o Instagram.
import { Instagram, Loader2, Play, X } from 'lucide-react';
import { useState } from 'react';
import { supabase } from '../lib/supabase';

type Post = { id: string; tipo: 'IMAGE' | 'VIDEO' | 'CAROUSEL_ALBUM'; imagem: string; legenda: string; link: string };

export default function TrazerDoInstagram({ localId, desabilitado, aoEscolherFoto, aoEscolherVideo }: {
  localId: string;
  desabilitado?: boolean;
  aoEscolherFoto: (url: string) => void;
  aoEscolherVideo: (link: string) => void;
}) {
  const [aberto, setAberto] = useState(false);
  const [posts, setPosts] = useState<Post[] | null>(null);
  const [erro, setErro] = useState<{ txt: string; conectar: boolean } | null>(null);
  const [puxando, setPuxando] = useState<string | null>(null);

  const token = async () => (await supabase.auth.getSession()).data.session?.access_token || '';

  const abrir = async () => {
    setAberto(true);
    setErro(null);
    if (posts) return;
    try {
      const r = await fetch(`/api/ig/posts?local=${localId}`, { headers: { Authorization: `Bearer ${await token()}` } });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) { setErro({ txt: j.erro || 'Não deu para ler o Instagram.', conectar: !!j.conectar }); return; }
      setPosts(((j.posts as Post[]) || []).slice(0, 24));
    } catch {
      setErro({ txt: 'Sem conexão. Tente de novo.', conectar: false });
    }
  };

  const usar = async (p: Post) => {
    if (p.tipo === 'VIDEO' && p.link && window.confirm('Este post é um vídeo. Usar como o vídeo do seu perfil (link)? Clique em Cancelar para usar só a capa como foto.')) {
      aoEscolherVideo(p.link);
      setAberto(false);
      return;
    }
    setPuxando(p.id);
    try {
      const r = await fetch('/api/ig/importar', {
        method: 'POST',
        headers: { 'content-type': 'application/json', Authorization: `Bearer ${await token()}` },
        body: JSON.stringify({ local: localId, post: p.id, fotos: [] }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.url) { setErro({ txt: j.erro || 'Não deu para puxar a foto.', conectar: false }); return; }
      aoEscolherFoto(j.url as string);
      setAberto(false);
    } finally {
      setPuxando(null);
    }
  };

  return (
    <>
      <button
        type="button"
        disabled={desabilitado}
        onClick={() => void abrir()}
        className="w-full mt-2 bg-[#161520] border border-[#232230] hover:border-[#E1306C]/50 rounded-xl py-3 px-4 text-[#D0D0E0] text-sm font-bold flex items-center justify-center gap-2 transition disabled:opacity-40"
      >
        <Instagram size={16} className="text-[#E1306C]" /> Trazer do meu Instagram
      </button>

      {aberto && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Escolher do Instagram">
          <div className="bg-[#0F0E17] border border-[#232230] rounded-2xl w-full max-w-2xl max-h-[85vh] overflow-y-auto p-5">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-white font-bold">Escolha um post do seu Instagram</h3>
              <button type="button" onClick={() => setAberto(false)} aria-label="Fechar" className="p-2 text-[#A0A0B2] hover:text-white"><X size={18} /></button>
            </div>
            {erro && (
              <p className="text-sm text-[#E1A93A] bg-[#E1A93A]/10 border border-[#E1A93A]/30 rounded-xl p-3 mb-3">
                {erro.txt}{erro.conectar && ' Conecte o Instagram em Início › Conexões (ou no app, em Meu espaço).'}
              </p>
            )}
            {!posts && !erro && <div className="py-10 flex justify-center"><Loader2 className="animate-spin text-[#E1306C]" /></div>}
            {posts && posts.length === 0 && <p className="text-sm text-[#A0A0B2]">Nenhum post encontrado.</p>}
            {posts && posts.length > 0 && (
              <div className="grid grid-cols-3 gap-2">
                {posts.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    disabled={!!puxando}
                    onClick={() => void usar(p)}
                    className="relative aspect-square rounded-xl overflow-hidden bg-[#161520] border border-[#232230] hover:border-[#E1306C] disabled:opacity-50"
                    aria-label={`${p.tipo === 'VIDEO' ? 'Vídeo' : 'Foto'}: ${p.legenda?.slice(0, 60) || 'post do Instagram'}`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={p.imagem} alt="" className="w-full h-full object-cover" />
                    {p.tipo === 'VIDEO' && <span className="absolute top-1.5 right-1.5 bg-black/60 rounded-full p-1"><Play size={12} className="text-white" /></span>}
                    {puxando === p.id && <span className="absolute inset-0 bg-black/50 flex items-center justify-center"><Loader2 className="animate-spin text-white" /></span>}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
