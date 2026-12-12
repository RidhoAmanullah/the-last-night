(function (global) {
    "use strict";

    const TLN = (global.TLN = global.TLN || {});

    const CHAPTERS = {
        1: {
            id: 1,
            name: "THE AWAKENING",
            hollowActive: false,
            aggressiveLevel: 0,
            ambientIntervalMs: 14000,
            patrolZones: []
        },
        2: {
            id: 2,
            name: "THE FORGOTTEN",
            hollowActive: false,
            aggressiveLevel: 1,
            ambientIntervalMs: 11500,
            patrolZones: []
        },
        3: {
            id: 3,
            name: "THE PRESENCE",
            hollowActive: true,
            aggressiveLevel: 2,
            ambientIntervalMs: 9500,
            patrolZones: ["hallway", "living_room", "kitchen"]
        },
        4: {
            id: 4,
            name: "THE TRUTH",
            hollowActive: true,
            aggressiveLevel: 3,
            ambientIntervalMs: 8000,
            patrolZones: ["hallway", "living_room", "kitchen", "bedroom", "storage_room"]
        },
        5: {
            id: 5,
            name: "THE LAST NIGHT",
            hollowActive: true,
            aggressiveLevel: 4,
            ambientIntervalMs: 6500,
            patrolZones: ["hallway", "living_room", "kitchen", "bedroom", "storage_room", "bathroom"]
        }
    };

    const HOLLOW = {
        patrolSpeed: 64,
        investigateSpeed: 84,
        chaseSpeed: 126,
        searchSpeed: 74,
        returnSpeed: 76,
        stunnedSpeed: 0,

        visionRange: 205,
        visionFovDeg: 115,
        flashlightBonusRange: 60,
        detectBuildRate: 1.45,     // detects in ~0.7s direct sight
        detectDecayRate: 0.75,

        hearingMultiplier: 1.0,
        attackRange: 34,
        attackDamage: 34,
        attackCooldownMs: 1800,

        searchDurationMs: 6500,
        investigatePauseMs: 2200,
        idlePauseMinMs: 1400,
        idlePauseMaxMs: 3000,

        // Flashlight vs The Hollow
        flashlightStunRange: 175,
        flashlightStunHalfAngleDeg: 28,
        flashlightExposureToStun: 0.55, // seconds of direct beam
        stunDurationMs: 2200,
        stunImmuneDurationMs: 4200
    };

    // Walkable patrol waypoints in tile coordinates
    const PATROL_WAYPOINTS = {
        hallway: [
            { x: 4.5, y: 14.2 },
            { x: 10.5, y: 14.2 },
            { x: 16.5, y: 14.2 },
            { x: 23.0, y: 14.2 },
            { x: 30.5, y: 14.2 }
        ],
        living_room: [
            { x: 8.5, y: 19.5 },
            { x: 11.8, y: 23.8 },
            { x: 5.5, y: 24.5 },
            { x: 11.2, y: 27.6 }
        ],
        kitchen: [
            { x: 22.5, y: 20.5 },
            { x: 24.5, y: 25.0 },
            { x: 31.5, y: 21.5 },
            { x: 31.2, y: 27.0 }
        ],
        bedroom: [
            { x: 7.5, y: 8.2 },
            { x: 7.8, y: 5.4 }
        ],
        bathroom: [
            { x: 18.5, y: 8.2 },
            { x: 19.5, y: 5.2 }
        ],
        storage_room: [
            { x: 29.5, y: 8.2 },
            { x: 31.2, y: 5.0 }
        ]
    };

    // Safe hiding spots (tile coordinates)
    const HIDING_SPOTS = [
        {
            id: "hide_br_bed",
            label: "Kolong Tempat Tidur",
            room: "bedroom",
            x: 3.8,
            y: 4.8,
            exitX: 4.6,
            exitY: 5.2,
            radius: 46,
            requireFlag: null
        },
        {
            id: "hide_br_wardrobe",
            label: "Lemari Pakaian",
            room: "bedroom",
            x: 11.5,
            y: 3.7,
            exitX: 11.5,
            exitY: 4.3,
            radius: 46,
            requireFlag: "wardrobe_opened"
        },
        {
            id: "hide_lr_corner",
            label: "Sudut Gelap Ruang Tamu",
            room: "living_room",
            x: 3.4,
            y: 25.2,
            exitX: 4.2,
            exitY: 25.2,
            radius: 44,
            requireFlag: null
        },
        {
            id: "hide_kt_corner",
            label: "Kolong Meja Dapur",
            room: "kitchen",
            x: 19.2,
            y: 28.0,
            exitX: 19.8,
            exitY: 27.2,
            radius: 44,
            requireFlag: null
        },
        {
            id: "hide_st_crates",
            label: "Balik Rak Gudang",
            room: "storage_room",
            x: 26.6,
            y: 4.0,
            exitX: 27.5,
            exitY: 4.6,
            radius: 44,
            requireFlag: null
        }
    ];

    function computeChapter(inventory) {
        if (!inventory) return 1;
        const has = (id) => inventory.hasItem(id);
        const flag = (f) => inventory.getFlag(f);

        if (flag("mirror_purified") || (has("crowbar") && has("main_door_key")) || has("ritual_talisman")) {
            return 5;
        }
        if (has("family_locket") || has("note_4") || has("crowbar") || has("main_door_key")) {
            return 4;
        }
        if (flag("wardrobe_opened") || has("wardrobe_key") || has("note_3") || flag("clue_diary")) {
            return 3;
        }
        if (has("bathroom_key") || flag("door_bathroom_unlocked") || flag("clue_mirror") || has("note_2")) {
            return 2;
        }
        return 1;
    }

    TLN.MonsterConfig = {
        CHAPTERS,
        HOLLOW,
        PATROL_WAYPOINTS,
        HIDING_SPOTS,
        computeChapter
    };
})(window);
