// 17/12/2026 — Link público da festa (dicaslgbt.com.br/e/<id>). No WhatsApp, o link aparece com o flyer, o nome e a data.
// O site redireciona para a página /e/<id> do portal (landing-dicaslgbt/next.config.ts).
export const linkDaFesta = (id: string) => `https://www.dicaslgbt.com.br/e/${id}`;

// 17/12/2026 — Link público da CASA (dicaslgbt.com.br/c/<id>) e de um DIA da agenda (?d=AAAA-MM-DD).
// No WhatsApp aparece com o flyer do dia (ou a foto da casa), o nome e o endereço.
export const linkDoBar = (id: string, dia?: string | null) => `https://www.dicaslgbt.com.br/c/${id}${dia && /^\d{4}-\d{2}-\d{2}$/.test(dia) ? `?d=${dia}` : ''}`;
