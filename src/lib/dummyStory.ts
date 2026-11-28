export interface DummyDetectedStory {
  objectName: string;
  storyText: string;
  chatQuestion: string;
}

const STORY_BANK: Record<string, DummyDetectedStory> = {
  Mainan: {
    objectName: 'Mainan Kesayangan',
    storyText:
      'Si kungkang menemukan sahabat bermainmu yang sudah menunggu dari tadi di sudut ruangan. Mainan ini ternyata jauh lebih seru diajak berpetualang langsung daripada menonton video di layar. Yuk ajak mainanmu menyapa Ibu sekarang!',
    chatQuestion: 'Kalau mainan ini bisa bicara hari ini, kira-kira dia mau ajak kita main apa?',
  },
  'Makanan / Minuman': {
    objectName: 'Camilan & Minuman Segar',
    storyText:
      'Di dekatmu ada hidangan hangat yang siap mengisi energi setelah mata beristirahat dari layar. Kata si kungkang, menikmati rasa dan aroma aslinya pelan-pelan bikin hati jadi lebih tenang. Yuk nikmati sambil mengobrol santai bersama Ibu.',
    chatQuestion: 'Rasa apa yang paling bikin kamu senyum kalau dimakan bareng Ibu sore ini?',
  },
  'Benda Lucu': {
    objectName: 'Benda Unik di Rumah',
    storyText:
      'Wah, kamu punya mata yang jeli sekali sampai bisa menemukan benda unik ini di sekitarmu! Si kungkang jadi penasaran bagaimana bentuk dan tekstur aslinya kalau disentuh dengan kedua tangan. Sekarang waktunya tunjukkan temuan hebat ini ke Ibu.',
    chatQuestion: 'Bagian mana dari benda ini yang menurutmu paling lucu atau aneh?',
  },
  'Buku / Alat Tulis': {
    objectName: 'Buku & Alat Gambar',
    storyText:
      'Halaman kertas dan warna nyata selalu siap menampung cerita baru dari imajinasimu sendiri. Si kungkang suka sekali melihat coretan tangan yang lahir tanpa perlu layar menyala. Yuk buka satu halaman bersama Ibu!',
    chatQuestion: 'Kalau kamu mau menggambar satu hal dari hari ini, gambar apa yang paling seru?',
  },
};

const AUTO_DUMMY_OBJECTS = [
  {
    objectName: 'Gelas Hangat',
    storyText:
      'Di meja makan ada gelas hangat yang setia menemani waktu istirahat sore di rumah. Kata si kungkang, minum air pelan-pelan bikin mata dan pikiran jauh lebih segar setelah melihat layar. Yuk letakkan HP dan ceritakan harimu ke Ibu.',
    chatQuestion: 'Minuman hangat atau dingin apa yang paling enak kita buat bareng hari ini?',
  },
  {
    objectName: 'Boneka Kungkang',
    storyText:
      'Sahabat lembutmu ini dari tadi duduk tenang menunggu giliran diajak bermain di dunia nyata. Memeluk benda yang empuk membantu tubuh merasa aman dan rileks. Si kungkang bangga sekali kamu sudah siap beristirahat dari layar!',
    chatQuestion: 'Kira-kira boneka ini paling suka diajak jalan-jalan ke mana di dalam rumah?',
  },
  {
    objectName: 'Tanaman Hijau',
    storyText:
      'Daun hijau yang segar ini memancarkan ketenangan alami yang langsung memanjakan mata lelahmu. Si kungkang mengajakmu menyentuh daunnya pelan sambil menarik napas panjang tiga kali. Ternyata dunia nyata di sekitar rumah penuh warna indah ya!',
    chatQuestion: 'Menurutmu tanaman ini lebih suka disiram pagi-pagi atau sore hari?',
  },
];

export function buildDummyStoryForCategory(categoryOrName: string): DummyDetectedStory {
  if (STORY_BANK[categoryOrName]) {
    return STORY_BANK[categoryOrName];
  }
  const cleanName = categoryOrName.trim() || 'Benda Pilihanmu';
  return {
    objectName: cleanName,
    storyText: `${cleanName} berhasil tertangkap kamera dan berubah menjadi bintang cerita kecil hari ini. Si kungkang senang sekali melihat kamu berani berhenti menonton dan menjelajah benda nyata di rumah. Yuk ceritakan kisah ${cleanName.toLowerCase()} ini langsung ke Ibu!`,
    chatQuestion: `Apa satu hal menarik tentang ${cleanName.toLowerCase()} yang pengin kamu ceritakan ke Ibu?`,
  };
}

export function simulateDummyCameraDetection(attemptIndex: number): {
  confident: boolean;
  story: DummyDetectedStory;
} {
  // Simulate confident detection by default, or fallback if user triggers retry/ambiguous
  const pick = AUTO_DUMMY_OBJECTS[attemptIndex % AUTO_DUMMY_OBJECTS.length];
  return {
    confident: attemptIndex % 3 !== 2,
    story: pick,
  };
}

