export const themes = {
  sohbet: "Sohbet",
  "film-dizi": "Film ve dizi",
  muzik: "Müzik",
  oyun: "Oyun",
  kitap: "Kitap",
  teknoloji: "Teknoloji",
  seyahat: "Seyahat",
  "gece-sohbeti": "Gece sohbeti",
  "yeni-tanisanlar": "Yeni tanışanlar",
  "mafya-gecesi": "Mafya gecesi",
};
export type Theme = keyof typeof themes;
export const themeKeys = Object.keys(themes) as Theme[];
export const capacities = [4, 6, 8] as const;
export type Capacity = (typeof capacities)[number];

export type PublicSummary = {
  id: string;
  name: string;
  theme: Theme;
  members: number;
  present: number;
  capacity: number;
  activity: string;
  lastActive: number;
  joinable: boolean;
  saved: boolean;
};
export type Preview = {
  members: { name: string; avatar: number }[];
  messages: { name: string; text: string }[];
};
