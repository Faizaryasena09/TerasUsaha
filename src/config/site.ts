export const SITE = {
  name: "TerasUsaha",
  tagline: "Saling mendukung, maju bersama.",
  description:
    "TerasUsaha mempertemukan pelanggan dengan pelaku usaha lokal sekaligus membantu UMKM mengelola dan mengembangkan bisnisnya.",
  url: process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000",
  city: "Yogyakarta",
  contact: {
    email: "terasusahaid@gmail.com",
    whatsapp: "082313222097",
    instagram: "@terausaha.id",
  },
  nav: [
    { label: "Beranda", href: "/" },
    { label: "Jelajahi", href: "/explore" },
    { label: "Toko Mitra", href: "/stores" },
  ],
} as const;
