import { Exo_2, Inter, JetBrains_Mono } from 'next/font/google';
import './globals.css';
import { Providers } from './providers';

const exo = Exo_2({ subsets: ['latin'], variable: '--font-exo', display: 'swap' });
const inter = Inter({ subsets: ['latin'], variable: '--font-inter', display: 'swap' });
const mono = JetBrains_Mono({ subsets: ['latin'], variable: '--font-mono', display: 'swap' });

export const metadata = {
  title: 'Zephyr — Brand × creator campaign matching',
  description: 'Zephyr matches brands and agencies with the right creators for sponsored campaigns.',
};

export const viewport = { themeColor: '#0a0b0c' };

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`dark ${exo.variable} ${inter.variable} ${mono.variable}`}>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
