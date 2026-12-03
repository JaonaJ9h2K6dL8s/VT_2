import type { Metadata } from "next";
import { Manrope } from "next/font/google";
import "./globals.css";
import ThemeRegistry from "./ThemeRegistry";

const manrope = Manrope({
  subsets: ["latin"],
  variable: "--font-manrope",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Securiter Compte — Gestion de la sécurité des comptes",
  description: "Application de sécurité et de gestion des comptes utilisateurs",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fr">
      <body className={manrope.variable}>
        <ThemeRegistry>{children}</ThemeRegistry>
      </body>
    </html>
  );
}