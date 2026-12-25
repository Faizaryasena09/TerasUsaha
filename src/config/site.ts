export const SITE = {
  name: "TerasUsaha",
  tagline: "Tumbuh Bersama, Mulai dari Teras.",
  description:
    "TerasUsaha mempertemukan pelanggan dengan pelaku usaha lokal sekaligus membantu UMKM mengelola dan mengembangkan bisnisnya.",
  url: process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000",
  city: "Yogyakarta",
  contact: {
    email: "halo@terasusaha.id",
    whatsapp: "0812-0000-0000",
  },
  nav: [
    { label: "Beranda", href: "/" },
    { label: "Jelajahi", href: "/explore" },
    { label: "Toko Mitra", href: "/stores" },
  ],
} as const;
