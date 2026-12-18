import { phrases, type Message } from "./model";
export const categories = [
  ["Tepki", "👍 ❤️ 😂 😮 😢 🔥 👏 🙌"],
  ["Yüzler", "😀 😄 😍 🤔 😎 🥳 😊 🤩"],
  ["Oyun", "🎯 🏆 🎨 🧩 🎉 ⭐ 🎵 💡"],
  ["Doğa", "🐱 🐶 🐼 🐢 🌻 🌈 ☀️ 🌙"],
];
export const emoji = categories.flatMap(([, s]) => s.split(" "));
export const keywords =
  "beğen kalp kahkaha şaşır üzgün ateş alkış eller gül neşe aşk düşün gözlük parti mutlu yıldız hedef kupa boya bulmaca kutlama yıldız müzik fikir kedi köpek panda kaplumbağa çiçek gökkuşağı güneş ay".split(
    " ",
  );
export type Payload = {
  room?: string;
  to?: string;
  index?: number;
  text?: string;
  icon?: string;
  reply?: string;
  react?: string;
};
export const body = (m: Message) =>
  [m.text ?? phrases[m.index], m.icon].filter(Boolean).join(" ");

export const limit = 240;
export function cleanText(value: unknown) {
  if (
    typeof value !== "string" ||
    /[\p{Cc}\p{Cs}\u2028-\u202e\u2066-\u2069]/u.test(value)
  )
    return;
  const text = value.normalize("NFC").trim();
  if (!/[\p{L}\p{N}\p{P}\p{S}]/u.test(text) || [...text].length > limit) return;
  return text;
}
