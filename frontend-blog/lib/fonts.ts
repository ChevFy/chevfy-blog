import { Geist, Geist_Mono, IBM_Plex_Sans_Thai_Looped } from "next/font/google";

export const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

export const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const ibmPlexThaiLooped = IBM_Plex_Sans_Thai_Looped({
  variable: "--font-thai",
  subsets: ["thai"],
  weight: ["100", "200", "300", "400", "500", "600", "700"],
  display: "swap",
});
