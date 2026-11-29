import { Fraunces, Plus_Jakarta_Sans } from "next/font/google";
import { headers } from "next/headers";
import "./globals.css";

const fraunces = Fraunces({
  subsets: ["latin"],
  weight: ["500", "700"],
  variable: "--font-display",
});

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-body",
});

export const metadata = {
  title: "Urban Air Quality Assistant — The Air Around You",
  description:
    "Live winter smog guidance, low-emission daily routines, indoor air hacks, and sustainable alternatives tailored to your household.",
};

export default async function RootLayout({ children }) {
  await headers(); // Opts root layout into dynamic SSR so middleware nonces attach to scripts.
  return (
    <html lang="en" className={`${fraunces.variable} ${plusJakarta.variable}`}>
      <body>{children}</body>
    </html>
  );
}
