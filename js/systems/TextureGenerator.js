(function (global) {
    "use strict";

    const TLN = (global.TLN = global.TLN || {});

    function makeCanvas(scene, key, w, h, drawFn) {
        if (scene.textures.exists(key)) return;
        const tex = scene.textures.createCanvas(key, w, h);
        const ctx = tex.getContext();
        ctx.imageSmoothingEnabled = false;
        drawFn(ctx, w, h);
        tex.refresh();
    }

    function px(ctx, color, x, y, w = 1, h = 1) {
        ctx.fillStyle = color;
        ctx.fillRect(Math.floor(x), Math.floor(y), Math.floor(w), Math.floor(h));
    }

    // =====================================================
    // 1. KARAKTER UTAMA (24x36 pixel art, 4 arah, idle + walk)
    // =====================================================
    function generatePlayerTextures(scene) {
        const C = {
            shadow: "rgba(5, 6, 10, 0.55)",
            skin: "#cfa07a",
            skinDark: "#a67757",
            hair: "#16131a",
            hairHi: "#2b2533",
            eye: "#121016",
            eyeWhite: "#d9d6cf",
            jacket: "#2a303f",
            jacketDark: "#1b202b",
            jacketHi: "#3f475c",
            shirt: "#737a87",
            pants: "#171c28",
            pantsHi: "#232a3b",
            shoe: "#0c0d12",
            shoeSole: "#2a2c38",
            flashBody: "#454a54",
            flashHead: "#d6c57a"
        };

        const dirs = ["down", "up", "left", "right"];
        const poses = [
            { name: "idle-0", bob: 0, legPhase: 0, armSwing: 0 },
            { name: "idle-1", bob: 1, legPhase: 0, armSwing: 0 },
            { name: "walk-0", bob: 0, legPhase: -1, armSwing: -1 },
            { name: "walk-1", bob: -1, legPhase: 0, armSwing: 0 },
            { name: "walk-2", bob: 0, legPhase: 1, armSwing: 1 },
            { name: "walk-3", bob: -1, legPhase: 0, armSwing: 0 },
            { name: "flash-0", bob: 0, legPhase: 0, armSwing: -1 },
            { name: "interact-0", bob: 1, legPhase: 0, armSwing: 1 }
        ];

        dirs.forEach(dir => {
            poses.forEach(pose => {
                const key = `player-${dir}-${pose.name}`;
                makeCanvas(scene, key, 24, 36, (ctx) => {
                    const b = pose.bob; // vertical bobbing for body/head
                    const lp = pose.legPhase; // -1 = left fwd, 0 = neutral, 1 = right fwd
                    const as = pose.armSwing;

                    // Bayangan di lantai (tetap di bawah)
                    px(ctx, C.shadow, 6, 32, 12, 3);
                    px(ctx, C.shadow, 5, 33, 14, 1);

                    if (dir === "down" || dir === "up") {
                        // --- KAKI & SEPATU (FRONT/BACK) ---
                        // Kaki kiri (x: 7..10), Kaki kanan (x: 13..16)
                        const leftLegY = lp === -1 ? 24 : lp === 1 ? 23 : 24;
                        const leftLegH = lp === -1 ? 8 : lp === 1 ? 6 : 7;
                        const rightLegY = lp === 1 ? 24 : lp === -1 ? 23 : 24;
                        const rightLegH = lp === 1 ? 8 : lp === -1 ? 6 : 7;

                        // Celana kiri
                        px(ctx, C.pants, 7, leftLegY, 4, leftLegH);
                        px(ctx, C.pantsHi, 8, leftLegY, 1, leftLegH - 1);
                        // Sepatu kiri
                        const lShoeY = leftLegY + leftLegH;
                        px(ctx, C.shoe, 6, lShoeY, 5, 2);
                        px(ctx, C.shoeSole, 6, lShoeY + 2, 5, 1);

                        // Celana kanan
                        px(ctx, C.pants, 13, rightLegY, 4, rightLegH);
                        px(ctx, C.pantsHi, 14, rightLegY, 1, rightLegH - 1);
                        // Sepatu kanan
                        const rShoeY = rightLegY + rightLegH;
                        px(ctx, C.shoe, 13, rShoeY, 5, 2);
                        px(ctx, C.shoeSole, 13, rShoeY + 2, 5, 1);

                        // --- BADAN / JAKET ---
                        px(ctx, C.jacketDark, 6, 14 + b, 12, 11);
                        px(ctx, C.jacket, 7, 14 + b, 10, 10);
                        px(ctx, C.jacketHi, 8, 15 + b, 8, 2);

                        if (dir === "down") {
                            // Kerah & baju dalam
                            px(ctx, C.shirt, 10, 14 + b, 4, 3);
                            px(ctx, C.jacketDark, 11, 17 + b, 2, 7);
                            // Sabuk / pinggang
                            px(ctx, "#101218", 7, 23 + b, 10, 1);
                        } else {
                            // Jahitan punggung jaket
                            px(ctx, C.jacketDark, 11, 15 + b, 2, 8);
                            px(ctx, C.jacketHi, 8, 15 + b, 8, 1);
                        }

                        // --- LENGAN (ayunan berlawanan dengan kaki) ---
                        const leftArmY = 14 + b + (as === -1 ? 1 : as === 1 ? -1 : 0);
                        const rightArmY = 14 + b + (as === 1 ? 1 : as === -1 ? -1 : 0);

                        // Lengan kiri
                        px(ctx, C.jacketDark, 4, leftArmY, 2, 7);
                        px(ctx, C.jacket, 5, leftArmY, 2, 6);
                        px(ctx, C.skin, 4, leftArmY + 7, 2, 2);

                        // Lengan kanan + Senter di tangan kanan
                        px(ctx, C.jacket, 17, rightArmY, 2, 6);
                        px(ctx, C.jacketDark, 18, rightArmY, 2, 7);
                        px(ctx, C.skin, 18, rightArmY + 7, 2, 2);

                        if (dir === "down") {
                            // Senter menghadap bawah
                            px(ctx, C.flashBody, 18, rightArmY + 8, 2, 3);
                            px(ctx, C.flashHead, 18, rightArmY + 11, 2, 1);
                        } else {
                            // Senter di sisi kanan belakang
                            px(ctx, C.flashBody, 19, rightArmY + 6, 2, 3);
                        }

                        // --- KEPALA & RAMBUT ---
                        px(ctx, C.skinDark, 7, 5 + b, 10, 9);
                        px(ctx, C.skin, 8, 5 + b, 8, 8);
                        // Leher
                        px(ctx, C.skinDark, 10, 13 + b, 4, 2);

                        if (dir === "down") {
                            // Rambut atas & samping
                            px(ctx, C.hair, 7, 3 + b, 10, 4);
                            px(ctx, C.hairHi, 9, 3 + b, 5, 2);
                            px(ctx, C.hair, 6, 5 + b, 2, 4);
                            px(ctx, C.hair, 16, 5 + b, 2, 4);
                            // Poni
                            px(ctx, C.hair, 8, 6 + b, 3, 2);
                            px(ctx, C.hair, 13, 6 + b, 3, 1);
                            // Mata
                            px(ctx, C.eyeWhite, 9, 9 + b, 1, 2);
                            px(ctx, C.eye, 10, 9 + b, 1, 2);
                            px(ctx, C.eye, 13, 9 + b, 1, 2);
                            px(ctx, C.eyeWhite, 14, 9 + b, 1, 2);
                            // Mulut tipis
                            px(ctx, C.skinDark, 11, 12 + b, 2, 1);
                        } else {
                            // Rambut belakang penuh
                            px(ctx, C.hair, 6, 3 + b, 12, 9);
                            px(ctx, C.hairHi, 8, 4 + b, 7, 3);
                            px(ctx, C.hair, 8, 12 + b, 8, 1);
                        }
                    } else if (dir === "left") {
                        // --- SIDE PROFILE: MENGHADAP KIRI ---
                        // Kaki belakang & depan bergantian maju-mundur
                        const frontX = lp === -1 ? 7 : lp === 1 ? 13 : 10;
                        const backX = lp === -1 ? 13 : lp === 1 ? 7 : 11;
                        const frontY = lp === -1 ? 24 : 24;
                        const backY = lp === 1 ? 24 : 23;

                        // Kaki belakang (lebih gelap)
                        px(ctx, "#10141d", backX, backY, 4, 7);
                        px(ctx, C.shoe, backX - 1, backY + 7, 5, 2);
                        px(ctx, C.shoeSole, backX - 1, backY + 9, 5, 1);

                        // Lengan belakang (sisi kiri tidak terlihat penuh)
                        if (as !== 0) {
                            px(ctx, C.jacketDark, 9 + as * 2, 15 + b, 3, 6);
                        }

                        // Kaki depan
                        px(ctx, C.pants, frontX, frontY, 4, 7);
                        px(ctx, C.pantsHi, frontX + 1, frontY, 2, 6);
                        px(ctx, C.shoe, frontX - 1, frontY + 7, 5, 2);
                        px(ctx, C.shoeSole, frontX - 1, frontY + 9, 5, 1);

                        // Badan menyamping kiri
                        px(ctx, C.jacketDark, 8, 14 + b, 8, 10);
                        px(ctx, C.jacket, 9, 14 + b, 6, 9);
                        px(ctx, C.jacketHi, 10, 15 + b, 4, 3);
                        px(ctx, C.shirt, 8, 14 + b, 2, 2);

                        // Lengan depan & Senter menghadap KIRI
                        const armX = 10 + as * 2;
                        px(ctx, C.jacketHi, armX, 15 + b, 3, 6);
                        px(ctx, C.skin, armX - 1, 21 + b, 3, 2);
                        // Senter menunjuk ke kiri
                        px(ctx, C.flashBody, armX - 4, 21 + b, 3, 2);
                        px(ctx, C.flashHead, armX - 5, 21 + b, 1, 2);

                        // Kepala menghadap kiri
                        px(ctx, C.skinDark, 7, 5 + b, 9, 9);
                        px(ctx, C.skin, 7, 5 + b, 8, 8);
                        px(ctx, C.skinDark, 10, 13 + b, 4, 2);
                        // Rambut (lebih tebal di belakang kanan)
                        px(ctx, C.hair, 7, 3 + b, 10, 4);
                        px(ctx, C.hair, 12, 5 + b, 5, 7);
                        px(ctx, C.hairHi, 9, 3 + b, 5, 2);
                        // Telinga
                        px(ctx, C.skinDark, 12, 8 + b, 2, 3);
                        // Mata kiri
                        px(ctx, C.eye, 8, 9 + b, 1, 2);
                        px(ctx, C.eyeWhite, 9, 9 + b, 1, 2);
                        // Hidung/mulut
                        px(ctx, C.skinDark, 7, 11 + b, 1, 1);
                    } else if (dir === "right") {
                        // --- SIDE PROFILE: MENGHADAP KANAN (Digambar eksplisit!) ---
                        const frontX = lp === 1 ? 13 : lp === -1 ? 7 : 10;
                        const backX = lp === 1 ? 7 : lp === -1 ? 13 : 9;
                        const frontY = 24;
                        const backY = lp === -1 ? 24 : 23;

                        // Kaki belakang
                        px(ctx, "#10141d", backX, backY, 4, 7);
                        px(ctx, C.shoe, backX, backY + 7, 5, 2);
                        px(ctx, C.shoeSole, backX, backY + 9, 5, 1);

                        // Lengan belakang
                        if (as !== 0) {
                            px(ctx, C.jacketDark, 12 - as * 2, 15 + b, 3, 6);
                        }

                        // Kaki depan
                        px(ctx, C.pants, frontX, frontY, 4, 7);
                        px(ctx, C.pantsHi, frontX + 1, frontY, 2, 6);
                        px(ctx, C.shoe, frontX, frontY + 7, 5, 2);
                        px(ctx, C.shoeSole, frontX, frontY + 9, 5, 1);

                        // Badan menyamping kanan
                        px(ctx, C.jacketDark, 8, 14 + b, 8, 10);
                        px(ctx, C.jacket, 9, 14 + b, 6, 9);
                        px(ctx, C.jacketHi, 10, 15 + b, 4, 3);
                        px(ctx, C.shirt, 14, 14 + b, 2, 2);

                        // Lengan depan & Senter menghadap KANAN
                        const armX = 11 - as * 2;
                        px(ctx, C.jacketHi, armX, 15 + b, 3, 6);
                        px(ctx, C.skin, armX + 1, 21 + b, 3, 2);
                        // Senter menunjuk ke kanan
                        px(ctx, C.flashBody, armX + 4, 21 + b, 3, 2);
                        px(ctx, C.flashHead, armX + 7, 21 + b, 1, 2);

                        // Kepala menghadap kanan
                        px(ctx, C.skinDark, 8, 5 + b, 9, 9);
                        px(ctx, C.skin, 9, 5 + b, 8, 8);
                        px(ctx, C.skinDark, 10, 13 + b, 4, 2);
                        // Rambut (lebih tebal di belakang kiri)
                        px(ctx, C.hair, 7, 3 + b, 10, 4);
                        px(ctx, C.hair, 7, 5 + b, 5, 7);
                        px(ctx, C.hairHi, 10, 3 + b, 5, 2);
                        // Telinga
                        px(ctx, C.skinDark, 10, 8 + b, 2, 3);
                        // Mata kanan
                        px(ctx, C.eyeWhite, 14, 9 + b, 1, 2);
                        px(ctx, C.eye, 15, 9 + b, 1, 2);
                        // Hidung/mulut
                        px(ctx, C.skinDark, 16, 11 + b, 1, 1);
                    }
                });
            });
        });

        // Target pointer reticle
        makeCanvas(scene, "pointer-target", 16, 16, (ctx) => {
            px(ctx, "rgba(214, 197, 122, 0.8)", 5, 1, 6, 1);
            px(ctx, "rgba(214, 197, 122, 0.8)", 5, 14, 6, 1);
            px(ctx, "rgba(214, 197, 122, 0.8)", 1, 5, 1, 6);
            px(ctx, "rgba(214, 197, 122, 0.8)", 14, 5, 1, 6);
            px(ctx, "rgba(214, 197, 122, 0.9)", 7, 7, 2, 2);
        });
    }

    // =====================================================
    // 2. TILE LANTAI & DINDING RUMAH TUA (32x32)
    // =====================================================
    function drawWoodPlanks(ctx, base, dark, light, seamYList) {
        px(ctx, base, 0, 0, 32, 32);
        // Horizontal plank grooves
        for (let y = 0; y < 32; y += 8) {
            px(ctx, dark, 0, y, 32, 1);
            px(ctx, light, 0, y + 1, 32, 1);
        }
        // Vertical board seams staggered
        seamYList.forEach(([x, y]) => {
            px(ctx, dark, x, y, 1, 8);
            px(ctx, "#0e0a09", x, y + 2, 1, 1);
            px(ctx, "#0e0a09", x, y + 6, 1, 1);
        });
        // Subtle grain speckles
        px(ctx, light, 5, 3, 4, 1);
        px(ctx, dark, 18, 12, 5, 1);
        px(ctx, light, 11, 20, 6, 1);
        px(ctx, dark, 23, 27, 4, 1);
    }

    function drawCheckeredTile(ctx, c1, c2, grout, crack) {
        px(ctx, c1, 0, 0, 16, 16);
        px(ctx, c2, 16, 0, 16, 16);
        px(ctx, c2, 0, 16, 16, 16);
        px(ctx, c1, 16, 16, 16, 16);
        // Grout
        px(ctx, grout, 0, 0, 32, 1);
        px(ctx, grout, 0, 16, 32, 1);
        px(ctx, grout, 0, 0, 1, 32);
        px(ctx, grout, 16, 0, 1, 32);
        // Scuffs & cracks
        px(ctx, crack, 4, 5, 3, 1);
        px(ctx, crack, 6, 6, 2, 1);
        px(ctx, crack, 21, 22, 4, 1);
        px(ctx, crack, 24, 23, 2, 1);
    }

    function generateTileTextures(scene) {
        makeCanvas(scene, "tile-void", 32, 32, (ctx) => {
            px(ctx, "#06070a", 0, 0, 32, 32);
        });

        makeCanvas(scene, "tile-floor-1", 32, 32, (ctx) => {
            drawWoodPlanks(ctx, "#251c17", "#15100d", "#31251f", [[12, 0], [26, 8], [6, 16], [20, 24]]);
        });

        makeCanvas(scene, "tile-floor-2", 32, 32, (ctx) => {
            drawWoodPlanks(ctx, "#1e1615", "#110c0b", "#291f1d", [[8, 0], [22, 8], [15, 16], [28, 24]]);
        });

        makeCanvas(scene, "tile-floor-3", 32, 32, (ctx) => {
            drawWoodPlanks(ctx, "#211f26", "#131117", "#2c2933", [[10, 0], [24, 8], [4, 16], [19, 24]]);
        });

        makeCanvas(scene, "tile-floor-4", 32, 32, (ctx) => {
            drawCheckeredTile(ctx, "#262b29", "#1d2221", "#121615", "rgba(10,12,12,0.55)");
        });

        makeCanvas(scene, "tile-floor-5", 32, 32, (ctx) => {
            drawCheckeredTile(ctx, "#1d272f", "#24303a", "#12191f", "rgba(9,13,18,0.55)");
        });

        makeCanvas(scene, "tile-floor-6", 32, 32, (ctx) => {
            drawWoodPlanks(ctx, "#1b1713", "#0e0b09", "#241e18", [[14, 0], [4, 8], [23, 16], [11, 24]]);
            px(ctx, "rgba(12, 10, 8, 0.5)", 3, 12, 6, 4);
            px(ctx, "rgba(48, 42, 35, 0.25)", 20, 4, 5, 3);
        });

        // Dinding bagian atas (cornice / atap potongan)
        makeCanvas(scene, "tile-wall-top", 32, 32, (ctx) => {
            px(ctx, "#0b0c10", 0, 0, 32, 32);
            px(ctx, "#17161e", 0, 26, 32, 6);
            px(ctx, "#272430", 0, 26, 32, 2);
            px(ctx, "#0d0d12", 0, 31, 32, 1);
        });

        // Muka dinding vertikal (wallpaper usang + wainscoting kayu)
        makeCanvas(scene, "tile-wall-face", 32, 32, (ctx) => {
            px(ctx, "#262025", 0, 0, 32, 22);
            // Strip wallpaper vertikal pudar
            for (let x = 2; x < 32; x += 6) {
                px(ctx, "#201a1f", x, 0, 2, 22);
            }
            // Noda lembab di dinding atas
            px(ctx, "rgba(12, 10, 12, 0.35)", 5, 0, 9, 7);
            px(ctx, "rgba(12, 10, 12, 0.25)", 21, 3, 6, 9);
            // Panel kayu bawah (wainscoting)
            px(ctx, "#2a1e18", 0, 21, 32, 2);
            px(ctx, "#1c130f", 0, 23, 32, 8);
            for (let x = 4; x < 32; x += 8) {
                px(ctx, "#140d0a", x, 24, 1, 6);
            }
            px(ctx, "#0c0807", 0, 31, 32, 1);
        });

        // Dinding samping / pembatas ruangan
        makeCanvas(scene, "tile-wall-side", 32, 32, (ctx) => {
            px(ctx, "#0b0c10", 0, 0, 32, 32);
            px(ctx, "#191821", 4, 0, 24, 32);
            px(ctx, "#282532", 4, 0, 2, 32);
            px(ctx, "#121118", 26, 0, 2, 32);
        });
    }

    // =====================================================
    // 3. DEKORASI LANTAI, JENDELA, & FURNITUR PIXEL ART
    // =====================================================
    function generateDecorAndFurnitureTextures(scene) {
        // Light glow halo sprite (soft pixel-stepped)
        makeCanvas(scene, "light-glow", 128, 128, (ctx) => {
            const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
            grad.addColorStop(0, "rgba(255, 255, 255, 0.55)");
            grad.addColorStop(0.4, "rgba(255, 255, 255, 0.22)");
            grad.addColorStop(1, "rgba(255, 255, 255, 0)");
            ctx.fillStyle = grad;
            ctx.fillRect(0, 0, 128, 128);
        });

        // --- FLOOR DECORS ---
        makeCanvas(scene, "decor-rug_living", 192, 160, (ctx) => {
            px(ctx, "#3d181c", 0, 0, 192, 160);
            px(ctx, "#522126", 6, 6, 180, 148);
            px(ctx, "#2e1215", 14, 14, 164, 132);
            px(ctx, "#66362e", 18, 18, 156, 124);
            px(ctx, "#341418", 24, 24, 144, 112);
            // Fringe
            for (let y = 2; y < 158; y += 4) {
                px(ctx, "#6e5c4c", 0, y, 2, 2);
                px(ctx, "#6e5c4c", 190, y, 2, 2);
            }
            // Dirt stain
            px(ctx, "rgba(12,8,8,0.45)", 110, 82, 34, 24);
        });

        makeCanvas(scene, "decor-rug_hall", 928, 64, (ctx) => {
            px(ctx, "#38161a", 0, 2, 928, 60);
            px(ctx, "#56252a", 0, 6, 928, 52);
            px(ctx, "#2b1014", 0, 12, 928, 40);
            for (let x = 16; x < 912; x += 32) {
                px(ctx, "#5e332e", x, 24, 16, 16);
                px(ctx, "#2b1014", x + 4, 28, 8, 8);
            }
        });

        makeCanvas(scene, "decor-rug_bed", 128, 96, (ctx) => {
            px(ctx, "#232a38", 0, 0, 128, 96);
            px(ctx, "#323b4e", 6, 6, 116, 84);
            px(ctx, "#1b202b", 12, 12, 104, 72);
            px(ctx, "#3c475c", 20, 20, 88, 56);
        });

        makeCanvas(scene, "decor-bath_mat", 48, 32, (ctx) => {
            px(ctx, "#3b474f", 0, 2, 48, 28);
            px(ctx, "#4e5c66", 3, 5, 42, 22);
        });

        makeCanvas(scene, "decor-floor_stain", 64, 64, (ctx) => {
            px(ctx, "rgba(14, 10, 9, 0.55)", 12, 18, 36, 22);
            px(ctx, "rgba(10, 7, 7, 0.65)", 20, 24, 20, 12);
            px(ctx, "rgba(25, 18, 15, 0.35)", 8, 32, 14, 10);
        });

        makeCanvas(scene, "decor-floor_crack", 32, 32, (ctx) => {
            px(ctx, "#0b0c0e", 6, 8, 6, 1);
            px(ctx, "#0b0c0e", 12, 9, 5, 2);
            px(ctx, "#0b0c0e", 17, 11, 7, 1);
            px(ctx, "#0b0c0e", 13, 11, 1, 6);
        });

        makeCanvas(scene, "decor-bath_horror_stain", 45, 38, (ctx) => {
            px(ctx, "rgba(74, 18, 18, 0.45)", 8, 10, 20, 14);
            px(ctx, "rgba(54, 11, 11, 0.55)", 14, 14, 12, 8);
            px(ctx, "rgba(74, 18, 18, 0.35)", 26, 20, 8, 6);
            px(ctx, "rgba(40, 8, 8, 0.5)", 6, 22, 5, 4);
        });

        // --- WALL DECORS & WINDOWS ---
        makeCanvas(scene, "wall-window_top", 64, 32, (ctx) => {
            px(ctx, "#1b1411", 0, 0, 64, 32);
            px(ctx, "#2e221b", 2, 2, 60, 28);
            px(ctx, "#162438", 6, 5, 24, 22);
            px(ctx, "#162438", 34, 5, 24, 22);
            // Moonlight panes
            px(ctx, "#2c4669", 8, 7, 10, 18);
            px(ctx, "#2c4669", 36, 7, 10, 18);
            px(ctx, "#1b1411", 30, 2, 4, 28);
            px(ctx, "#1b1411", 6, 15, 52, 2);
        });

        makeCanvas(scene, "wall-window_top_small", 32, 28, (ctx) => {
            px(ctx, "#1b1411", 2, 0, 28, 28);
            px(ctx, "#223447", 6, 4, 20, 20);
            px(ctx, "#37506b", 8, 6, 8, 16);
            px(ctx, "#1b1411", 15, 4, 2, 20);
        });

        makeCanvas(scene, "wall-window_top_boarded", 64, 32, (ctx) => {
            px(ctx, "#181310", 0, 0, 64, 32);
            px(ctx, "#121a24", 6, 5, 52, 22);
            // Papan kayu miring
            px(ctx, "#3d2c1e", 2, 8, 60, 5);
            px(ctx, "#2b1e14", 2, 18, 60, 5);
            px(ctx, "#100c0a", 6, 10, 2, 2);
            px(ctx, "#100c0a", 56, 10, 2, 2);
            px(ctx, "#100c0a", 6, 20, 2, 2);
            px(ctx, "#100c0a", 56, 20, 2, 2);
        });

        makeCanvas(scene, "wall-window_side_left", 32, 64, (ctx) => {
            px(ctx, "#0b0c10", 0, 0, 32, 64);
            px(ctx, "#2b2019", 18, 2, 10, 60);
            px(ctx, "#28415e", 20, 6, 6, 24);
            px(ctx, "#28415e", 20, 34, 6, 24);
            px(ctx, "#1b1411", 18, 30, 10, 4);
        });

        makeCanvas(scene, "wall-window_side_right", 32, 64, (ctx) => {
            px(ctx, "#0b0c10", 0, 0, 32, 64);
            px(ctx, "#2b2019", 4, 2, 10, 60);
            px(ctx, "#28415e", 6, 6, 6, 24);
            px(ctx, "#28415e", 6, 34, 6, 24);
            px(ctx, "#1b1411", 4, 30, 10, 4);
        });

        makeCanvas(scene, "wall-front_door_boarded", 64, 32, (ctx) => {
            px(ctx, "#1a110d", 0, 0, 64, 32);
            px(ctx, "#2c1d16", 4, 2, 56, 28);
            px(ctx, "#1a110d", 31, 2, 2, 28);
            // Papan kayu paku
            px(ctx, "#423022", 2, 8, 60, 5);
            px(ctx, "#35251a", 4, 18, 56, 5);
            px(ctx, "#0d0907", 8, 10, 2, 2);
            px(ctx, "#0d0907", 54, 10, 2, 2);
            px(ctx, "#0d0907", 8, 20, 2, 2);
            px(ctx, "#0d0907", 54, 20, 2, 2);
        });

        makeCanvas(scene, "wall-wall_lamp", 16, 20, (ctx) => {
            px(ctx, "#2c241b", 6, 12, 4, 6);
            px(ctx, "#52412c", 4, 4, 8, 8);
            px(ctx, "#ffcc77", 5, 6, 6, 5);
            px(ctx, "#fff1c2", 7, 7, 2, 3);
        });

        makeCanvas(scene, "wall-painting", 28, 22, (ctx) => {
            px(ctx, "#3a291b", 0, 0, 28, 22);
            px(ctx, "#1a1c22", 3, 3, 22, 16);
            px(ctx, "#332a2e", 6, 5, 16, 12);
            px(ctx, "#121114", 11, 7, 6, 8);
        });

        makeCanvas(scene, "wall-mirror_cracked", 28, 26, (ctx) => {
            px(ctx, "#2b2f38", 0, 0, 28, 26);
            px(ctx, "#4f6272", 3, 3, 22, 20);
            px(ctx, "#718799", 5, 5, 6, 14);
            // Retakan kaca
            px(ctx, "#161c22", 14, 4, 1, 7);
            px(ctx, "#161c22", 15, 11, 4, 1);
            px(ctx, "#161c22", 11, 12, 4, 1);
            px(ctx, "#161c22", 19, 12, 2, 6);
        });

        makeCanvas(scene, "wall-door_frame_top", 64, 64, (ctx) => {
            // Ambang pintu kayu dan bingkai kiri-kanan sepanjang lorong dinding 2-tile
            px(ctx, "#221610", 0, 28, 64, 8);
            px(ctx, "#332219", 2, 30, 60, 4);
            px(ctx, "#332219", 0, 0, 5, 64);
            px(ctx, "#332219", 59, 0, 5, 64);
            px(ctx, "#1b110c", 4, 0, 1, 64);
            px(ctx, "#1b110c", 59, 0, 1, 64);
        });

        makeCanvas(scene, "wall-door_frame_side", 32, 64, (ctx) => {
            px(ctx, "#332219", 0, 0, 32, 6);
            px(ctx, "#332219", 0, 58, 32, 6);
            px(ctx, "#241711", 2, 0, 4, 64);
        });

        makeCanvas(scene, "wall-wall_clock", 22, 22, (ctx) => {
            px(ctx, "#17100c", 3, 2, 16, 18);
            px(ctx, "#4a3222", 4, 3, 14, 16);
            px(ctx, "#c2ba9f", 6, 5, 10, 12);
            px(ctx, "#141414", 10, 7, 2, 5);
            px(ctx, "#141414", 10, 11, 4, 1);
        });

        makeCanvas(scene, "wall-family_photo", 24, 20, (ctx) => {
            px(ctx, "#38261a", 0, 0, 24, 20);
            px(ctx, "#211d1b", 2, 2, 20, 16);
            px(ctx, "#524a42", 4, 4, 16, 12);
            // Tiga siluet keluarga pudar
            px(ctx, "#2b2522", 6, 7, 3, 7);
            px(ctx, "#2b2522", 11, 6, 3, 8);
            px(ctx, "#2b2522", 15, 9, 3, 5);
        });

        // --- FURNITURE ---
        // Tall Cabinet (64x42)
        makeCanvas(scene, "furn-cabinet_tall", 64, 42, (ctx) => {
            px(ctx, "#0b0908", 0, 0, 64, 42);
            px(ctx, "#3b281e", 2, 2, 60, 38);
            px(ctx, "#4a3327", 4, 4, 56, 10);
            px(ctx, "#2d1e16", 4, 14, 27, 24);
            px(ctx, "#2d1e16", 33, 14, 27, 24);
            px(ctx, "#1c120d", 6, 16, 23, 20);
            px(ctx, "#1c120d", 35, 16, 23, 20);
            // Handles
            px(ctx, "#9c8253", 28, 24, 2, 4);
            px(ctx, "#9c8253", 34, 24, 2, 4);
        });

        // Side table with dim lamp + vintage rotary phone (45x36)
        makeCanvas(scene, "furn-side_table_lamp", 45, 36, (ctx) => {
            px(ctx, "#0b0908", 2, 10, 41, 26);
            px(ctx, "#3e2b20", 4, 12, 37, 20);
            px(ctx, "#2b1d15", 6, 20, 33, 12);
            // Lampu meja (kiri)
            px(ctx, "#66553b", 11, 12, 6, 4);
            px(ctx, "#cfa45b", 7, 3, 14, 9);
            px(ctx, "#ffe19c", 9, 5, 10, 5);
            // Telepon rumah klasik (kanan)
            px(ctx, "#14151a", 25, 10, 13, 8);
            px(ctx, "#282b33", 26, 12, 11, 5);
            px(ctx, "#1a1c22", 24, 8, 15, 3);
            px(ctx, "#736e61", 29, 13, 4, 3);
        });

        // Old Sofa (96x40)
        makeCanvas(scene, "furn-sofa_old", 96, 40, (ctx) => {
            px(ctx, "#0c0a0d", 0, 2, 96, 38);
            // Sandaran belakang
            px(ctx, "#422026", 2, 2, 92, 16);
            px(ctx, "#542a32", 6, 4, 84, 10);
            // Dudukan (3 bantal)
            px(ctx, "#3b1c21", 8, 18, 26, 16);
            px(ctx, "#3b1c21", 35, 18, 26, 16);
            px(ctx, "#3b1c21", 62, 18, 26, 16);
            px(ctx, "#4e262d", 10, 20, 22, 11);
            px(ctx, "#4e262d", 37, 20, 22, 11);
            px(ctx, "#4e262d", 64, 20, 22, 11);
            // Sandaran tangan kiri & kanan
            px(ctx, "#4c252b", 2, 12, 8, 24);
            px(ctx, "#4c252b", 86, 12, 8, 24);
            // Sobekan / noda tua
            px(ctx, "#210e11", 44, 24, 6, 4);
        });

        // Coffee Table (64x32)
        makeCanvas(scene, "furn-coffee_table", 64, 32, (ctx) => {
            px(ctx, "rgba(0,0,0,0.45)", 2, 26, 60, 6);
            px(ctx, "#261a14", 4, 20, 6, 10);
            px(ctx, "#261a14", 54, 20, 6, 10);
            px(ctx, "#4a3326", 2, 4, 60, 20);
            px(ctx, "#5c4132", 4, 6, 56, 14);
            // Kertas catatan & cangkir tua di atas meja
            px(ctx, "#b8b09c", 14, 10, 10, 8);
            px(ctx, "#7a7364", 16, 12, 6, 1);
            px(ctx, "#7a7364", 16, 14, 5, 1);
            px(ctx, "#8c8f94", 42, 11, 5, 5);
            px(ctx, "#33231d", 43, 12, 3, 3);
        });

        // Old CRT TV (64x36)
        makeCanvas(scene, "furn-tv_old", 64, 36, (ctx) => {
            // Meja TV
            px(ctx, "#241914", 4, 14, 56, 22);
            px(ctx, "#38271f", 6, 16, 52, 14);
            // Bodi CRT TV
            px(ctx, "#14151a", 12, 2, 40, 24);
            px(ctx, "#2a2c36", 14, 4, 36, 20);
            // Layar static redup
            px(ctx, "#43556b", 17, 7, 24, 14);
            px(ctx, "#708ca8", 19, 9, 6, 2);
            px(ctx, "#8fb0cf", 27, 13, 8, 2);
            px(ctx, "#586d85", 21, 16, 10, 2);
            // Tombol & antena
            px(ctx, "#736958", 43, 8, 4, 4);
            px(ctx, "#736958", 43, 14, 4, 4);
            px(ctx, "#686c75", 24, 0, 2, 3);
            px(ctx, "#686c75", 38, 0, 2, 3);
        });

        // Armchair (38x38)
        makeCanvas(scene, "furn-armchair", 38, 38, (ctx) => {
            px(ctx, "#0b0a0d", 2, 2, 34, 34);
            px(ctx, "#3d2420", 4, 4, 30, 12);
            px(ctx, "#4f302b", 4, 14, 6, 20);
            px(ctx, "#4f302b", 28, 14, 6, 20);
            px(ctx, "#38211d", 10, 16, 18, 16);
            px(ctx, "#482a25", 12, 18, 14, 11);
        });

        // Dead Potted Plant (32x38)
        makeCanvas(scene, "furn-dead_plant", 32, 38, (ctx) => {
            px(ctx, "#110d0c", 9, 22, 14, 14);
            px(ctx, "#4d2f22", 10, 22, 12, 12);
            px(ctx, "#2e1d15", 11, 22, 10, 3);
            // Batang layu
            px(ctx, "#362b1c", 15, 10, 2, 13);
            px(ctx, "#3d3320", 10, 13, 5, 2);
            px(ctx, "#3d3320", 17, 11, 6, 2);
            px(ctx, "#453a24", 8, 15, 4, 3);
            px(ctx, "#453a24", 21, 13, 4, 3);
        });

        // Hallway Table (48x32)
        makeCanvas(scene, "furn-hall_table", 48, 32, (ctx) => {
            px(ctx, "#17100c", 2, 6, 44, 24);
            px(ctx, "#3d291e", 4, 6, 40, 14);
            px(ctx, "#4c3426", 6, 8, 36, 10);
            px(ctx, "#291b13", 6, 20, 5, 10);
            px(ctx, "#291b13", 37, 20, 5, 10);
            // Vas tua
            px(ctx, "#5c6670", 21, 5, 6, 8);
        });

        // Grandfather Clock (32x45)
        makeCanvas(scene, "furn-grandfather_clock", 32, 45, (ctx) => {
            px(ctx, "#0c0807", 4, 0, 24, 44);
            px(ctx, "#362218", 6, 2, 20, 40);
            px(ctx, "#4a3022", 8, 4, 16, 14);
            // Wajah jam
            px(ctx, "#c7bfa8", 10, 6, 12, 10);
            px(ctx, "#141414", 15, 7, 2, 5);
            px(ctx, "#141414", 15, 11, 4, 1);
            // Kaca pendulum
            px(ctx, "#181414", 10, 20, 12, 18);
            px(ctx, "#9e8144", 15, 22, 2, 10);
            px(ctx, "#b8964f", 13, 32, 6, 4);
        });

        // Old Bed (64x74)
        makeCanvas(scene, "furn-bed_old", 64, 74, (ctx) => {
            px(ctx, "#140e0b", 0, 0, 64, 74);
            // Headboard
            px(ctx, "#3b271c", 2, 2, 60, 14);
            px(ctx, "#4d3325", 4, 4, 56, 8);
            // Bantal
            px(ctx, "#9e988c", 8, 15, 20, 12);
            px(ctx, "#8a8478", 36, 15, 20, 12);
            // Seprai & Selimut gelap kusut
            px(ctx, "#787368", 4, 27, 56, 10);
            px(ctx, "#2a3142", 4, 34, 56, 36);
            px(ctx, "#374056", 6, 36, 52, 28);
            px(ctx, "#1e2330", 12, 44, 24, 14);
            // Footboard
            px(ctx, "#3b271c", 2, 68, 60, 6);
        });

        // Nightstand with Lamp (32x36)
        makeCanvas(scene, "furn-nightstand_lamp", 32, 36, (ctx) => {
            px(ctx, "#140e0b", 2, 8, 28, 28);
            px(ctx, "#3e2b20", 4, 10, 24, 24);
            px(ctx, "#2c1e16", 6, 20, 20, 12);
            px(ctx, "#a38a57", 14, 25, 4, 2);
            // Lampu tidur hangat
            px(ctx, "#cfa45b", 9, 2, 14, 9);
            px(ctx, "#ffe19c", 11, 4, 10, 5);
        });

        // Wardrobe (64x45)
        makeCanvas(scene, "furn-wardrobe", 64, 45, (ctx) => {
            px(ctx, "#0c0908", 0, 0, 64, 45);
            px(ctx, "#38251c", 2, 2, 60, 41);
            px(ctx, "#291b14", 5, 6, 25, 34);
            px(ctx, "#291b14", 34, 6, 25, 34);
            px(ctx, "#1b110d", 8, 9, 19, 28);
            px(ctx, "#1b110d", 37, 9, 19, 28);
            px(ctx, "#8f794d", 28, 22, 2, 4);
            px(ctx, "#8f794d", 34, 22, 2, 4);
        });

        // Messy Desk (64x38)
        makeCanvas(scene, "furn-desk_messy", 64, 38, (ctx) => {
            px(ctx, "#120c09", 0, 4, 64, 34);
            px(ctx, "#422d21", 2, 4, 60, 20);
            px(ctx, "#543a2b", 4, 6, 56, 16);
            px(ctx, "#2b1d15", 4, 24, 16, 12);
            px(ctx, "#2b1d15", 44, 24, 16, 12);
            // Kertas berserakan & buku terbuka
            px(ctx, "#bab29e", 10, 8, 12, 9);
            px(ctx, "#aba38e", 26, 11, 10, 8);
            px(ctx, "#4a2424", 44, 8, 12, 10);
            px(ctx, "#c4bda8", 46, 10, 8, 6);
        });

        // Wooden Chair (29x32)
        makeCanvas(scene, "furn-wooden_chair", 29, 32, (ctx) => {
            px(ctx, "#120c09", 4, 2, 21, 28);
            px(ctx, "#4a3224", 6, 2, 17, 10);
            px(ctx, "#3a261b", 6, 14, 17, 12);
            px(ctx, "#261811", 6, 26, 4, 5);
            px(ctx, "#261811", 19, 26, 4, 5);
        });

        // Clutter Pile (48x32)
        makeCanvas(scene, "furn-clutter_pile", 48, 32, (ctx) => {
            px(ctx, "#2c221b", 2, 8, 20, 18);
            px(ctx, "#423328", 4, 10, 16, 14);
            px(ctx, "#3d4654", 22, 12, 16, 14);
            px(ctx, "#b5ad98", 16, 20, 12, 8);
        });

        // Bathtub (48x83)
        makeCanvas(scene, "furn-bathtub", 48, 83, (ctx) => {
            px(ctx, "#161b21", 0, 0, 48, 83);
            px(ctx, "#8c969e", 2, 2, 44, 79);
            px(ctx, "#b0bac2", 4, 4, 40, 75);
            // Bagian dalam bak mandi
            px(ctx, "#52626e", 8, 10, 32, 63);
            px(ctx, "#2c3b47", 11, 14, 26, 55);
            // Noda karat & saluran air
            px(ctx, "#523225", 16, 20, 8, 10);
            px(ctx, "#171c21", 22, 60, 4, 4);
            // Keran
            px(ctx, "#78828a", 20, 4, 8, 6);
        });

        // Bathroom Sink (38x35)
        makeCanvas(scene, "furn-bath_sink", 38, 35, (ctx) => {
            px(ctx, "#1b2126", 2, 2, 34, 30);
            px(ctx, "#99a3ab", 4, 4, 30, 20);
            px(ctx, "#4c5b66", 8, 8, 22, 12);
            px(ctx, "#263138", 17, 13, 4, 3);
            px(ctx, "#707a82", 16, 4, 6, 4);
            px(ctx, "#7a858e", 14, 24, 10, 9);
        });

        // Toilet (32x38)
        makeCanvas(scene, "furn-toilet", 32, 38, (ctx) => {
            px(ctx, "#161b21", 4, 2, 24, 34);
            // Tangki belakang
            px(ctx, "#9ca6ae", 5, 3, 22, 12);
            px(ctx, "#b4bec7", 7, 5, 18, 8);
            // Mangkuk toilet
            px(ctx, "#8e98a1", 7, 15, 18, 19);
            px(ctx, "#aeb8c2", 9, 17, 14, 15);
            px(ctx, "#323d45", 11, 19, 10, 10);
        });

        // Bath Cabinet (38x35)
        makeCanvas(scene, "furn-bath_cabinet", 38, 35, (ctx) => {
            px(ctx, "#14181c", 2, 2, 34, 31);
            px(ctx, "#4d5963", 4, 4, 30, 27);
            px(ctx, "#38434c", 6, 12, 26, 17);
            px(ctx, "#9ea8b0", 17, 18, 4, 3);
        });

        // Storage Shelf (70x42 / scaled)
        makeCanvas(scene, "furn-storage_shelf", 80, 42, (ctx) => {
            px(ctx, "#120f0c", 0, 0, 80, 42);
            px(ctx, "#362b22", 2, 2, 76, 38);
            px(ctx, "#4a3c30", 4, 4, 72, 10);
            px(ctx, "#211a15", 4, 14, 72, 10);
            px(ctx, "#4a3c30", 4, 24, 72, 12);
            // Kotak & botol di rak
            px(ctx, "#6e5339", 8, 5, 18, 8);
            px(ctx, "#526658", 34, 6, 6, 7);
            px(ctx, "#5c5347", 48, 4, 20, 9);
            px(ctx, "#755a3f", 12, 25, 22, 10);
            px(ctx, "#4a433d", 44, 26, 26, 9);
        });

        // Cardboard Boxes (52x42)
        makeCanvas(scene, "furn-cardboard_boxes", 52, 42, (ctx) => {
            px(ctx, "#120f0b", 0, 10, 30, 30);
            px(ctx, "#6e5338", 2, 12, 26, 26);
            px(ctx, "#856647", 4, 14, 22, 10);
            px(ctx, "#473422", 14, 14, 2, 10);
            // Kotak kedua di samping/atas
            px(ctx, "#120f0b", 22, 4, 28, 34);
            px(ctx, "#614830", 24, 6, 24, 30);
            px(ctx, "#785a3d", 26, 8, 20, 10);
        });

        // Wooden Crates (58x45)
        makeCanvas(scene, "furn-wooden_crates", 58, 45, (ctx) => {
            px(ctx, "#120d09", 0, 4, 32, 38);
            px(ctx, "#4a321e", 2, 6, 28, 34);
            px(ctx, "#332214", 6, 10, 20, 26);
            px(ctx, "#5c3f27", 6, 20, 20, 4);
            px(ctx, "#120d09", 26, 12, 30, 31);
            px(ctx, "#422d1b", 28, 14, 26, 27);
            px(ctx, "#573b24", 30, 16, 22, 6);
        });

        // Covered Junk (42x42)
        makeCanvas(scene, "furn-covered_junk", 42, 42, (ctx) => {
            px(ctx, "#141418", 4, 4, 34, 36);
            px(ctx, "#7f828a", 6, 4, 30, 32);
            px(ctx, "#989ca6", 10, 6, 20, 18);
            px(ctx, "#60636b", 8, 24, 26, 12);
            px(ctx, "#474a52", 16, 16, 4, 18);
        });

        // Kitchen Counter (83x38)
        makeCanvas(scene, "furn-kitchen_counter", 84, 38, (ctx) => {
            px(ctx, "#121314", 0, 2, 84, 36);
            // Top marmer kusam
            px(ctx, "#525857", 2, 2, 80, 18);
            px(ctx, "#646b6a", 4, 4, 76, 14);
            // Kabinet bawah
            px(ctx, "#2e241d", 2, 20, 80, 16);
            px(ctx, "#3d3027", 6, 22, 22, 12);
            px(ctx, "#3d3027", 31, 22, 22, 12);
            px(ctx, "#3d3027", 56, 22, 22, 12);
            // Talenan & pisau
            px(ctx, "#75593f", 16, 7, 14, 9);
            px(ctx, "#99a3ab", 56, 8, 10, 3);
        });

        // Kitchen Stove (38x38)
        makeCanvas(scene, "furn-kitchen_stove", 38, 38, (ctx) => {
            px(ctx, "#121314", 0, 2, 38, 36);
            px(ctx, "#484d52", 2, 2, 34, 18);
            // 4 Tungku
            px(ctx, "#181a1c", 6, 5, 9, 6);
            px(ctx, "#181a1c", 23, 5, 9, 6);
            px(ctx, "#181a1c", 6, 13, 9, 6);
            px(ctx, "#181a1c", 23, 13, 9, 6);
            // Pintu oven
            px(ctx, "#313538", 4, 22, 30, 14);
            px(ctx, "#16181a", 8, 25, 22, 8);
            px(ctx, "#8d949c", 12, 23, 14, 2);
        });

        // Kitchen Sink Counter (84x38)
        makeCanvas(scene, "furn-kitchen_sink_counter", 84, 38, (ctx) => {
            px(ctx, "#121314", 0, 2, 84, 36);
            px(ctx, "#525857", 2, 2, 80, 18);
            px(ctx, "#646b6a", 4, 4, 76, 14);
            // Bak cuci piring
            px(ctx, "#2c3336", 24, 6, 28, 11);
            px(ctx, "#1b2022", 27, 8, 22, 7);
            px(ctx, "#8c969e", 36, 3, 4, 5);
            // Kabinet bawah
            px(ctx, "#2e241d", 2, 20, 80, 16);
            px(ctx, "#3d3027", 6, 22, 34, 12);
            px(ctx, "#3d3027", 44, 22, 34, 12);
        });

        // Old Fridge (42x48)
        makeCanvas(scene, "furn-fridge_old", 42, 48, (ctx) => {
            px(ctx, "#121417", 0, 0, 42, 48);
            px(ctx, "#6d7578", 2, 2, 38, 44);
            px(ctx, "#848d91", 4, 4, 34, 14);
            px(ctx, "#778084", 4, 20, 34, 24);
            // Karat & gagang pintu
            px(ctx, "#573c2c", 10, 30, 8, 6);
            px(ctx, "#383d40", 32, 7, 3, 8);
            px(ctx, "#383d40", 32, 24, 3, 12);
        });

        // Dish Rack Cabinet (80x42)
        makeCanvas(scene, "furn-dish_rack_cabinet", 80, 42, (ctx) => {
            px(ctx, "#120d0a", 0, 0, 80, 42);
            px(ctx, "#3b2a1e", 2, 2, 76, 38);
            px(ctx, "#261a12", 5, 5, 70, 16);
            // Piring berjejer
            for (let x = 10; x < 66; x += 8) {
                px(ctx, "#a3aba8", x, 7, 4, 11);
            }
            px(ctx, "#302218", 5, 24, 33, 14);
            px(ctx, "#302218", 42, 24, 33, 14);
        });

        // Dining Table (80x48)
        makeCanvas(scene, "furn-dining_table", 80, 48, (ctx) => {
            px(ctx, "rgba(0,0,0,0.4)", 2, 40, 76, 8);
            px(ctx, "#291c14", 6, 32, 8, 12);
            px(ctx, "#291c14", 66, 32, 8, 12);
            px(ctx, "#473022", 2, 4, 76, 30);
            px(ctx, "#593d2c", 4, 6, 72, 24);
            // Piring tua di meja
            px(ctx, "#999e9b", 18, 13, 10, 10);
            px(ctx, "#787d7a", 20, 15, 6, 6);
            px(ctx, "#999e9b", 52, 13, 10, 10);
            px(ctx, "#787d7a", 54, 15, 6, 6);
        });
    }

    // =====================================================
    // 4. PINTU, IKON INVENTORY, & MASK CAHAYA SENTER
    // =====================================================
    function generateGameplayTextures(scene) {
        // Pintu tertutup (64x64 menutupi celah pintu 2-tile)
        makeCanvas(scene, "door-closed", 64, 64, (ctx) => {
            px(ctx, "#140c08", 4, 18, 56, 28);
            px(ctx, "#3d271c", 6, 20, 52, 24);
            px(ctx, "#4f3426", 8, 22, 48, 20);
            px(ctx, "#291a12", 12, 25, 18, 14);
            px(ctx, "#291a12", 34, 25, 18, 14);
            // Engsel & gagang kuningan
            px(ctx, "#7a7d85", 8, 21, 3, 4);
            px(ctx, "#7a7d85", 8, 39, 3, 4);
            px(ctx, "#c7a454", 50, 31, 4, 3);
        });

        // Pintu terkunci (dengan rantai / gembok merah-kuningan)
        makeCanvas(scene, "door-locked", 64, 64, (ctx) => {
            px(ctx, "#140c08", 4, 18, 56, 28);
            px(ctx, "#331f17", 6, 20, 52, 24);
            px(ctx, "#42291f", 8, 22, 48, 20);
            px(ctx, "#21140e", 12, 25, 18, 14);
            px(ctx, "#21140e", 34, 25, 18, 14);
            // Palang besi & gembok
            px(ctx, "#4b5159", 6, 30, 52, 4);
            px(ctx, "#c49641", 28, 28, 8, 9);
            px(ctx, "#14100d", 31, 31, 2, 3);
        });

        // Pintu terbuka (daun pintu terayun ke dalam di sisi kiri)
        makeCanvas(scene, "door-open", 64, 64, (ctx) => {
            px(ctx, "#221610", 0, 28, 64, 6);
            px(ctx, "#3d271c", 4, 4, 8, 54);
            px(ctx, "#4f3426", 5, 6, 6, 50);
            px(ctx, "#c7a454", 9, 44, 2, 3);
        });

        // Mask lembut radial untuk halo sekitar pemain & lampu ruangan
        makeCanvas(scene, "flash-circle", 192, 192, (ctx) => {
            const grad = ctx.createRadialGradient(96, 96, 10, 96, 96, 94);
            grad.addColorStop(0, "rgba(255, 255, 255, 1)");
            grad.addColorStop(0.5, "rgba(255, 255, 255, 0.72)");
            grad.addColorStop(0.82, "rgba(255, 255, 255, 0.25)");
            grad.addColorStop(1, "rgba(255, 255, 255, 0)");
            ctx.fillStyle = grad;
            ctx.fillRect(0, 0, 192, 192);
        });

        // Mask kerucut senter (arah default: KANAN / angle 0, origin di kiri tengah)
        makeCanvas(scene, "flash-cone", 280, 200, (ctx) => {
            const cy = 100;
            const grad = ctx.createRadialGradient(14, cy, 4, 150, cy, 175);
            grad.addColorStop(0, "rgba(255, 255, 255, 1)");
            grad.addColorStop(0.48, "rgba(255, 255, 255, 0.92)");
            grad.addColorStop(0.82, "rgba(255, 255, 255, 0.35)");
            grad.addColorStop(1, "rgba(255, 255, 255, 0)");

            ctx.save();
            ctx.beginPath();
            ctx.moveTo(0, cy);
            ctx.arc(0, cy, 275, -0.44, 0.44);
            ctx.closePath();
            ctx.clip();
            ctx.fillStyle = grad;
            ctx.fillRect(0, 0, 280, 200);
            ctx.restore();
        });

        // --- IKON INVENTORY (24x24) ---
        makeCanvas(scene, "icon-battery", 24, 24, (ctx) => {
            px(ctx, "#0b0c10", 6, 3, 12, 18);
            px(ctx, "#a8b0b8", 9, 2, 6, 3);
            px(ctx, "#2b2f38", 7, 5, 10, 15);
            px(ctx, "#c98b2c", 7, 5, 10, 6);
            px(ctx, "#e0b44c", 9, 7, 6, 2);
            px(ctx, "#52a362", 11, 13, 2, 4);
            px(ctx, "#52a362", 10, 14, 4, 2);
        });

        makeCanvas(scene, "icon-medkit", 24, 24, (ctx) => {
            px(ctx, "#101214", 3, 5, 18, 15);
            px(ctx, "#99a3a8", 9, 3, 6, 3);
            px(ctx, "#d1d6d9", 4, 6, 16, 13);
            px(ctx, "#b83232", 10, 9, 4, 8);
            px(ctx, "#b83232", 8, 11, 8, 4);
        });

        makeCanvas(scene, "icon-key", 24, 24, (ctx) => {
            px(ctx, "#8c703b", 5, 8, 7, 7);
            px(ctx, "#1b1d24", 7, 10, 3, 3);
            px(ctx, "#b5924c", 12, 11, 8, 2);
            px(ctx, "#b5924c", 16, 13, 2, 3);
            px(ctx, "#b5924c", 19, 13, 1, 2);
        });

        makeCanvas(scene, "icon-key-gold", 24, 24, (ctx) => {
            px(ctx, "#c99d3b", 4, 7, 8, 8);
            px(ctx, "#f0ca65", 5, 8, 6, 6);
            px(ctx, "#1b1d24", 7, 10, 2, 2);
            px(ctx, "#e0b64f", 12, 10, 9, 3);
            px(ctx, "#e0b64f", 16, 13, 2, 4);
            px(ctx, "#e0b64f", 19, 13, 2, 3);
        });

        makeCanvas(scene, "icon-crowbar", 24, 24, (ctx) => {
            px(ctx, "#782b2b", 6, 16, 10, 3);
            px(ctx, "#9e3b3b", 8, 14, 6, 3);
            px(ctx, "#8c949e", 14, 7, 3, 9);
            px(ctx, "#adb5bf", 12, 5, 6, 3);
            px(ctx, "#adb5bf", 11, 6, 2, 2);
        });

        makeCanvas(scene, "icon-locket", 24, 24, (ctx) => {
            px(ctx, "#757e8a", 8, 3, 8, 4);
            px(ctx, "#a3aebc", 6, 7, 12, 13);
            px(ctx, "#cbd6e3", 8, 9, 8, 9);
            px(ctx, "#73424a", 10, 11, 4, 5);
        });

        makeCanvas(scene, "icon-talisman", 24, 24, (ctx) => {
            px(ctx, "#4a3321", 6, 4, 12, 16);
            px(ctx, "#6e4d32", 8, 6, 8, 12);
            px(ctx, "#cfa34e", 11, 8, 2, 8);
            px(ctx, "#cfa34e", 9, 11, 6, 2);
        });

        makeCanvas(scene, "icon-note", 24, 24, (ctx) => {
            px(ctx, "#211e19", 4, 3, 16, 18);
            px(ctx, "#cfc6ad", 5, 4, 14, 16);
            px(ctx, "#8a806c", 7, 7, 10, 1);
            px(ctx, "#8a806c", 7, 10, 10, 1);
            px(ctx, "#8a806c", 7, 13, 8, 1);
            px(ctx, "#942e2e", 7, 16, 6, 1);
        });
    }

    // =====================================================
    // 5. MENU BACKDROP, FILM GRAIN, VIGNETTE & ENDING THUMBNAILS
    // =====================================================
    function generateMenuAndEndingTextures(scene) {
        // Subtle monochrome film grain (128x128 tileable)
        makeCanvas(scene, "ui-grain", 128, 128, (ctx) => {
            for (let y = 0; y < 128; y += 2) {
                for (let x = 0; x < 128; x += 2) {
                    const v = Math.floor(Math.random() * 255);
                    if (Math.random() < 0.45) {
                        ctx.fillStyle = `rgba(${v},${v},${v},0.16)`;
                        ctx.fillRect(x, y, 2, 2);
                    }
                }
            }
        });

        // Vignette overlay
        makeCanvas(scene, "ui-vignette", 256, 256, (ctx) => {
            const grad = ctx.createRadialGradient(128, 128, 60, 128, 128, 155);
            grad.addColorStop(0, "rgba(0, 0, 0, 0)");
            grad.addColorStop(0.65, "rgba(4, 5, 8, 0.25)");
            grad.addColorStop(1, "rgba(3, 4, 7, 0.78)");
            ctx.fillStyle = grad;
            ctx.fillRect(0, 0, 256, 256);
        });

        // Soft warm window glow for slow flicker
        makeCanvas(scene, "bg-window-glow", 32, 32, (ctx) => {
            const grad = ctx.createRadialGradient(16, 16, 2, 16, 16, 15);
            grad.addColorStop(0, "rgba(235, 185, 105, 0.92)");
            grad.addColorStop(0.45, "rgba(185, 120, 62, 0.45)");
            grad.addColorStop(1, "rgba(0, 0, 0, 0)");
            ctx.fillStyle = grad;
            ctx.fillRect(0, 0, 32, 32);
        });

        // Pixel fog strip
        makeCanvas(scene, "bg-fog-strip", 256, 64, (ctx) => {
            for (let i = 0; i < 18; i++) {
                const cx = (i * 29 + 14) % 256;
                const cy = 34 + (i % 3) * 8;
                const r = 24 + (i % 4) * 6;
                const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, r);
                g.addColorStop(0, "rgba(130, 145, 165, 0.14)");
                g.addColorStop(1, "rgba(130, 145, 165, 0)");
                ctx.fillStyle = g;
                ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
            }
        });

        // Abandoned old house at night (320x180 crisp pixel art)
        makeCanvas(scene, "bg-house-pixel", 320, 180, (ctx) => {
            // Sky gradient bands (pixelated bands)
            const skyBands = ["#040509", "#070910", "#0b0e17", "#101420", "#141926"];
            skyBands.forEach((col, i) => {
                px(ctx, col, 0, i * 26, 320, 26);
            });

            // Pale moon behind thin cloud streaks
            px(ctx, "#232a3b", 44, 20, 24, 24);
            px(ctx, "#3d485e", 46, 22, 20, 20);
            px(ctx, "#8c96a8", 48, 24, 16, 16);
            px(ctx, "#b8c0cf", 50, 26, 12, 12);
            px(ctx, "#101420", 40, 31, 34, 3);
            px(ctx, "#0b0e17", 48, 23, 22, 2);

            // Distant pine / dead trees silhouette (left & right)
            const treeXs = [8, 20, 34, 52, 70, 250, 268, 286, 302];
            treeXs.forEach((tx, idx) => {
                const h = 42 + (idx % 3) * 14;
                const base = 132;
                px(ctx, "#07090e", tx, base - h, 3, h);
                for (let step = 0; step < h - 8; step += 6) {
                    const span = Math.floor(step * 0.42) + 2;
                    px(ctx, "#07090e", tx - span, base - h + step, span * 2 + 3, 4);
                }
            });

            // Dead gnarled tree near left foreground
            px(ctx, "#06070b", 26, 86, 5, 58);
            px(ctx, "#06070b", 18, 96, 10, 3);
            px(ctx, "#06070b", 14, 88, 5, 8);
            px(ctx, "#06070b", 30, 92, 12, 3);
            px(ctx, "#06070b", 40, 84, 4, 9);

            // Ground & wet path
            px(ctx, "#06070a", 0, 130, 320, 50);
            px(ctx, "#0b0d12", 0, 134, 320, 8);
            // Muddy path leading to porch
            px(ctx, "#111319", 150, 134, 24, 46);
            px(ctx, "#151820", 154, 134, 16, 46);

            // Old two-story house (centered around x: 102..224)
            // Chimney
            px(ctx, "#0e1017", 196, 38, 12, 32);
            px(ctx, "#171a24", 195, 36, 14, 4);

            // Main roof & attic gable
            for (let r = 0; r < 24; r++) {
                px(ctx, "#0b0d13", 104 + r * 2, 66 - r, 116 - r * 4, 2);
            }
            px(ctx, "#141720", 146, 50, 32, 22);
            // Attic circular/arched vent window
            px(ctx, "#07080c", 158, 56, 8, 9);
            px(ctx, "#2b2723", 160, 58, 4, 5);

            // Upper floor wall
            px(ctx, "#11131b", 108, 68, 108, 34);
            // Lower floor wall
            px(ctx, "#0e1017", 104, 102, 116, 32);
            // Wood siding lines
            for (let sy = 72; sy < 132; sy += 4) {
                px(ctx, "#171a24", 108, sy, 108, 1);
            }

            // Porch roof & pillars
            px(ctx, "#08090e", 118, 98, 88, 5);
            px(ctx, "#181b24", 122, 103, 4, 29);
            px(ctx, "#181b24", 144, 103, 3, 29);
            px(ctx, "#181b24", 177, 103, 3, 29);
            px(ctx, "#181b24", 198, 103, 4, 29);
            // Porch steps
            px(ctx, "#14161e", 148, 130, 28, 4);
            px(ctx, "#1a1d26", 150, 127, 24, 3);

            // Front door (boarded)
            px(ctx, "#07080c", 156, 108, 12, 20);
            px(ctx, "#291c15", 155, 114, 14, 2);
            px(ctx, "#291c15", 155, 120, 14, 2);

            // Windows (dark frames, dim amber/blue inner glow)
            const drawWindow = (wx, wy, w, h, lit) => {
                px(ctx, "#06070b", wx - 1, wy - 1, w + 2, h + 2);
                px(ctx, lit ? "#6b502a" : "#151c29", wx, wy, w, h);
                if (lit) {
                    px(ctx, "#b88a48", wx + 1, wy + 1, w - 2, h - 2);
                }
                // Crossbar mullions
                px(ctx, "#090a0f", wx + Math.floor(w / 2), wy, 1, h);
                px(ctx, "#090a0f", wx, wy + Math.floor(h / 2), w, 1);
            };

            drawWindow(120, 74, 12, 16, false);
            drawWindow(156, 74, 12, 16, true);   // Upstairs center lit dimly
            drawWindow(192, 74, 12, 16, false);
            drawWindow(126, 109, 12, 14, true);  // Living room lit dimly
            drawWindow(184, 109, 12, 14, false);

            // Broken wooden fence across foreground
            px(ctx, "#08090e", 0, 142, 142, 3);
            px(ctx, "#08090e", 182, 142, 138, 3);
            for (let fx = 6; fx < 316; fx += 14) {
                if (fx > 140 && fx < 182) continue;
                px(ctx, "#0b0d14", fx, 135, 3, 18);
            }

            // Silhouette of Elias standing in foreground rain looking at house
            const ex = 94;
            const ey = 141;
            px(ctx, "#050609", ex - 2, ey, 6, 9);       // coat
            px(ctx, "#050609", ex - 1, ey - 5, 4, 5);   // head
            px(ctx, "#050609", ex - 2, ey + 9, 2, 7);   // left leg
            px(ctx, "#050609", ex + 1, ey + 9, 2, 7);   // right leg
            px(ctx, "#050609", ex + 4, ey + 3, 4, 2);   // arm holding flashlight
            // Subtle dim beam hint
            ctx.fillStyle = "rgba(210, 195, 140, 0.14)";
            ctx.beginPath();
            ctx.moveTo(ex + 8, ey + 4);
            ctx.lineTo(ex + 38, ey - 6);
            ctx.lineTo(ex + 38, ey + 14);
            ctx.closePath();
            ctx.fill();
        });

        // Ending Gallery Thumbnail: LOCKED
        makeCanvas(scene, "thumb-ending-locked", 160, 96, (ctx) => {
            px(ctx, "#07080c", 0, 0, 160, 96);
            for (let y = 4; y < 92; y += 4) {
                px(ctx, "#0c0e14", 4, y, 152, 1);
            }
            // Padlock silhouette
            px(ctx, "#1c1f29", 68, 28, 24, 18);
            px(ctx, "#07080c", 72, 32, 16, 14);
            px(ctx, "#232632", 62, 42, 36, 26);
            px(ctx, "#0b0c10", 78, 50, 4, 8);
            px(ctx, "#0b0c10", 77, 50, 6, 4);
        });

        // Ending Gallery Thumbnail: BAD ENDING — NEVER LEAVE (11:47)
        makeCanvas(scene, "thumb-ending-bad", 160, 96, (ctx) => {
            px(ctx, "#090608", 0, 0, 160, 96);
            px(ctx, "#140b0e", 10, 10, 140, 76);
            // Dark hallway perspective
            px(ctx, "#050407", 54, 16, 52, 68);
            // Grandfather clock silhouette & crimson glow
            px(ctx, "#241317", 68, 22, 24, 58);
            px(ctx, "#8c2329", 72, 27, 16, 16);
            px(ctx, "#14090b", 74, 29, 12, 12);
            // Clock hands frozen at 11:47
            px(ctx, "#d46a6a", 79, 31, 2, 5);
            px(ctx, "#d46a6a", 75, 36, 5, 2);
            // Shadow figure in doorway
            px(ctx, "#030204", 112, 36, 12, 44);
            px(ctx, "#99262c", 116, 44, 2, 2);
            px(ctx, "#99262c", 120, 44, 2, 2);
        });

        // Ending Gallery Thumbnail: NORMAL ENDING — ESCAPE
        makeCanvas(scene, "thumb-ending-normal", 160, 96, (ctx) => {
            px(ctx, "#0b1019", 0, 0, 160, 56);
            px(ctx, "#16202e", 0, 26, 160, 30);
            px(ctx, "#07090d", 0, 56, 160, 40);
            // House receding in background
            px(ctx, "#0a0c12", 18, 24, 46, 36);
            px(ctx, "#0d1018", 14, 22, 54, 6);
            // Elias walking away in rain
            px(ctx, "#050609", 96, 46, 8, 16);
            px(ctx, "#050609", 97, 39, 6, 7);
            // Cold rain streaks
            for (let i = 0; i < 24; i++) {
                px(ctx, "rgba(155, 175, 200, 0.35)", (i * 17) % 156, (i * 13) % 86, 1, 6);
            }
        });

        // Ending Gallery Thumbnail: TRUE ENDING — THE LAST NIGHT
        makeCanvas(scene, "thumb-ending-true", 160, 96, (ctx) => {
            px(ctx, "#131b29", 0, 0, 160, 30);
            px(ctx, "#233042", 0, 30, 160, 20);
            px(ctx, "#3d4654", 0, 50, 160, 14);
            px(ctx, "#0d1016", 0, 64, 160, 32);
            // Warm dawn horizon glow
            px(ctx, "#8c6d46", 44, 48, 72, 12);
            px(ctx, "#c9a468", 60, 52, 40, 8);
            // Quiet house silhouette on left
            px(ctx, "#0a0c12", 18, 34, 42, 32);
            // Peaceful silhouette & glowing locket motif
            px(ctx, "#090b10", 104, 44, 10, 22);
            px(ctx, "#e6c778", 122, 22, 10, 12);
            px(ctx, "#fff0bd", 125, 25, 4, 6);
        });
    }

    // =====================================================
    // 6. HORROR ENTITIES: THE HOLLOW, THE ECHO, SHADOWS & JUMPSCARE
    // =====================================================
    function generateHorrorTextures(scene) {
        // --- THE HOLLOW (28x44 tall, hunched, elongated arms, pale eyes) ---
        const drawHollow = (ctx, pose) => {
            const C = {
                shadow: "rgba(3, 3, 6, 0.65)",
                core: "#07060b",
                mid: "#13111c",
                edge: "#201c2b",
                eyes: pose.eyeColor || "#cad4e0",
                claw: "#2f2a3b"
            };

            const headX = pose.headX || 0;
            const headY = pose.headY || 0;
            const bodyY = pose.bodyY || 0;
            const leanX = pose.leanX || 0;
            const legL = pose.legL || 0;
            const legR = pose.legR || 0;
            const armLY = pose.armLY || 0;
            const armRY = pose.armRY || 0;
            const armSpread = pose.armSpread || 0;

            // Ground shadow
            px(ctx, C.shadow, 7, 40, 14, 3);

            if (pose.dissolve) {
                for (let y = 4; y < 40; y += 2) {
                    for (let x = 6; x < 22; x += 2) {
                        if (Math.random() < pose.dissolve) {
                            px(ctx, y % 4 === 0 ? C.mid : C.core, x, y, 2, 2);
                        }
                    }
                }
                return;
            }

            // Thin crooked legs
            px(ctx, C.core, 9, 27 + legL, 3, 13 - legL);
            px(ctx, C.mid, 10, 28 + legL, 1, 10);
            px(ctx, C.core, 16, 27 + legR, 3, 13 - legR);
            px(ctx, C.mid, 17, 28 + legR, 1, 10);

            // Hunched gaunt torso
            px(ctx, C.core, 8 + leanX, 13 + bodyY, 12, 16);
            px(ctx, C.mid, 9 + leanX, 14 + bodyY, 10, 12);
            px(ctx, C.edge, 10 + leanX, 13 + bodyY, 8, 3); // hunched shoulders

            // Elongated arms (hanging low past knees or reaching forward)
            const lArmX = 4 + leanX - armSpread;
            const rArmX = 20 + leanX + armSpread;
            px(ctx, C.core, lArmX, 14 + bodyY + armLY, 3, 18);
            px(ctx, C.mid, lArmX + 1, 15 + bodyY + armLY, 1, 14);
            px(ctx, C.claw, lArmX, 32 + bodyY + armLY, 2, 3);

            px(ctx, C.core, rArmX, 14 + bodyY + armRY, 3, 18);
            px(ctx, C.mid, rArmX + 1, 15 + bodyY + armRY, 1, 14);
            px(ctx, C.claw, rArmX + 1, 32 + bodyY + armRY, 2, 3);

            // Unnaturally tilted / featureless dark head
            const hx = 9 + leanX + headX;
            const hy = 3 + bodyY + headY;
            px(ctx, C.core, hx, hy, 10, 11);
            px(ctx, C.mid, hx + 1, hy + 1, 8, 9);
            px(ctx, C.edge, hx + 2, hy + 1, 6, 2);

            // Faint pale pinprick eyes (unless shielding face when stunned)
            if (!pose.hideEyes) {
                px(ctx, C.eyes, hx + 2, hy + 5, 2, 1);
                px(ctx, C.eyes, hx + 6, hy + 6, 2, 1);
            }
        };

        const hollowFrames = [
            { key: "hollow-idle-0", headX: -1, headY: 0, bodyY: 0, armLY: 0, armRY: 1 },
            { key: "hollow-idle-1", headX: 0, headY: 1, bodyY: 1, armLY: 1, armRY: 0 },
            { key: "hollow-walk-0", headX: -1, bodyY: 0, legL: -2, legR: 1, armLY: 2, armRY: -2 },
            { key: "hollow-walk-1", headX: 0, bodyY: 1, legL: 0, legR: 0, armLY: 0, armRY: 0 },
            { key: "hollow-walk-2", headX: 1, bodyY: 0, legL: 1, legR: -2, armLY: -2, armRY: 2 },
            { key: "hollow-walk-3", headX: 0, bodyY: 1, legL: 0, legR: 0, armLY: 0, armRY: 0 },
            { key: "hollow-detect-0", headX: 0, headY: -2, bodyY: -1, armSpread: 2, armLY: -2, armRY: -2, eyeColor: "#f0d0d0" },
            { key: "hollow-look-0", headX: -2, headY: 0, bodyY: 0, armLY: 0, armRY: 1 },
            { key: "hollow-look-1", headX: 2, headY: 0, bodyY: 0, armLY: 1, armRY: 0 },
            { key: "hollow-chase-0", leanX: 1, headY: -1, bodyY: -1, legL: -3, legR: 2, armSpread: 2, armLY: -4, armRY: -2, eyeColor: "#e68585" },
            { key: "hollow-chase-1", leanX: 2, headY: 0, bodyY: 0, legL: 0, legR: -2, armSpread: 3, armLY: -3, armRY: -4, eyeColor: "#f29b9b" },
            { key: "hollow-chase-2", leanX: 1, headY: -1, bodyY: -1, legL: 2, legR: -3, armSpread: 2, armLY: -2, armRY: -4, eyeColor: "#e68585" },
            { key: "hollow-chase-3", leanX: 2, headY: 0, bodyY: 0, legL: -2, legR: 0, armSpread: 3, armLY: -4, armRY: -3, eyeColor: "#f29b9b" },
            { key: "hollow-attack-0", leanX: 2, headY: -1, bodyY: -1, armSpread: 4, armLY: -7, armRY: -7, eyeColor: "#ff7070" },
            { key: "hollow-attack-1", leanX: 3, headY: 1, bodyY: 2, armSpread: 3, armLY: -3, armRY: -3, eyeColor: "#ff5252" },
            { key: "hollow-search-0", headX: -2, headY: 3, bodyY: 3, armLY: 1, armRY: 2, eyeColor: "#d9c29c" },
            { key: "hollow-search-1", headX: 2, headY: 3, bodyY: 3, armLY: 2, armRY: 1, eyeColor: "#d9c29c" },
            { key: "hollow-stunned-0", leanX: -2, headX: -1, headY: 1, bodyY: 1, armSpread: 1, armLY: -8, armRY: -8, hideEyes: true },
            { key: "hollow-stunned-1", leanX: -1, headX: 1, headY: 2, bodyY: 2, armSpread: 1, armLY: -7, armRY: -9, hideEyes: true },
            { key: "hollow-disappear-0", dissolve: 0.65 },
            { key: "hollow-disappear-1", dissolve: 0.28 }
        ];

        hollowFrames.forEach((pose) => {
            makeCanvas(scene, pose.key, 28, 44, (ctx) => drawHollow(ctx, pose));
        });

        // Faint eyes sprite rendered over darkness
        makeCanvas(scene, "hollow-eyes", 14, 6, (ctx) => {
            px(ctx, "rgba(218, 226, 238, 0.85)", 3, 2, 2, 2);
            px(ctx, "rgba(218, 226, 238, 0.85)", 9, 2, 2, 2);
        });

        // --- THE ECHO (MARA) (24x38 pale ghostly young woman) ---
        const drawEcho = (ctx, pose) => {
            const b = pose.bob || 0;
            const turn = pose.turn || 0;
            // Soft ghostly base
            px(ctx, "rgba(170, 192, 218, 0.16)", 5, 33, 14, 3);
            // Simple pale dress
            px(ctx, "rgba(182, 198, 218, 0.45)", 7, 15 + b, 10, 18);
            px(ctx, "rgba(212, 224, 238, 0.62)", 8, 16 + b, 8, 14);
            px(ctx, "rgba(145, 162, 184, 0.40)", 6, 26 + b, 12, 7);
            // Delicate arms
            px(ctx, "rgba(205, 216, 230, 0.55)", 5, 16 + b, 2, 9);
            px(ctx, "rgba(205, 216, 230, 0.55)", 17, 16 + b, 2, 9);
            // Head & long hair framing face
            px(ctx, "rgba(215, 225, 238, 0.65)", 8 + turn, 6 + b, 8, 9);
            px(ctx, "rgba(38, 44, 58, 0.72)", 7 + turn, 5 + b, 10, 4);
            px(ctx, "rgba(38, 44, 58, 0.68)", 7 + turn, 8 + b, 2, 11);
            px(ctx, "rgba(38, 44, 58, 0.68)", 15 + turn, 8 + b, 2, 11);
            // Obscured dark eye hollows
            px(ctx, "rgba(22, 26, 36, 0.65)", 10 + turn, 10 + b, 1, 2);
            px(ctx, "rgba(22, 26, 36, 0.65)", 13 + turn, 10 + b, 1, 2);
        };

        makeCanvas(scene, "echo-idle-0", 24, 38, (ctx) => drawEcho(ctx, { bob: 0, turn: 0 }));
        makeCanvas(scene, "echo-idle-1", 24, 38, (ctx) => drawEcho(ctx, { bob: -1, turn: 0 }));
        makeCanvas(scene, "echo-turn-0", 24, 38, (ctx) => drawEcho(ctx, { bob: 0, turn: 1 }));

        // --- SHADOW FIGURES (24x40) ---
        makeCanvas(scene, "shadow-figure-0", 24, 40, (ctx) => {
            px(ctx, "rgba(4, 4, 8, 0.85)", 8, 4, 8, 9);
            px(ctx, "rgba(4, 4, 8, 0.88)", 6, 13, 12, 16);
            px(ctx, "rgba(4, 4, 8, 0.78)", 4, 14, 2, 14);
            px(ctx, "rgba(4, 4, 8, 0.78)", 18, 14, 2, 14);
            px(ctx, "rgba(4, 4, 8, 0.82)", 7, 29, 4, 10);
            px(ctx, "rgba(4, 4, 8, 0.82)", 13, 29, 4, 10);
        });
        makeCanvas(scene, "shadow-figure-1", 24, 40, (ctx) => {
            px(ctx, "rgba(4, 4, 8, 0.82)", 9, 4, 8, 9);
            px(ctx, "rgba(4, 4, 8, 0.86)", 6, 13, 12, 16);
            px(ctx, "rgba(4, 4, 8, 0.75)", 5, 14, 2, 13);
            px(ctx, "rgba(4, 4, 8, 0.75)", 18, 14, 2, 13);
            px(ctx, "rgba(4, 4, 8, 0.80)", 6, 29, 4, 10);
            px(ctx, "rgba(4, 4, 8, 0.80)", 14, 29, 4, 10);
        });

        // --- JUMPSCARE CLOSEUP FACE (160x160 pixel art) ---
        makeCanvas(scene, "jumpscare-hollow-face", 160, 160, (ctx) => {
            px(ctx, "#040306", 0, 0, 160, 160);
            // Jagged head silhouette slightly tilted
            px(ctx, "#0d0b12", 34, 16, 92, 126);
            px(ctx, "#171420", 42, 24, 76, 108);
            // Deep hollow eye sockets
            px(ctx, "#020204", 46, 52, 26, 24);
            px(ctx, "#020204", 88, 56, 26, 24);
            // Pinprick pale glowing eyes
            px(ctx, "#d8dee8", 56, 62, 6, 6);
            px(ctx, "#ffffff", 58, 64, 2, 2);
            px(ctx, "#d8dee8", 98, 66, 6, 6);
            px(ctx, "#ffffff", 100, 68, 2, 2);
            // Torn shadow mouth void
            px(ctx, "#030205", 58, 96, 44, 28);
            px(ctx, "#261a20", 62, 98, 36, 4);
            px(ctx, "#1e161d", 64, 118, 32, 4);
            // VHS distortion lines
            for (let y = 8; y < 156; y += 6) {
                px(ctx, "rgba(255,255,255,0.06)", 0, y, 160, 1);
            }
        });
    }

    function generateAllTextures(scene) {
        generatePlayerTextures(scene);
        generateTileTextures(scene);
        generateDecorAndFurnitureTextures(scene);
        generateGameplayTextures(scene);
        generateMenuAndEndingTextures(scene);
        generateHorrorTextures(scene);
    }

    function getGenerationBatches() {
        return [
            { label: "Generating character sprites...", run: generatePlayerTextures },
            { label: "Generating house tiles...", run: generateTileTextures },
            { label: "Generating rooms & furniture...", run: generateDecorAndFurnitureTextures },
            { label: "Generating tools & lighting...", run: generateGameplayTextures },
            { label: "Generating atmospheric backdrops...", run: generateMenuAndEndingTextures },
            { label: "Generating horror entities...", run: generateHorrorTextures }
        ];
    }

    TLN.TextureGenerator = {
        generateAllTextures,
        getGenerationBatches
    };
})(window);
