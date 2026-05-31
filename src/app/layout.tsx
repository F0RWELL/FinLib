import type { Metadata, Viewport } from "next";
import { Manrope } from "next/font/google";
import "./globals.css";

// Friendly geometric sans with full Cyrillic — modern fintech feel without
// being flashy. Exposed as a CSS variable so Tailwind's font-sans uses it.
const manrope = Manrope({
  subsets: ["latin", "cyrillic"],
  variable: "--font-sans",
  display: "swap",
});

export const metadata: Metadata = {
  title: "FinLib — простой учёт доходов и расходов",
  description:
    "Простой и приятный учёт денег: добавляйте доходы и расходы за секунды, фотографируйте чеки, отмечайте полезность трат и получайте понятный отчёт от ИИ.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#205aeb",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ru" className={manrope.variable}>
      <body>{children}</body>
    </html>
  );
}
