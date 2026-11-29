import type { MetadataRoute } from "next";

/** Lets phones and tablets add the site to the home screen and open it like an app. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Mwalimu Mbuku",
    short_name: "Mwalimu",
    description: "Plateforme d'apprentissage pour les élèves, parents et enseignants.",
    lang: "fr",
    start_url: "/dashboard",
    scope: "/",
    display: "standalone",
    background_color: "#f8fafc",
    theme_color: "#10b981",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
