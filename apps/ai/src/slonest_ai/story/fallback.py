"""Bank cerita cadangan lokal: dipakai saat Ollama mati, lambat, atau mengembalikan kosong."""

from dataclasses import dataclass

from slonest_ai.story.prompt import QUESTION_PREFIX


@dataclass(frozen=True, slots=True)
class FallbackStory:
    story_text: str
    chat_question: str


_GENERIC = FallbackStory(
    story_text=(
        "Wah, kamu menemukan {name} di sekitarmu! Si kungkang jadi penasaran bagaimana bentuk "
        "dan rasanya kalau disentuh langsung dengan kedua tangan. Benda nyata ternyata menyimpan "
        "banyak cerita seru yang tidak ada di layar. Yuk tunjukkan temuan hebat ini ke Ibu!"
    ),
    chat_question="Bagian mana dari {name} ini yang menurutmu paling lucu atau unik?",
)

_BY_KEYWORD: dict[str, FallbackStory] = {
    "mainan": FallbackStory(
        story_text=(
            "Si kungkang menemukan sahabat bermainmu yang sudah menunggu dari tadi di sudut "
            "ruangan. {name} ini ternyata jauh lebih seru diajak berpetualang langsung daripada "
            "menonton video di layar. Yuk ajak dia menyapa Ibu sekarang!"
        ),
        chat_question="Kalau {name} ini bisa bicara, kira-kira dia mau ajak kita main apa?",
    ),
    "buku": FallbackStory(
        story_text=(
            "Halaman kertas dan warna nyata selalu siap menampung cerita baru dari imajinasimu. "
            "Si kungkang suka sekali melihat {name} yang menunggu dibuka tanpa perlu layar "
            "menyala. Yuk buka satu halaman bersama Ibu!"
        ),
        chat_question="Kalau kamu menggambar satu hal dari hari ini, gambar apa yang paling seru?",
    ),
    "gelas": FallbackStory(
        story_text=(
            "Di dekatmu ada {name} yang setia menemani waktu istirahat di rumah. Kata si "
            "kungkang, minum pelan-pelan bikin mata dan pikiran lebih segar setelah melihat "
            "layar. Yuk letakkan HP dan ceritakan harimu ke Ibu."
        ),
        chat_question="Minuman apa yang paling enak kita buat bareng hari ini?",
    ),
    "tanaman": FallbackStory(
        story_text=(
            "Daun hijau {name} ini memancarkan ketenangan alami untuk mata yang lelah. Si "
            "kungkang mengajakmu menyentuh daunnya pelan sambil menarik napas panjang tiga kali. "
            "Dunia nyata di sekitar rumah ternyata penuh warna indah ya!"
        ),
        chat_question="Menurutmu tanaman ini lebih suka disiram pagi atau sore hari?",
    ),
}


def pick_fallback(object_name: str) -> FallbackStory:
    lowered = object_name.lower()
    template = next(
        (story for keyword, story in _BY_KEYWORD.items() if keyword in lowered), _GENERIC
    )
    return FallbackStory(
        story_text=template.story_text.format(name=object_name),
        chat_question=template.chat_question.format(name=object_name),
    )


def fallback_text(object_name: str) -> str:
    story = pick_fallback(object_name)
    return f"{story.story_text}\n{QUESTION_PREFIX}{story.chat_question}"
