// App-level data, the same for every city. The visitor's city comes from
// useCidadeAtual() (the cidades table), never from here.
//
// Contact details are read from environment variables so no real contact
// information lives in the repository. The defaults below are placeholders.
export const cityConfig = {
  whatsapp: import.meta.env.VITE_CONTACT_WHATSAPP ?? "5500000000000",
  instagram: import.meta.env.VITE_CONTACT_INSTAGRAM ?? "acheiaqui",
  appName: "AcheiAqui",
  email: import.meta.env.VITE_CONTACT_EMAIL ?? "contact@example.com",
  forum: "Alagoinhas — BA",
} as const;

export function buildCityWhatsappUrl(message?: string) {
  const baseUrl = `https://wa.me/${cityConfig.whatsapp}`;
  if (!message) return baseUrl;

  return `${baseUrl}?text=${encodeURIComponent(message)}`;
}

export function buildCityInstagramUrl() {
  return `https://instagram.com/${cityConfig.instagram}`;
}
