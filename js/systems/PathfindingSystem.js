(function (global) {
    "use strict";

    const TLN = (global.TLN = global.TLN || {});

    class PathfindingSystem {
        constructor(scene) {
            this.scene = scene;
            const MapData = TLN.HouseMapData;
            this.TILE = MapData.TILE_SIZE;
            this.COLS = MapData.MAP_COLS;
            this.ROWS = MapData.MAP_ROWS;

            this.staticBlocked = [];
            this._buildStaticGrid();
        }

        _buildStaticGrid() {
            const MapData = TLN.HouseMapData;
            const grid = MapData.buildTileGrid();
            const isSolid = (code) => code === 0 || code >= 10;

            for (let r = 0; r < this.ROWS; r++) {
                const row = new Uint8Array(this.COLS);
                for (let c = 0; c < this.COLS; c++) {
                    row[c] = isSolid(grid[r][c]) ? 1 : 0;
                }
                this.staticBlocked.push(row);
            }

            // Mark furniture collider boxes as blocked (shrunk slightly by 3px so narrow gaps stay navigable)
            MapData.FURNITURE.forEach((item) => {
                const px = Math.round(item.x * this.TILE);
                const py = Math.round(item.y * this.TILE);
                const wPx = Math.round(item.w * this.TILE);
                const hPx = Math.round(item.h * this.TILE);
                const padTop = Math.round((item.colPadTop ?? 0.35) * hPx);
                const colH = Math.max(10, hPx - padTop);
                const colW = Math.max(12, wPx - 4);

                const left = px + 4;
                const right = px + colW - 2;
                const top = py + padTop + 2;
                const bottom = py + padTop + colH - 2;

                const c1 = Math.max(0, Math.floor(left / this.TILE));
                const c2 = Math.min(this.COLS - 1, Math.floor(right / this.TILE));
                const r1 = Math.max(0, Math.floor(top / this.TILE));
                const r2 = Math.min(this.ROWS - 1, Math.floor(bottom / this.TILE));

                for (let r = r1; r <= r2; r++) {
                    for (let c = c1; c <= c2; c++) {
                        // Never block doorway tiles
                        if (!this._isDoorwayTile(c, r)) {
                            this.staticBlocked[r][c] = 1;
                        }
                    }
                }
            });
        }

        _isDoorwayTile(tx, ty) {
            const doors = TLN.HouseMapData.DOORWAYS;
            for (let i = 0; i < doors.length; i++) {
                const d = doors[i];
                if (tx >= d.x1 && tx <= d.x2 && ty >= d.y1 && ty <= d.y2) {
                    return true;
                }
            }
            return false;
        }

        _getDoorAtTile(tx, ty) {
            if (!this.scene || !this.scene.interactions) return null;
            const doors = this.scene.interactions.doors;
            for (let i = 0; i < doors.length; i++) {
                const d = doors[i];
                if (tx >= d.x && tx < d.x + (d.w || 2) && ty >= d.y && ty < d.y + (d.h || 2)) {
                    return d;
                }
            }
            return null;
        }

        isTileWalkable(tx, ty, allowUnlockedClosedDoors = true) {
            if (tx < 0 || tx >= this.COLS || ty < 0 || ty >= this.ROWS) return false;
            if (this.staticBlocked[ty][tx]) return false;

            const door = this._getDoorAtTile(tx, ty);
            if (door && !door.isOpen) {
                if (door.locked) return false;
                return !!allowUnlockedClosedDoors;
            }
            return true;
        }

        isWorldPointOpaque(wx, wy) {
            const tx = Math.floor(wx / this.TILE);
            const ty = Math.floor(wy / this.TILE);
            if (tx < 0 || tx >= this.COLS || ty < 0 || ty >= this.ROWS) return true;
            const MapData = TLN.HouseMapData;
            const grid = this._rawGrid || (this._rawGrid = MapData.buildTileGrid());
            const code = grid[ty][tx];
            if (code === 0 || code >= 10) return true;

            const door = this._getDoorAtTile(tx, ty);
            if (door && !door.isOpen) {
                // Closed doors block vision & flashlight beam
                const doorCenterY = door.cy;
                if (Math.abs(wy - doorCenterY) < 14) return true;
            }
            return false;
        }

        hasLineOfSight(x1, y1, x2, y2) {
            const dist = Phaser.Math.Distance.Between(x1, y1, x2, y2);
            const steps = Math.max(2, Math.ceil(dist / 10));
            for (let i = 1; i < steps; i++) {
                const t = i / steps;
                const sx = x1 + (x2 - x1) * t;
                const sy = y1 + (y2 - y1) * t;
                if (this.isWorldPointOpaque(sx, sy)) {
                    return false;
                }
            }
            return true;
        }

        countWallSeparations(x1, y1, x2, y2) {
            const dist = Phaser.Math.Distance.Between(x1, y1, x2, y2);
            const steps = Math.max(2, Math.ceil(dist / 16));
            let hits = 0;
            let inWall = false;
            for (let i = 1; i < steps; i++) {
                const t = i / steps;
                const sx = x1 + (x2 - x1) * t;
                const sy = y1 + (y2 - y1) * t;
                const opaque = this.isWorldPointOpaque(sx, sy);
                if (opaque && !inWall) {
                    hits++;
                    inWall = true;
                } else if (!opaque) {
                    inWall = false;
                }
            }
            return hits;
        }

        _nearestWalkableTile(tx, ty, allowUnlockedClosedDoors) {
            if (this.isTileWalkable(tx, ty, allowUnlockedClosedDoors)) {
                return { tx, ty };
            }
            for (let r = 1; r <= 3; r++) {
                for (let dy = -r; dy <= r; dy++) {
                    for (let dx = -r; dx <= r; dx++) {
                        const nx = tx + dx;
                        const ny = ty + dy;
                        if (this.isTileWalkable(nx, ny, allowUnlockedClosedDoors)) {
                            return { tx: nx, ty: ny };
                        }
                    }
                }
            }
            return { tx, ty };
        }

        findPath(wx1, wy1, wx2, wy2, allowUnlockedClosedDoors = true) {
            const start = this._nearestWalkableTile(
                Math.floor(wx1 / this.TILE),
                Math.floor(wy1 / this.TILE),
                allowUnlockedClosedDoors
            );
            const goal = this._nearestWalkableTile(
                Math.floor(wx2 / this.TILE),
                Math.floor(wy2 / this.TILE),
                allowUnlockedClosedDoors
            );

            if (start.tx === goal.tx && start.ty === goal.ty) {
                return [{ x: wx2, y: wy2 }];
            }

            const total = this.COLS * this.ROWS;
            const gScore = new Float32Array(total).fill(Infinity);
            const fScore = new Float32Array(total).fill(Infinity);
            const cameFrom = new Int32Array(total).fill(-1);
            const closed = new Uint8Array(total);

            const idxOf = (x, y) => y * this.COLS + x;
            const startIdx = idxOf(start.tx, start.ty);
            const goalIdx = idxOf(goal.tx, goal.ty);

            gScore[startIdx] = 0;
            fScore[startIdx] = Math.abs(goal.tx - start.tx) + Math.abs(goal.ty - start.ty);
            const open = [startIdx];

            const dirs = [
                [1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1],
                [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]
            ];

            let iterations = 0;
            while (open.length > 0 && iterations < 1200) {
                iterations++;
                let bestPos = 0;
                for (let i = 1; i < open.length; i++) {
                    if (fScore[open[i]] < fScore[open[bestPos]]) {
                        bestPos = i;
                    }
                }
                const current = open[bestPos];
                if (current === goalIdx) {
                    return this._reconstructWorldPath(cameFrom, current, wx2, wy2);
                }

                open.splice(bestPos, 1);
                closed[current] = 1;

                const cx = current % this.COLS;
                const cy = Math.floor(current / this.COLS);

                for (let i = 0; i < dirs.length; i++) {
                    const [dx, dy, cost] = dirs[i];
                    const nx = cx + dx;
                    const ny = cy + dy;
                    if (!this.isTileWalkable(nx, ny, allowUnlockedClosedDoors)) continue;

                    // Prevent cutting wall corners on diagonals
                    if (dx !== 0 && dy !== 0) {
                        if (!this.isTileWalkable(cx + dx, cy, allowUnlockedClosedDoors) ||
                            !this.isTileWalkable(cx, cy + dy, allowUnlockedClosedDoors)) {
                            continue;
                        }
                    }

                    const nIdx = idxOf(nx, ny);
                    if (closed[nIdx]) continue;

                    const door = this._getDoorAtTile(nx, ny);
                    const doorPenalty = door && !door.isOpen ? 1.5 : 0;
                    const tentativeG = gScore[current] + cost + doorPenalty;

                    if (tentativeG < gScore[nIdx]) {
                        cameFrom[nIdx] = current;
                        gScore[nIdx] = tentativeG;
                        fScore[nIdx] = tentativeG + Math.hypot(goal.tx - nx, goal.ty - ny);
                        if (!open.includes(nIdx)) {
                            open.push(nIdx);
                        }
                    }
                }
            }

            return [];
        }

        _reconstructWorldPath(cameFrom, current, finalX, finalY) {
            const path = [];
            let cur = current;
            while (cur !== -1) {
                const tx = cur % this.COLS;
                const ty = Math.floor(cur / this.COLS);
                path.push({
                    x: tx * this.TILE + this.TILE * 0.5,
                    y: ty * this.TILE + this.TILE * 0.5
                });
                cur = cameFrom[cur];
            }
            path.reverse();
            if (path.length > 1) path.shift(); // skip current tile center
            if (path.length > 0) {
                path[path.length - 1] = { x: finalX, y: finalY };
            }
            return path;
        }
    }

    TLN.PathfindingSystem = PathfindingSystem;
})(window);
