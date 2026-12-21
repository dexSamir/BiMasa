export type Prompt = {
  id: string;
  category: string;
  text: string;
  choices?: [string, string];
  followUp?: string;
};

export const prompts: Prompt[] = [
  {
    id: "world",
    category: "Hayal",
    text: "Hangi dünyayı keşfedelim?",
    choices: ["Okyanusun dibi", "Uzak bir gezegen"],
    followUp: "Yanına tek bir eşya alabilsen ne seçerdin?",
  },
  {
    id: "design",
    category: "Hayal",
    text: "Birlikte ne tasarlayalım?",
    choices: ["Uçan bir şehir", "Konuşan bir orman"],
    followUp: "Orada bir gün nasıl geçerdi?",
  },
  {
    id: "opening",
    category: "Hayal",
    text: "Bir hikâye nerede başlasın?",
    choices: ["Son vapurda", "Eski bir kitapçıda"],
    followUp: "İlk cümleyi sen yazsan ne olurdu?",
  },
  {
    id: "invention",
    category: "Hayal",
    text: "Hangi icat günlük hayatı kolaylaştırır?",
  },
  {
    id: "ending",
    category: "Hayal",
    text: "Bir kitaba yeni bir son yazsan ne değişirdi?",
  },

  {
    id: "mascot",
    category: "Tanışma",
    text: "Bu masanın maskotu hangi hayvan olsun?",
  },
  {
    id: "break",
    category: "Tanışma",
    text: "Kısa bir molada hangisi daha keyifli?",
    choices: ["Karalama yapmak", "Bulmaca çözmek"],
  },
  {
    id: "colour",
    category: "Tanışma",
    text: "Neşenin bir rengi olsa hangisi olurdu?",
  },
  {
    id: "talent",
    category: "Tanışma",
    text: "Bir anda hangi beceriyi kazanmak isterdin?",
    choices: ["Kâğıt katlama", "Gölge oyunu"],
  },
  {
    id: "club",
    category: "Tanışma",
    text: "Bir merak kulübü kursak ilk neyi araştıralım?",
  },

  {
    id: "credits",
    category: "Film ve dizi",
    text: "Bu sohbet bir dizi olsa adı ne olurdu?",
  },
  {
    id: "genre",
    category: "Film ve dizi",
    text: "Bir yağmur sahnesiyle hangi film başlasın?",
    choices: ["Komedi", "Gizem"],
  },
  {
    id: "silent",
    category: "Film ve dizi",
    text: "Sessiz bir filmde heyecanı nasıl gösterirdin?",
  },
  {
    id: "set",
    category: "Film ve dizi",
    text: "Bir film setinde hangi işi denemek isterdin?",
    choices: ["Dekor tasarımı", "Ses efektleri"],
  },
  {
    id: "episode",
    category: "Film ve dizi",
    text: "Bir bölüm boyunca kamera hangi nesneyi takip etsin?",
  },

  {
    id: "rhythm",
    category: "Müzik",
    text: "Bir ritim tutmak için hangi mutfak eşyalarını kullanırdın?",
  },
  {
    id: "rain",
    category: "Müzik",
    text: "Yağmur sesine hangisi eşlik etsin?",
    choices: ["Piyano", "Gitar"],
  },
  {
    id: "band",
    category: "Müzik",
    text: "Bir kedi orkestrasına ne ad verelim?",
  },
  {
    id: "tempo",
    category: "Müzik",
    text: "Bir yolculuk şarkısı nasıl başlasın?",
    choices: ["Hızlı bir ritimle", "Sakin bir melodiyle"],
  },
  {
    id: "instrument",
    category: "Müzik",
    text: "Yeni bir çalgı icat etsen nasıl bir ses çıkarırdı?",
  },

  {
    id: "ice",
    category: "Yemek",
    text: "Yeni bir dondurma çeşidine hangi iki tadı katardın?",
  },
  {
    id: "crust",
    category: "Yemek",
    text: "Pizza hamuru nasıl olsun?",
    choices: ["İnce ve çıtır", "Kalın ve yumuşak"],
  },
  {
    id: "soup",
    category: "Yemek",
    text: "Bir masal kahramanının çorbasına ne ad verirdin?",
  },
  {
    id: "picnic",
    category: "Yemek",
    text: "Piknik sepetine önce hangisini koyalım?",
    choices: ["Börek", "Meyve"],
  },
  {
    id: "shape",
    category: "Yemek",
    text: "Kurabiyelere alışılmadık bir şekil versen ne seçerdin?",
  },

  {
    id: "route",
    category: "Seyahat",
    text: "Manzaralı bir tren yolu nereden geçsin?",
    choices: ["Deniz kıyısından", "Dağların arasından"],
  },
  {
    id: "postcard",
    category: "Seyahat",
    text: "Hayalî bir adanın kartpostalına ne çizerdin?",
  },
  {
    id: "museum",
    category: "Seyahat",
    text: "Bir şehirde önce hangi müzeye gidelim?",
    choices: ["Oyuncak müzesi", "Uzay müzesi"],
  },
  {
    id: "balloon",
    category: "Seyahat",
    text: "Bir balondan aşağı bakınca ne görmek isterdin?",
  },
  {
    id: "map",
    category: "Seyahat",
    text: "Bir hazine haritasına hangi ilginç durakları eklerdin?",
  },

  {
    id: "clock",
    category: "İkilem",
    text: "Bir düğmeyle hangisini yapabilsen?",
    choices: ["Zamanı durdurmak", "Bir anı tekrar oynatmak"],
  },
  {
    id: "language",
    category: "İkilem",
    text: "Hangisinin dilini anlamak isterdin?",
    choices: ["Kuşların", "Ağaçların"],
  },
  {
    id: "home",
    category: "İkilem",
    text: "Bir geceyi nerede geçirirdin?",
    choices: ["Ağaç evde", "Deniz fenerinde"],
  },
  {
    id: "scale",
    category: "İkilem",
    text: "Bir saatliğine hangi boyutta olurdun?",
    choices: ["Bir karınca kadar", "Bir zürafa kadar"],
  },
  {
    id: "gift",
    category: "İkilem",
    text: "Hangi sihirli eşyayı seçerdin?",
    choices: ["Çizdiğini canlandıran kalem", "Her kapıyı açan anahtar"],
  },

  {
    id: "sock",
    category: "Gülmece",
    text: "Kayıp çoraplar gizlice nerede buluşuyor olabilir?",
  },
  {
    id: "duck",
    category: "Gülmece",
    text: "Bir ördek hava durumunu nasıl sunardı?",
  },
  {
    id: "robot",
    category: "Gülmece",
    text: "Bir robotun ilk şakası ne olurdu?",
  },
  {
    id: "shoe",
    category: "Gülmece",
    text: "Konuşan bir ayakkabı en çok neden yakınırdı?",
  },
  {
    id: "race",
    category: "Gülmece",
    text: "Bir salyangoz yarışında spiker nasıl heyecan yaratırdı?",
  },
];

export function nextPrompt(current: Prompt) {
  const position = prompts.findIndex((card) => card.id === current.id);
  return prompts[(position + 1) % prompts.length];
}
