import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "SIS-CONT | Auditoria e Prestação de Contas",
  description: "Sistema independente de análise, conciliação e auditoria de contratos de gestão em saúde.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="pt-BR">
      <body className="antialiased">{children}</body>
    </html>
  );
}
