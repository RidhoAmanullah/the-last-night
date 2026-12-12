(function (global) {
    "use strict";

    const TLN = (global.TLN = global.TLN || {});

    // Daftar seluruh item yang dapat dikoleksi ke Inventory
    const ITEMS = {
        battery: {
            id: "battery",
            name: "Baterai AA",
            type: "consumable",
            icon: "icon-battery",
            stackable: true,
            description: "Baterai alkaline bekas, masih menyimpan cukup daya untuk mengisi senter (+45%).",
            useLabel: "PAKAI BATERAI"
        },
        medkit: {
            id: "medkit",
            name: "Kotak P3K",
            type: "consumable",
            icon: "icon-medkit",
            stackable: true,
            description: "Perban dan antiseptik lama untuk memulihkan kondisi tubuh (+40 HP).",
            useLabel: "GUNAKAN OBAT"
        },
        bathroom_key: {
            id: "bathroom_key",
            name: "Kunci Kamar Mandi",
            type: "key",
            icon: "icon-key",
            stackable: false,
            description: "Kunci kuningan berkarat dengan gantungan label bertuliskan 'KM'."
        },
        wardrobe_key: {
            id: "wardrobe_key",
            name: "Kunci Lemari Tua",
            type: "key",
            icon: "icon-key",
            stackable: false,
            description: "Kunci kecil berwarna gelap yang ditemukan di bak mandi. Cocok untuk lemari kamar tidur."
        },
        crowbar: {
            id: "crowbar",
            name: "Linggis Besi",
            type: "tool",
            icon: "icon-crowbar",
            stackable: false,
            description: "Linggis berat berkarat. Cukup kuat untuk mencongkel papan kayu yang dipaku."
        },
        main_door_key: {
            id: "main_door_key",
            name: "Kunci Pintu Utama",
            type: "key",
            icon: "icon-key-gold",
            stackable: false,
            description: "Kunci utama rumah keluarga Wijaya. Terasa dingin saat digenggam."
        },
        family_locket: {
            id: "family_locket",
            name: "Liontin Keluarga",
            type: "relic",
            icon: "icon-locket",
            stackable: false,
            description: "Liontin perak berisi foto pudar seorang anak perempuan bernama Sari."
        },
        ritual_talisman: {
            id: "ritual_talisman",
            name: "Segel Cermin",
            type: "relic",
            icon: "icon-talisman",
            stackable: false,
            description: "Kepingan ukiran kayu tua berinskripsi penutup bayangan. Benda ini berhubungan dengan cermin di gudang."
        },
        note_1: {
            id: "note_1",
            name: "Catatan #1: Kertas Tamu",
            type: "note",
            icon: "icon-note",
            stackable: false,
            noteTitle: "Sobekan Kertas di Meja Kopi",
            noteBody:
                "\"Jika kau terbangun di rumah ini setelah tengah malam, JANGAN matikan sentermu terlalu lama.\n\n" +
                "Semua pintu dikunci dari dalam. Aku menjatuhkan kunci kamar mandi di dapur sebelum listrik padam.\n\n" +
                "Jangan menatap bayangan di lorong terlalu lama... jam tua itu sudah berhenti sejak malam terakhir.\""
        },
        note_2: {
            id: "note_2",
            name: "Catatan #2: Memo Dapur",
            type: "note",
            icon: "icon-note",
            stackable: false,
            noteTitle: "Memo di Meja Makan",
            noteBody:
                "\"Kunci kamar mandi kusimpan di dekat kulkas agar tidak diambil olehnya.\n\n" +
                "Gudang atas dikunci gembok 4 angka. Pemilik rumah selalu menggabungkan:\n" +
                "1) Angka tempat Jam Lorong berhenti\n" +
                "2) Angka yang tertulis di Cermin Kamar Mandi\n" +
                "3) Jumlah bayangan dalam Buku Harian Kamar Tidur\n" +
                "4) Tanggal merah di Kalender dalam Lemari.\""
        },
        note_3: {
            id: "note_3",
            name: "Catatan #3: Harian Sari",
            type: "note",
            icon: "icon-note",
            stackable: false,
            noteTitle: "Buku Harian Sari (1998)",
            noteBody:
                "\"Halaman terakhir:\n" +
                "Ayah mengunci semua jendela lagi. Katanya di luar badai tidak akan pernah berhenti.\n\n" +
                "Tapi aku melihat 2 bayangan hitam berdiri di balik tirai setiap pukul empat pagi. " +
                "Hanya itu angka yang selalu kuingat: DUA (2).\""
        },
        note_4: {
            id: "note_4",
            name: "Catatan #4: Sobekan Kalender",
            type: "note",
            icon: "icon-note",
            stackable: false,
            noteTitle: "Sobekan Kalender Oktober 1998",
            noteBody:
                "\"Sebagian besar tanggal dirobek dengan kasar.\n" +
                "Hanya satu tanggal yang dilingkari tinta merah pekat:\n\n" +
                "TANGGAL 9.\n\n" +
                "Di baliknya tertulis: 'Gudang tidak boleh dibuka sebelum kutukan cermin dihentikan.'\""
        },
        note_5: {
            id: "note_5",
            name: "Catatan #5: Pengakuan Ayah",
            type: "note",
            icon: "icon-note",
            stackable: false,
            noteTitle: "Surat Pengakuan di Gudang",
            noteBody:
                "\"Maafkan aku, Sari. Cermin di gudang ini bukan sekadar kaca — ia menampung kesedihan dan amarah rumah ini.\n\n" +
                "Siapa pun yang menemukan Liontin Keluarga dan Segel Cermin, dekatkan keduanya pada cermin berkerudung kain ini sebelum keluar dari rumah, atau malam ini tidak akan pernah berakhir.\""
        }
    };

    // Pintu interaktif di setiap celah pintu rumah
    const DOORS = [
        {
            id: "door_living_hall",
            label: "Pintu Lorong",
            x: 8, y: 16, w: 2, h: 2,
            orientation: "top",
            locked: false,
            isOpen: false
        },
        {
            id: "door_kitchen_hall",
            label: "Pintu Dapur",
            x: 22, y: 16, w: 2, h: 2,
            orientation: "top",
            locked: false,
            isOpen: false
        },
        {
            id: "door_bedroom",
            label: "Pintu Kamar Tidur",
            x: 7, y: 10, w: 2, h: 2,
            orientation: "top",
            locked: false,
            isOpen: false
        },
        {
            id: "door_bathroom",
            label: "Pintu Kamar Mandi",
            x: 18, y: 10, w: 2, h: 2,
            orientation: "top",
            locked: true,
            lockType: "key",
            requiredItem: "bathroom_key",
            lockedMsg: "Pintu Kamar Mandi terkunci. Sepertinya membutuhkan Kunci Kamar Mandi.",
            unlockMsg: "Kamu menggunakan Kunci Kamar Mandi. Kunci berputar dengan bunyi berderit.",
            isOpen: false
        },
        {
            id: "door_storage",
            label: "Pintu Gudang",
            x: 29, y: 10, w: 2, h: 2,
            orientation: "top",
            locked: true,
            lockType: "keypad",
            code: "4729",
            lockedMsg: "Pintu Gudang terkunci gembok angka 4-digit.",
            unlockMsg: "Klik! Gembok 4-digit terbuka.",
            isOpen: false
        }
    ];

    // Titik interaksi objek di dalam 6 ruangan (posisi dalam satuan tile)
    const INTERACTABLES = [
        // --- LIVING ROOM ---
        {
            id: "int_lr_table",
            label: "Meja Kopi",
            x: 8.5, y: 23.7, radius: 56,
            oneTime: true,
            giveItem: "note_1",
            message: "Di atas meja kopi berdebu terdapat selembar kertas tamu. Kamu mengambil Catatan #1."
        },
        {
            id: "int_lr_cabinet",
            label: "Lemari Ruang Tamu",
            x: 4, y: 18.8, radius: 54,
            oneTime: true,
            giveItem: "battery",
            message: "Kamu membuka laci lemari tua dan menemukan Baterai AA cadangan!"
        },
        {
            id: "int_lr_tv",
            label: "TV Tua",
            x: 8.5, y: 26.6, radius: 54,
            oneTime: false,
            message: "Layar TV memancarkan statis abu-abu yang dingin. Tidak ada siaran... hanya suara desis pelan."
        },
        {
            id: "int_lr_phone",
            label: "Telepon Rumah",
            x: 13.7, y: 18.7, radius: 52,
            oneTime: false,
            message: "Gagang telepon terasa dingin. Kabelnya terputus di balik meja — tidak ada nada sambung, hanya dengung statis."
        },
        {
            id: "int_front_door",
            label: "Pintu Utama Rumah",
            x: 9, y: 30, radius: 56,
            type: "front_exit"
        },

        // --- HALLWAY ---
        {
            id: "int_hw_clock",
            label: "Jam Tua",
            x: 15.5, y: 12.8, radius: 52,
            oneTime: false,
            flag: "clue_clock",
            message: "Jarum jam kakek ini membeku dan tergores tepat pada angka ROMAWI IV (4). Pendulumnya dingin seperti es."
        },

        // --- KITCHEN ---
        {
            id: "int_kt_dining",
            label: "Meja Makan",
            x: 28.2, y: 24.5, radius: 58,
            oneTime: true,
            giveItem: "note_2",
            message: "Kamu menemukan memo tua terselip di bawah piring retak (Catatan #2)."
        },
        {
            id: "int_kt_fridge",
            label: "Kulkas Berkarat",
            x: 28.6, y: 19, radius: 52,
            oneTime: true,
            giveItem: "bathroom_key",
            message: "Di balik rak kulkas yang mati dan berbau apak, kamu menemukan Kunci Kamar Mandi!"
        },
        {
            id: "int_kt_pantry",
            label: "Lemari Pantry",
            x: 34.2, y: 28, radius: 58,
            oneTime: true,
            giveItem: "medkit",
            message: "Kamu memeriksa lemari pantry dapur dan menemukan Kotak P3K."
        },

        // --- BATHROOM ---
        {
            id: "int_ba_mirror",
            label: "Cermin Retak",
            x: 18.6, y: 2.3, radius: 54,
            oneTime: false,
            flag: "clue_mirror",
            message: "Di permukaan cermin retak itu ada bekas embun membentuk angka besar: 7."
        },
        {
            id: "int_ba_tub",
            label: "Bak Mandi",
            x: 16, y: 3.6, radius: 56,
            oneTime: true,
            giveItem: "wardrobe_key",
            message: "Di dasar bak mandi yang mengering, dekat saluran air, kamu menemukan Kunci Lemari Tua!"
        },
        {
            id: "int_ba_cabinet",
            label: "Kabinet Kamar Mandi",
            x: 22.6, y: 7.8, radius: 52,
            oneTime: true,
            giveItem: "battery",
            message: "Di dalam kabinet kamar mandi terdapat Baterai AA cadangan."
        },

        // --- BEDROOM ---
        {
            id: "int_br_desk",
            label: "Meja Tulis",
            x: 12, y: 7.2, radius: 56,
            oneTime: true,
            giveItem: "note_3",
            flag: "clue_diary",
            message: "Kamu membaca buku harian terbuka di meja tulis (Catatan #3). Tertulis jelas angka: 2."
        },
        {
            id: "int_br_nightstand",
            label: "Laci Lampu Tidur",
            x: 5.7, y: 2.6, radius: 52,
            oneTime: true,
            giveItem: "medkit",
            message: "Di laci meja tidur kamu menemukan Kotak P3K."
        },
        {
            id: "int_br_photo",
            label: "Foto Keluarga",
            x: 9.6, y: 2.0, radius: 52,
            oneTime: false,
            message: "Bingkai foto keluarga Wijaya yang pudar: ayah, ibu, dan Sari berdiri di depan cermin tua."
        },
        {
            id: "int_br_wardrobe",
            label: "Lemari Pakaian",
            x: 11.5, y: 2.8, radius: 56,
            oneTime: true,
            type: "locked_container",
            requiredItem: "wardrobe_key",
            lockedMessage: "Lemari pakaian ini terkunci rapat. Kamu membutuhkan Kunci Lemari Tua.",
            rewardItems: ["note_4", "family_locket", "battery"],
            flag: "wardrobe_opened",
            message: "Kamu membuka lemari dengan Kunci Lemari Tua! Di dalamnya ada Catatan #4 (Tanggal 9), Liontin Keluarga, dan Baterai AA!"
        },

        // --- STORAGE ROOM ---
        {
            id: "int_st_crates",
            label: "Peti Kayu Gudang",
            x: 33.9, y: 7.5, radius: 56,
            oneTime: true,
            giveItem: "crowbar",
            message: "Di samping peti kayu berdebu, kamu menemukan Linggis Besi yang kokoh!"
        },
        {
            id: "int_st_shelf",
            label: "Rak Penyimpanan",
            x: 33.2, y: 2.8, radius: 56,
            oneTime: true,
            giveItem: "main_door_key",
            message: "Di kotak kaleng atas rak, kamu menemukan Kunci Pintu Utama rumah ini!"
        },
        {
            id: "int_st_boxes",
            label: "Tumpukan Kardus",
            x: 26.3, y: 7.2, radius: 56,
            oneTime: true,
            giveItems: ["note_5", "ritual_talisman"],
            message: "Di balik kardus tua, terselip Surat Pengakuan (Catatan #5) dan sebuah Segel Cermin!"
        },
        {
            id: "int_st_mirror",
            label: "Cermin Berkerudung",
            x: 29.6, y: 2.9, radius: 56,
            type: "ritual_mirror"
        }
    ];

    TLN.StoryData = {
        ITEMS,
        DOORS,
        INTERACTABLES
    };
})(window);
