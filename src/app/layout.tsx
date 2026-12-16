import type { Metadata } from "next";
import { ImageZoom } from "@/components/image-zoom";
import { LoadingScreen } from "@/components/loading-screen";
import { OffscreenPause } from "@/components/offscreen-pause";
import { SmoothScroll } from "@/components/smooth-scroll";
import { SuiviClic } from "@/components/suivi-clic";
import { SITE_DESCRIPTION, SITE_NAME, SITE_URL, ogImage } from "@/lib/site";
import "./globals.css";

// Scoutie Sans est hébergée sur le site (globals.css, fichiers dans src/app/fonts).

export const metadata: Metadata = {
  metadataBase: new URL(`${SITE_URL}/`),
  title: { default: "Portfolio Augustin Marsollier, designer objet et service", template: "%s · Portfolio Augustin Marsollier" },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  authors: [{ name: SITE_NAME, url: SITE_URL }],
  creator: SITE_NAME,
  keywords: [
    "Augustin Marsollier",
    "designer objet",
    "design de service",
    "design produit",
    "DSAA",
    "DN MADE",
    "ENSAAMA",
    "portfolio design",
    "Paris",
  ],
  alternates: { canonical: `${SITE_URL}/` },
  openGraph: {
    type: "website",
    locale: "fr_FR",
    siteName: SITE_NAME,
    url: `${SITE_URL}/`,
    title: "Augustin Marsollier, designer objet et service",
    description: SITE_DESCRIPTION,
    images: [{ url: ogImage(), width: 1200, height: 630, alt: "Portfolio d'Augustin Marsollier" }],
  },
  twitter: { card: "summary_large_image", title: "Augustin Marsollier, designer objet et service", description: SITE_DESCRIPTION, images: [ogImage()] },
  robots: { index: true, follow: true },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // Une seule version des couleurs : bleu sur beige (classe « ostensoir »), demande d'Augustin du 16/12/2026
    <html lang="fr" className="ostensoir h-full antialiased">
      <body className="min-h-full flex flex-col">
        {/* filtre des logos : leurs parties sombres deviennent bleu (#6b7cc4, un peu plus foncé que le bleu pâle #8a99d6 des pictos), le blanc devient transparent */}
        <svg aria-hidden width="0" height="0" className="absolute">
          <filter id="logo-bleu" colorInterpolationFilters="sRGB">
            <feColorMatrix type="matrix" values="0 0 0 0 0.263  0 0 0 0 0.247  0 0 0 0 0.471  -0.6378 -2.1456 -0.2166 3 0" />
          </filter>
        </svg>
        <LoadingScreen />
        {children}
        <SmoothScroll />
        <OffscreenPause />
        <ImageZoom />
        <SuiviClic />
      </body>
    </html>
  );
}
