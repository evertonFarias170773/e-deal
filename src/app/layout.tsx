import type { Metadata } from "next";
import type { ReactNode } from "react";
import localFont from "next/font/local";
import { SpeedInsights } from "@vercel/speed-insights/next";
import "./globals.css";
import { AppProviders } from "@/components/app-shell/AppProviders";
import { APP_DESCRIPTION, APP_NAME } from "@/constants/brand";

// Inter 4.1 oficial (github.com/rsms/inter, licença OFL gravada no próprio arquivo), guardada
// no projeto. O next/font/google baixava a fonte em cada build, e o deploy falhava quando o
// Google mudava o formato do endereço (vercel/next.js#99114, 22/12/2026).
// O <html> desliga o ajuste óptico, que a versão do Google não tinha e mudaria os títulos grandes.
const inter = localFont({
  src: "./fonts/InterVariable.woff2",
  display: "swap",
  variable: "--font-inter",
  weight: "100 900"
});

export const metadata: Metadata = {
  title: APP_NAME,
  description: APP_DESCRIPTION
};

// Script anti-flash extraído como constante para evitar bug de geração do
// validator.ts do Next.js com parênteses dentro de dangerouslySetInnerHTML inline.
const antiFlashScript =
  "(function(){try{var t=localStorage.getItem('erp-theme');" +
  "if(t==='dark'||(t==null&&window.matchMedia('(prefers-color-scheme: dark)').matches))" +
  "{document.documentElement.classList.add('dark')}}catch(e){}})();";

export default function RootLayout({
  children
}: Readonly<{
  children: ReactNode;
}>) {
  return (
    <html lang="pt-BR" suppressHydrationWarning className={inter.variable} style={{ fontOpticalSizing: "none" }}>
      <head>
        {/* Script anti-flash: aplica classe dark antes do React hidratar */}
        <script
          dangerouslySetInnerHTML={{
            __html: antiFlashScript
          }}
        />
      </head>
      <body>
        <AppProviders>{children}</AppProviders>
        {/* Medida de tempo no navegador (Vercel Speed Insights). Fica FORA dos
            providers de propósito: não depende de sessão nem de dado do ERP. */}
        <SpeedInsights />
      </body>
    </html>
  );
}
