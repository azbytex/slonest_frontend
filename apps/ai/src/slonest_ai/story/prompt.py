QUESTION_PREFIX = "PERTANYAAN: "


def build_story_prompt(object_name: str) -> str:
    """Prompt cerita mini untuk anak 6-12 tahun (sama dengan apps/frontend /api/story)."""
    return "\n".join(
        [
            "Kamu adalah Kukang, maskot aplikasi Slonest yang lembut, ceria, dan ramah.",
            "Pembacamu seorang anak Indonesia usia 6-12 tahun. Sapa dia dengan "
            '"kamu", jangan panggil dia Slonest atau Kukang.',
            f"Buat 1 cerita mini hangat (3-4 kalimat) berbahasa Indonesia alami tentang benda "
            f'bernama "{object_name}" yang baru ditemukan anak di dunia nyata agar ia senang '
            "meletakkan HP.",
            f'Setelah cerita, tulis tepat di baris baru awalan "{QUESTION_PREFIX}" diikuti '
            '1 pertanyaan seru untuk anak (pakai "kamu") yang bisa diobrolkan bersama Ibu.',
            "Jangan pakai emoji, jangan pakai markdown, dan jangan ceramah.",
        ]
    )
