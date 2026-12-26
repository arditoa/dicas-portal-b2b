import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  eslint: {
    ignoreDuringBuilds: true,
  },
  typescript: {
    ignoreBuildErrors: true,
  },
  // Mesmo motivo do portal-b2b-lgbt: evita o Next escanear o monorepo
  // inteiro (app mobile + node_modules dele) procurando arquivo por
  // engano, só porque há mais de um package-lock.json acima desta pasta.
  outputFileTracingRoot: __dirname,
  // Links curtos para divulgar por WhatsApp e redes. Redirecionamento
  // temporário (307) para o destino poder mudar sem quebrar o link.
  async redirects() {
    const portal = process.env.NEXT_PUBLIC_URL_PORTAL || 'https://dicas-portal-b2b-dun.vercel.app';
    return [
      { source: '/cadastro', destination: `${portal}/cadastro/local`, permanent: false },
      // Festa compartilhada pelo app: o WhatsApp segue o redirecionamento e mostra o flyer (17/12/2026).
      { source: '/e/:id', destination: `${portal}/e/:id`, permanent: false },
      // 26/12/2026 — Compre seu ingresso: variações do endereço e o Meus ingressos da versão web.
      { source: '/compre-seu-ingresso', destination: '/compreseuingresso', permanent: false },
      { source: '/ingressos', destination: '/compreseuingresso', permanent: false },
      { source: '/meus-ingressos', destination: `${portal}/meus-ingressos`, permanent: false },
      // Casa e dia da agenda compartilhados pelo app (17/12/2026): /c/<id>?d=AAAA-MM-DD, com o flyer no WhatsApp.
      { source: '/c/:id', destination: `${portal}/c/:id`, permanent: false },
      { source: '/cadastro-evento', destination: `${portal}/cadastro/evento`, permanent: false },
      // Evento 26/11: link curto para testar o app na versao web (usuario e parceiro).
      { source: '/testeagora', destination: process.env.NEXT_PUBLIC_URL_APP_WEB || 'https://dicas-lgbt-app-web.vercel.app', permanent: false },
      { source: '/teste-agora', destination: '/testeagora', permanent: false },
    ];
  },
  // Página interna do Pipeline comercial (login próprio, só equipe).
  // Não aparece em menu nem no sitemap; o endereço /equipe serve o arquivo
  // public/equipe-app/pipeline.html. noindex + sem cache para não ficar
  // guardado em buscador nem em cache de navegador compartilhado.
  // HOME NOVA: a pagina inicial (/) passa a ser o arquivo estatico public/home-novo/index.html.
  // Para voltar a home antiga, apague a linha 'beforeFiles' e faca push.
  async rewrites() {
    return {
      beforeFiles: [{ source: '/', destination: '/home-novo/index.html' }],
      afterFiles: [{ source: '/equipe', destination: '/equipe-app/pipeline.html' }],
      fallback: [],
    };
  },
  async headers() {
    const interno = [
      { key: 'X-Robots-Tag', value: 'noindex, nofollow, noarchive, nosnippet' },
      { key: 'Cache-Control', value: 'no-store' },
      { key: 'Referrer-Policy', value: 'no-referrer' },
    ];
    return [
      { source: '/equipe', headers: interno },
      { source: '/equipe-app/:path*', headers: interno },
    ];
  },
};

export default nextConfig;
