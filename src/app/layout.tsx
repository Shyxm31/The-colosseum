import type { Metadata } from 'next';
import { Cormorant_Garamond, Manrope } from 'next/font/google';
import './globals.css';

const serif = Cormorant_Garamond({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-serif-display',
});

const sans = Manrope({
  subsets: ['latin'],
  weight: ['300', '400', '500', '600', '700'],
  variable: '--font-sans-ui',
});

export const metadata: Metadata = {
  title: 'The Colosseum — Krisala × Hiranandani Communities',
  description:
    'Interactive 3D residences experience for Codename Colosseum Tower E, a 27-floor landmark inside a 105-acre township in North Hinjawadi, Pune.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${serif.variable}`}>
      <body className="font-sans antialiased bg-[#11151d] text-white selection:bg-[#e8d5b3] selection:text-[#11151d]">
        {children}
      </body>
    </html>
  );
}
