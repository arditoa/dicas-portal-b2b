// Modo equipe (dez/2026): o que falta no cadastro de uma casa para ela aparecer bem no app.
// Mesma regra no Resumo ("Precisa de você"), na lista Casas (filtro "Falta algo") e na ficha.
import type { FaltaCasa } from '../../components/adm/MensagemCasa';

export type CasaFaltas = {
  foto_capa_url?: string | null; galeria_fotos?: string[] | null; instagram?: string | null;
  lat?: number | null; lng?: number | null; cidade?: string | null; contato_telefone?: string | null;
};
export const CAMPOS_FALTAS = 'foto_capa_url, galeria_fotos, instagram, lat, lng, cidade, contato_telefone';

export function faltasDaCasa(c: CasaFaltas): FaltaCasa[] {
  const f: FaltaCasa[] = [];
  if (!c.foto_capa_url && !(c.galeria_fotos && c.galeria_fotos.length)) f.push('foto');
  if (!(c.instagram && c.instagram.replace(/[@\s]/g, '').length >= 2)) f.push('instagram');
  if (c.lat == null || c.lng == null) f.push('mapa');
  if (!(c.cidade || '').trim()) f.push('cidade');
  const n = (c.contato_telefone || '').replace(/\D/g, '');
  if (n.length < 10) f.push('whatsapp');
  return f;
}

// Seção do editor que resolve cada falta (abre /adm/local-editar?secao=…).
export const SECAO_DA_FALTA: Record<FaltaCasa, string> = { foto: 'fotos', instagram: 'contato', whatsapp: 'contato', mapa: 'endereco', cidade: 'endereco' };
