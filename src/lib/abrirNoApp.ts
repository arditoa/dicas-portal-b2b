// 03/12/2026 — Política de privacidade, Termos e outras páginas do site abrem DENTRO do app (navegador embutido).
// Se o navegador embutido falhar, cai no navegador do celular.
import * as WebBrowser from 'expo-web-browser';
import { Linking } from 'react-native';

export async function abrirNoApp(url: string) {
  try {
    await WebBrowser.openBrowserAsync(url, {
      presentationStyle: WebBrowser.WebBrowserPresentationStyle.PAGE_SHEET,
      controlsColor: '#FF4FA3',
      toolbarColor: '#0F0A1A',
    });
  } catch {
    Linking.openURL(url).catch(() => {});
  }
}
