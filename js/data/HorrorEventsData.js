(function (global) {
    "use strict";

    const TLN = (global.TLN = global.TLN || {});

    // Scripted and dynamic room-specific horror events
    const ROOM_EVENTS = [
        // --- CHAPTER 1: THE AWAKENING ---
        {
            id: "ev_ch1_lr_phone",
            room: "living_room",
            minChapter: 1,
            oneTime: true,
            delayMs: 3200,
            type: "phone_ring",
            audio: "phoneRing",
            flickerRoom: "living_room",
            toast: "Telepon rumah berdering singkat di tengah keheningan..."
        },
        {
            id: "ev_ch1_hw_shadow",
            room: "hallway",
            minChapter: 1,
            oneTime: true,
            delayMs: 900,
            type: "shadow_crossing",
            shadowKind: "crossing",
            x: 24, y: 14, targetX: 30, targetY: 14,
            audio: "distantFootsteps",
            flickerRoom: "hallway"
        },
        {
            id: "ev_ch1_kt_knock",
            room: "kitchen",
            minChapter: 1,
            oneTime: true,
            delayMs: 1400,
            type: "object_drop",
            audio: "objectDrop",
            flickerRoom: "kitchen",
            toast: "Suara sesuatu terjatuh di sudut dapur..."
        },

        // --- CHAPTER 2: THE FORGOTTEN ---
        {
            id: "ev_ch2_hw_echo_first",
            room: "hallway",
            minChapter: 2,
            oneTime: true,
            delayMs: 700,
            type: "echo_appear",
            x: 28, y: 13.8,
            audio: "whisper",
            echoHint: "Bayangan pucat berdiri di ujung lorong, menatap ke arah Kamar Tidur...",
            flickerRoom: "hallway"
        },
        {
            id: "ev_ch2_ba_mirror",
            room: "bathroom",
            minChapter: 2,
            oneTime: true,
            delayMs: 1100,
            type: "mirror_distortion",
            x: 18.6, y: 2.1,
            audio: "jumpscareSoft",
            flickerRoom: "bathroom",
            toast: "Pantulan di cermin kamar mandi sempat bergerak tidak sesuai dirimu."
        },
        {
            id: "ev_ch2_br_whisper",
            room: "bedroom",
            minChapter: 2,
            oneTime: true,
            delayMs: 1200,
            type: "whisper_wardrobe",
            audio: "femaleWhisper",
            flickerRoom: "bedroom",
            toast: "Bisikan samar terdengar dari dalam lemari pakaian..."
        },

        // --- CHAPTER 3: THE PRESENCE ---
        {
            id: "ev_ch3_hollow_reveal",
            room: "hallway",
            minChapter: 3,
            oneTime: true,
            delayMs: 600,
            type: "hollow_reveal",
            flickerRoom: "hallway",
            audio: "monsterDetect",
            toast: "Sesuatu bergerak di lorong. Matikan senter atau cari tempat bersembunyi!"
        },
        {
            id: "ev_ch3_lr_tv_static",
            room: "living_room",
            minChapter: 3,
            oneTime: true,
            delayMs: 900,
            type: "tv_static",
            audio: "tvStatic",
            flickerRoom: "living_room"
        },

        // --- CHAPTER 4: THE TRUTH ---
        {
            id: "ev_ch4_br_echo_clue",
            room: "bedroom",
            minChapter: 4,
            oneTime: true,
            delayMs: 800,
            type: "echo_appear",
            x: 9.6, y: 3.4,
            audio: "femaleWhisper",
            echoHint: "Sosok Mara menatap bingkai foto keluarga sebelum memudar ke kegelapan...",
            flickerRoom: "bedroom"
        },
        {
            id: "ev_ch4_st_crates",
            room: "storage_room",
            minChapter: 4,
            oneTime: true,
            delayMs: 1000,
            type: "shadow_at_door",
            shadowKind: "crates",
            x: 32.5, y: 5.5,
            audio: "objectDrop",
            flickerRoom: "storage_room"
        },

        // --- CHAPTER 5: THE LAST NIGHT ---
        {
            id: "ev_ch5_st_confront",
            room: "storage_room",
            minChapter: 5,
            oneTime: true,
            delayMs: 900,
            type: "jumpscare_environmental",
            audio: "doorSlam",
            flickerRoom: "all",
            toast: "Seluruh lampu rumah bergetar hebat! Cepat keluar melalui Pintu Utama!"
        }
    ];

    // Repeatable ambient horror pool (controlled by strict cooldowns & chapter)
    const AMBIENT_POOL = [
        { id: "amb_footsteps", minChapter: 1, cooldownMs: 18000, kind: "phantom_footsteps" },
        { id: "amb_creak", minChapter: 1, cooldownMs: 14000, kind: "house_creak" },
        { id: "amb_flicker", minChapter: 1, cooldownMs: 16000, kind: "room_flicker" },
        { id: "amb_window_shadow", minChapter: 1, cooldownMs: 24000, kind: "shadow_window" },
        { id: "amb_whisper", minChapter: 2, cooldownMs: 22000, kind: "whisper" },
        { id: "amb_knock", minChapter: 2, cooldownMs: 26000, kind: "door_knock" },
        { id: "amb_wall_shadow", minChapter: 2, cooldownMs: 25000, kind: "shadow_wall" },
        { id: "amb_water_drip", minChapter: 1, cooldownMs: 17000, kind: "water_drip" },
        { id: "amb_tv_static", minChapter: 2, cooldownMs: 28000, kind: "tv_static" },
        { id: "amb_echo_glimpse", minChapter: 2, cooldownMs: 36000, kind: "echo_glimpse" },
        { id: "amb_door_shadow", minChapter: 3, cooldownMs: 28000, kind: "shadow_door" }
    ];

    // Echo narrative appearance points by chapter
    const ECHO_SPOTS = [
        { room: "hallway", x: 27, y: 13.8, minChapter: 2 },
        { room: "bedroom", x: 9.6, y: 3.5, minChapter: 2 },
        { room: "living_room", x: 5.2, y: 20.8, minChapter: 3 },
        { room: "storage_room", x: 29.6, y: 4.5, minChapter: 4 },
        { room: "hallway", x: 9.0, y: 13.8, minChapter: 5 }
    ];

    TLN.HorrorEventsData = {
        ROOM_EVENTS,
        AMBIENT_POOL,
        ECHO_SPOTS
    };
})(window);
