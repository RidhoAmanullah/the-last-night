(function (global) {
    "use strict";

    const TLN = (global.TLN = global.TLN || {});

    const TILE_SIZE = 32;
    const MAP_COLS = 38;
    const MAP_ROWS = 32;

    // Tile codes untuk layer lantai & dinding
    const TILES = {
        VOID: 0,
        FLOOR_WOOD_LIVING: 1,
        FLOOR_WOOD_HALL: 2,
        FLOOR_WOOD_BED: 3,
        FLOOR_TILE_KITCHEN: 4,
        FLOOR_TILE_BATH: 5,
        FLOOR_WOOD_STORAGE: 6,
        WALL_TOP: 10,       // Bagian atas dinding (cornice/cap)
        WALL_FACE: 11,      // Muka dinding vertikal (wallpaper + wainscoting)
        WALL_SIDE: 12,      // Dinding samping / pembatas tipis
        DOOR_THRESHOLD: 13  // Ambang pintu kayu
    };

    // Definisi 6 ruangan utama (koordinat interior lantai, inklusif)
    const ROOMS = [
        {
            id: "living_room",
            name: "LIVING ROOM",
            floorTile: TILES.FLOOR_WOOD_LIVING,
            x1: 2, y1: 18, x2: 15, y2: 29,
            wallpaperTint: 0x2c242b,
            ambientAlpha: 0.35
        },
        {
            id: "kitchen",
            name: "KITCHEN",
            floorTile: TILES.FLOOR_TILE_KITCHEN,
            x1: 17, y1: 18, x2: 35, y2: 29,
            wallpaperTint: 0x252d2a,
            ambientAlpha: 0.38
        },
        {
            id: "hallway",
            name: "HALLWAY",
            floorTile: TILES.FLOOR_WOOD_HALL,
            x1: 2, y1: 12, x2: 35, y2: 15,
            wallpaperTint: 0x2a2224,
            ambientAlpha: 0.48
        },
        {
            id: "bedroom",
            name: "BEDROOM",
            floorTile: TILES.FLOOR_WOOD_BED,
            x1: 2, y1: 2, x2: 13, y2: 9,
            wallpaperTint: 0x262534,
            ambientAlpha: 0.42
        },
        {
            id: "bathroom",
            name: "BATHROOM",
            floorTile: TILES.FLOOR_TILE_BATH,
            x1: 15, y1: 2, x2: 23, y2: 9,
            wallpaperTint: 0x222c33,
            ambientAlpha: 0.40
        },
        {
            id: "storage_room",
            name: "STORAGE ROOM",
            floorTile: TILES.FLOOR_WOOD_STORAGE,
            x1: 25, y1: 2, x2: 35, y2: 9,
            wallpaperTint: 0x24201c,
            ambientAlpha: 0.56
        }
    ];

    // Daftar celah pintu yang menghubungkan antarruangan (lebar 2 tile = 64px)
    const DOORWAYS = [
        // Hallway <-> Bedroom
        { x1: 7, y1: 10, x2: 8, y2: 11, orientation: "vertical", floorTile: TILES.FLOOR_WOOD_HALL },
        // Hallway <-> Bathroom
        { x1: 18, y1: 10, x2: 19, y2: 11, orientation: "vertical", floorTile: TILES.FLOOR_WOOD_HALL },
        // Hallway <-> Storage Room
        { x1: 29, y1: 10, x2: 30, y2: 11, orientation: "vertical", floorTile: TILES.FLOOR_WOOD_HALL },
        // Hallway <-> Living Room
        { x1: 8, y1: 16, x2: 9, y2: 17, orientation: "vertical", floorTile: TILES.FLOOR_WOOD_LIVING },
        // Hallway <-> Kitchen
        { x1: 22, y1: 16, x2: 23, y2: 17, orientation: "vertical", floorTile: TILES.FLOOR_TILE_KITCHEN },
        // Living Room <-> Kitchen
        { x1: 16, y1: 22, x2: 16, y2: 23, orientation: "horizontal", floorTile: TILES.FLOOR_WOOD_LIVING }
    ];

    // Dekorasi lantai (tidak memiliki collision fisik)
    const FLOOR_DECORS = [
        // Living room faded rug
        { type: "rug_living", x: 5.5, y: 21, w: 6, h: 5 },
        // Hallway long runner carpet
        { type: "rug_hall", x: 4, y: 13, w: 29, h: 2 },
        // Bedroom rug
        { type: "rug_bed", x: 6, y: 4.5, w: 4, h: 3 },
        // Bathroom mat & horror stain
        { type: "bath_mat", x: 18, y: 3.3, w: 1.5, h: 1 },
        { type: "bath_horror_stain", x: 16.8, y: 4.5, w: 1.4, h: 1.2 },
        // Storage cobwebs / cracks
        { type: "floor_stain", x: 28, y: 5, w: 2, h: 2 },
        { type: "floor_stain", x: 12, y: 27, w: 1.5, h: 1.5 },
        { type: "floor_crack", x: 20, y: 22, w: 1, h: 1 },
        { type: "floor_crack", x: 9, y: 14, w: 1, h: 1 }
    ];

    // Jendela & dekorasi dinding (posisi dalam satuan tile)
    const WALL_DECORS = [
        // Living room windows, wall clock, & front door
        { type: "window_side_left", x: 1, y: 20, h: 2, moonlight: true },
        { type: "window_side_left", x: 1, y: 26, h: 2, moonlight: true },
        { type: "wall_clock", x: 11.1, y: 17.1 },
        { type: "front_door_boarded", x: 8, y: 30, w: 2 },
        // Hallway side windows & wall lamps + old paintings
        { type: "window_side_left", x: 1, y: 13, h: 2, moonlight: true },
        { type: "window_side_right", x: 36, y: 13, h: 2, moonlight: true },
        { type: "wall_lamp", x: 5.2, y: 11.15 },
        { type: "wall_lamp", x: 14.2, y: 11.15 },
        { type: "wall_lamp", x: 24.2, y: 11.15 },
        { type: "wall_lamp", x: 33.2, y: 11.15 },
        { type: "painting", x: 11, y: 11.1 },
        { type: "painting", x: 26, y: 11.1 },
        // Bedroom exterior window & family photo (top wall)
        { type: "window_top", x: 7, y: 1.05, w: 2, moonlight: true },
        { type: "family_photo", x: 9.2, y: 1.1 },
        // Bathroom small frosted window + cracked mirror above sink
        { type: "window_top_small", x: 21, y: 1.08, w: 1, moonlight: true },
        { type: "mirror_cracked", x: 18.1, y: 1.08 },
        // Storage room boarded window
        { type: "window_top_boarded", x: 30, y: 1.05, w: 2 },
        // Kitchen exterior window (right wall)
        { type: "window_side_right", x: 36, y: 22, h: 2, moonlight: true },
        // Door frames for interior doorways (full 2-tile wall height)
        { type: "door_frame_top", x: 7, y: 10 },
        { type: "door_frame_top", x: 18, y: 10 },
        { type: "door_frame_top", x: 29, y: 10 },
        { type: "door_frame_top", x: 8, y: 16 },
        { type: "door_frame_top", x: 22, y: 16 },
        { type: "door_frame_side", x: 16, y: 22 }
    ];

    // Furnitur dan objek fisik (satuan tile; collider menggunakan proporsi bawah objek untuk depth 2.5D)
    const FURNITURE = [
        // --- LIVING ROOM (x: 2..15, y: 18..29) ---
        { id: "lr_cabinet", type: "cabinet_tall", room: "living_room", x: 3, y: 18, w: 2, h: 1.3, colPadTop: 0.45 },
        { id: "lr_sidetable", type: "side_table_lamp", room: "living_room", x: 13, y: 18, w: 1.4, h: 1.1, colPadTop: 0.35, lightColor: 0xffb366, lightRadius: 85 },
        { id: "lr_sofa", type: "sofa_old", room: "living_room", x: 7, y: 21, w: 3, h: 1.25, colPadTop: 0.35 },
        { id: "lr_table", type: "coffee_table", room: "living_room", x: 7.5, y: 23.2, w: 2, h: 1, colPadTop: 0.35 },
        { id: "lr_tv", type: "tv_old", room: "living_room", x: 7.5, y: 26, w: 2, h: 1.15, colPadTop: 0.35, lightColor: 0x7da7d9, lightRadius: 65 },
        { id: "lr_armchair", type: "armchair", room: "living_room", x: 3, y: 27, w: 1.2, h: 1.2, colPadTop: 0.35 },
        { id: "lr_plant", type: "dead_plant", room: "living_room", x: 14, y: 28, w: 1, h: 1.2, colPadTop: 0.45 },

        // --- HALLWAY (x: 2..35, y: 12..15) ---
        { id: "hw_table1", type: "hall_table", room: "hallway", x: 3, y: 12, w: 1.5, h: 1, colPadTop: 0.4 },
        { id: "hw_clock", type: "grandfather_clock", room: "hallway", x: 15, y: 12, w: 1, h: 1.4, colPadTop: 0.5 },
        { id: "hw_table2", type: "hall_table", room: "hallway", x: 34, y: 12, w: 1.5, h: 1, colPadTop: 0.4 },

        // --- BEDROOM (x: 2..13, y: 2..9) ---
        { id: "br_bed", type: "bed_old", room: "bedroom", x: 3, y: 2, w: 2, h: 2.3, colPadTop: 0.25 },
        { id: "br_nightstand", type: "nightstand_lamp", room: "bedroom", x: 5.2, y: 2, w: 1, h: 1.1, colPadTop: 0.35, lightColor: 0xffaa55, lightRadius: 90 },
        { id: "br_wardrobe", type: "wardrobe", room: "bedroom", x: 10.5, y: 2, w: 2, h: 1.4, colPadTop: 0.45 },
        { id: "br_desk", type: "desk_messy", room: "bedroom", x: 11, y: 6.5, w: 2, h: 1.2, colPadTop: 0.35 },
        { id: "br_chair", type: "wooden_chair", room: "bedroom", x: 10, y: 6.8, w: 0.9, h: 1, colPadTop: 0.35 },
        { id: "br_clutter", type: "clutter_pile", room: "bedroom", x: 3, y: 7.5, w: 1.5, h: 1, colPadTop: 0.3 },

        // --- BATHROOM (x: 15..23, y: 2..9) ---
        { id: "ba_tub", type: "bathtub", room: "bathroom", x: 15.2, y: 2.2, w: 1.5, h: 2.6, colPadTop: 0.2 },
        { id: "ba_sink", type: "bath_sink", room: "bathroom", x: 18, y: 2, w: 1.2, h: 1.1, colPadTop: 0.35 },
        { id: "ba_toilet", type: "toilet", room: "bathroom", x: 22, y: 2, w: 1, h: 1.2, colPadTop: 0.35 },
        { id: "ba_cabinet", type: "bath_cabinet", room: "bathroom", x: 22, y: 7.2, w: 1.2, h: 1.1, colPadTop: 0.4 },

        // --- STORAGE ROOM (x: 25..35, y: 2..9) ---
        { id: "st_shelf1", type: "storage_shelf", room: "storage_room", x: 25.5, y: 2, w: 2.2, h: 1.3, colPadTop: 0.4 },
        { id: "st_shelf2", type: "storage_shelf", room: "storage_room", x: 32, y: 2, w: 2.5, h: 1.3, colPadTop: 0.4 },
        { id: "st_boxes1", type: "cardboard_boxes", room: "storage_room", x: 25.5, y: 6.5, w: 1.6, h: 1.3, colPadTop: 0.35 },
        { id: "st_boxes2", type: "wooden_crates", room: "storage_room", x: 33, y: 6.8, w: 1.8, h: 1.4, colPadTop: 0.35 },
        { id: "st_oldmirror", type: "covered_junk", room: "storage_room", x: 29, y: 2.2, w: 1.3, h: 1.3, colPadTop: 0.4 },
        { id: "st_boxes3", type: "cardboard_boxes", room: "storage_room", x: 34, y: 4.5, w: 1.2, h: 1.2, colPadTop: 0.35 },

        // --- KITCHEN (x: 17..35, y: 18..29) ---
        { id: "kt_counter1", type: "kitchen_counter", room: "kitchen", x: 17.5, y: 18, w: 2.6, h: 1.2, colPadTop: 0.35 },
        { id: "kt_stove", type: "kitchen_stove", room: "kitchen", x: 20.1, y: 18, w: 1.2, h: 1.2, colPadTop: 0.35 },
        { id: "kt_counter2", type: "kitchen_sink_counter", room: "kitchen", x: 24.8, y: 18, w: 2.6, h: 1.2, colPadTop: 0.35 },
        { id: "kt_fridge", type: "fridge_old", room: "kitchen", x: 28, y: 18, w: 1.3, h: 1.5, colPadTop: 0.45 },
        { id: "kt_dishrack", type: "dish_rack_cabinet", room: "kitchen", x: 31.5, y: 18, w: 2.5, h: 1.3, colPadTop: 0.4 },
        { id: "kt_dining_table", type: "dining_table", room: "kitchen", x: 27, y: 23.8, w: 2.5, h: 1.5, colPadTop: 0.35 },
        { id: "kt_chair1", type: "wooden_chair", room: "kitchen", x: 25.8, y: 24.1, w: 0.9, h: 1, colPadTop: 0.35 },
        { id: "kt_chair2", type: "wooden_chair", room: "kitchen", x: 29.8, y: 24.1, w: 0.9, h: 1, colPadTop: 0.35 },
        { id: "kt_pantry", type: "cabinet_tall", room: "kitchen", x: 33.2, y: 27.2, w: 2, h: 1.3, colPadTop: 0.45 }
    ];

    /**
     * Membangun grid 2D tile untuk seluruh peta rumah tua.
     */
    function buildTileGrid() {
        const grid = [];
        for (let r = 0; r < MAP_ROWS; r++) {
            grid.push(new Array(MAP_COLS).fill(TILES.VOID));
        }

        // 1. Isi lantai masing-masing ruangan
        ROOMS.forEach(room => {
            for (let y = room.y1; y <= room.y2; y++) {
                for (let x = room.x1; x <= room.x2; x++) {
                    grid[y][x] = room.floorTile;
                }
            }
        });

        // 2. Bangun dinding di sekeliling ruangan
        // Pertama, tandai setiap tile VOID yang bersebelahan dengan lantai sebagai dinding sementara
        const isFloor = (t) => t >= 1 && t <= 9;

        for (let y = 0; y < MAP_ROWS; y++) {
            for (let x = 0; x < MAP_COLS; x++) {
                if (grid[y][x] !== TILES.VOID) continue;

                // Cek apakah di bawahnya adalah lantai -> dinding atas (2 tile tinggi)
                const floorBelow1 = y + 1 < MAP_ROWS && isFloor(grid[y + 1][x]);
                const floorBelow2 = y + 2 < MAP_ROWS && isFloor(grid[y + 2][x]);

                if (floorBelow1) {
                    grid[y][x] = TILES.WALL_FACE;
                } else if (floorBelow2) {
                    grid[y][x] = TILES.WALL_TOP;
                } else {
                    // Cek tetangga kiri/kanan/atas (termasuk diagonal) untuk dinding samping & sudut
                    let nearFloor = false;
                    for (let dy = -1; dy <= 2; dy++) {
                        for (let dx = -1; dx <= 1; dx++) {
                            const ny = y + dy;
                            const nx = x + dx;
                            if (ny >= 0 && ny < MAP_ROWS && nx >= 0 && nx < MAP_COLS && isFloor(grid[ny][nx])) {
                                nearFloor = true;
                            }
                        }
                    }
                    if (nearFloor) {
                        grid[y][x] = TILES.WALL_SIDE;
                    }
                }
            }
        }

        // Pastikan baris di atas WALL_FACE selalu menjadi WALL_TOP jika sebelumnya WALL_SIDE
        for (let y = 1; y < MAP_ROWS; y++) {
            for (let x = 0; x < MAP_COLS; x++) {
                if (grid[y][x] === TILES.WALL_FACE && grid[y - 1][x] === TILES.WALL_SIDE) {
                    grid[y - 1][x] = TILES.WALL_TOP;
                }
            }
        }

        // 3. Lubangi celah pintu antarruangan
        DOORWAYS.forEach(door => {
            for (let y = door.y1; y <= door.y2; y++) {
                for (let x = door.x1; x <= door.x2; x++) {
                    grid[y][x] = door.floorTile;
                }
            }
        });

        return grid;
    }

    /**
     * Mengembalikan ruangan tempat posisi world (px, py) berada.
     */
    function getRoomAtWorldPos(px, py) {
        const tx = Math.floor(px / TILE_SIZE);
        const ty = Math.floor(py / TILE_SIZE);

        for (let i = 0; i < ROOMS.length; i++) {
            const r = ROOMS[i];
            if (tx >= r.x1 && tx <= r.x2 && ty >= r.y1 && ty <= r.y2) {
                return r;
            }
        }
        return null;
    }

    TLN.HouseMapData = {
        TILE_SIZE,
        MAP_COLS,
        MAP_ROWS,
        WORLD_WIDTH: MAP_COLS * TILE_SIZE,
        WORLD_HEIGHT: MAP_ROWS * TILE_SIZE,
        TILES,
        ROOMS,
        DOORWAYS,
        FLOOR_DECORS,
        WALL_DECORS,
        FURNITURE,
        SPAWN_POINT: {
            x: 11.5 * TILE_SIZE,
            y: 24.5 * TILE_SIZE
        },
        buildTileGrid,
        getRoomAtWorldPos
    };
})(window);
