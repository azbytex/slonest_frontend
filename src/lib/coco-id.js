// 80 COCO classes (index 0..79) mapped to warm, child-friendly Indonesian names.
// Note: YOLOv8n output tensor [1, 84, 8400] puts bbox in rows 0..3 and class i in row (4 + i).
// Row 4 (class 0: person) is intentionally skipped during scanning.
export const COCO_ID_LABELS = [
    'Orang', // 0 (skipped in scan)
    'Sepeda', // 1
    'Mobil', // 2
    'Motor', // 3
    'Pesawat', // 4
    'Bus', // 5
    'Kereta', // 6
    'Truk', // 7
    'Perahu', // 8
    'Lampu Lalu Lintas', // 9
    'Hidran Air', // 10
    'Rambu Jalan', // 11
    'Meteran Parkir', // 12
    'Bangku', // 13
    'Burung', // 14
    'Kucing', // 15
    'Anjing', // 16
    'Kuda', // 17
    'Domba', // 18
    'Sapi', // 19
    'Gajah', // 20
    'Beruang', // 21
    'Zebra', // 22
    'Jerapah', // 23
    'Tas Ransel', // 24
    'Payung', // 25
    'Tas Tangan', // 26
    'Dasi', // 27
    'Koper', // 28
    'Piring Terbang', // 29
    'Papan Ski', // 30
    'Papan Seluncur Salju', // 31
    'Bola', // 32
    'Layangan', // 33
    'Pemukul Kasti', // 34
    'Sarung Tangan Kasti', // 35
    'Skateboard', // 36
    'Papan Selancar', // 37
    'Raket Tenis', // 38
    'Botol', // 39
    'Gelas Kaki', // 40
    'Gelas', // 41
    'Garpu', // 42
    'Pisau', // 43
    'Sendok', // 44
    'Mangkuk', // 45
    'Pisang', // 46
    'Apel', // 47
    'Roti Lapis', // 48
    'Jeruk', // 49
    'Brokoli', // 50
    'Wortel', // 51
    'Roti Sosis', // 52
    'Pizza', // 53
    'Donat', // 54
    'Kue', // 55
    'Kursi', // 56
    'Sofa', // 57
    'Tanaman Pot', // 58
    'Tempat Tidur', // 59
    'Meja Makan', // 60
    'Toilet', // 61
    'Televisi', // 62
    'Laptop', // 63
    'Mouse', // 64
    'Remot TV', // 65
    'Keyboard', // 66
    'Ponsel', // 67
    'Microwave', // 68
    'Oven', // 69
    'Pemanggang Roti', // 70
    'Wastafel', // 71
    'Kulkas', // 72
    'Buku', // 73
    'Jam', // 74
    'Vas Bunga', // 75
    'Gunting', // 76
    'Boneka Beruang', // 77
    'Pengering Rambut', // 78
    'Sikat Gigi', // 79
];
export function cocoClassToIndonesian(classIndex) {
    if (classIndex < 0 || classIndex >= COCO_ID_LABELS.length) {
        return 'Benda Unik';
    }
    return COCO_ID_LABELS[classIndex];
}
