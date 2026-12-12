(function (global) {
    "use strict";

    const TLN = (global.TLN = global.TLN || {});

    class InventorySystem {
        constructor(scene) {
            this.scene = scene;
            this.items = [];
            this.flags = {};
            this.hp = 100;
            this.maxHp = 100;
        }

        getItemDef(itemId) {
            return TLN.StoryData.ITEMS[itemId] || null;
        }

        addItem(itemId, qty = 1) {
            const def = this.getItemDef(itemId);
            if (!def) return false;

            if (def.stackable) {
                const existing = this.items.find(i => i.id === itemId);
                if (existing) {
                    existing.qty += qty;
                } else {
                    this.items.push({ id: itemId, qty });
                }
            } else {
                if (!this.hasItem(itemId)) {
                    this.items.push({ id: itemId, qty: 1 });
                }
            }
            this.emitChange();
            return true;
        }

        removeItem(itemId, qty = 1) {
            const idx = this.items.findIndex(i => i.id === itemId);
            if (idx === -1) return false;
            this.items[idx].qty -= qty;
            if (this.items[idx].qty <= 0) {
                this.items.splice(idx, 1);
            }
            this.emitChange();
            return true;
        }

        hasItem(itemId) {
            return this.items.some(i => i.id === itemId && i.qty > 0);
        }

        getCount(itemId) {
            const entry = this.items.find(i => i.id === itemId);
            return entry ? entry.qty : 0;
        }

        setFlag(key, val = true) {
            this.flags[key] = val;
        }

        getFlag(key) {
            return !!this.flags[key];
        }

        heal(amount) {
            const prev = this.hp;
            this.hp = Math.min(this.maxHp, this.hp + amount);
            this.scene.events.emit("hp-changed", this.hp, this.maxHp);
            return this.hp - prev;
        }

        damage(amount) {
            this.hp = Math.max(0, this.hp - amount);
            this.scene.events.emit("hp-changed", this.hp, this.maxHp);
            return this.hp;
        }

        useItem(itemId) {
            if (!this.hasItem(itemId)) {
                return { ok: false, message: "Barang tidak ditemukan di tas." };
            }

            const def = this.getItemDef(itemId);
            if (!def) return { ok: false, message: "Barang tidak dikenal." };

            if (def.type === "note") {
                return { ok: true, openNote: def };
            }

            if (itemId === "battery") {
                const fl = this.scene.flashlight;
                if (!fl) return { ok: false, message: "Senter tidak tersedia." };
                if (fl.battery >= fl.maxBattery) {
                    return { ok: false, message: "Baterai senter sudah penuh (100%)." };
                }
                this.removeItem("battery", 1);
                fl.addBattery(45);
                this.scene.events.emit("progress-changed");
                return { ok: true, message: "Baterai senter terisi (+45%)." };
            }

            if (itemId === "medkit") {
                if (this.hp >= this.maxHp) {
                    return { ok: false, message: "Kondisi tubuhmu masih sehat penuh." };
                }
                const gained = this.heal(40);
                this.removeItem("medkit", 1);
                this.scene.events.emit("progress-changed");
                return { ok: true, message: `Kamu menggunakan Kotak P3K (+${gained} HP).` };
            }

            return { ok: false, message: `${def.name}: ${def.description}` };
        }

        getAllEntries() {
            return this.items.map(entry => ({
                id: entry.id,
                qty: entry.qty,
                def: this.getItemDef(entry.id)
            })).filter(e => e.def);
        }

        exportState() {
            return {
                items: this.items.map(i => ({ id: i.id, qty: i.qty })),
                flags: { ...this.flags },
                hp: this.hp
            };
        }

        importState(state) {
            if (!state) return;
            const cleanItems = [];
            if (Array.isArray(state.items)) {
                state.items.forEach(entry => {
                    if (!entry || typeof entry.id !== "string") return;
                    const def = this.getItemDef(entry.id);
                    if (!def) return;
                    const rawQty = Number(entry.qty);
                    if (!Number.isFinite(rawQty) || rawQty <= 0) return;
                    const qty = def.stackable ? Math.max(1, Math.floor(rawQty)) : 1;
                    const existing = cleanItems.find(i => i.id === entry.id);
                    if (existing) {
                        if (def.stackable) existing.qty += qty;
                    } else {
                        cleanItems.push({ id: entry.id, qty });
                    }
                });
            }
            this.items = cleanItems;
            this.flags = state.flags && typeof state.flags === "object" ? { ...state.flags } : {};
            this.hp = Number.isFinite(state.hp) ? Phaser.Math.Clamp(state.hp, 0, this.maxHp) : 100;
            this.emitChange();
            this.scene.events.emit("hp-changed", this.hp, this.maxHp);
        }

        emitChange() {
            this.scene.events.emit("inventory-changed", this.getAllEntries());
        }
    }

    TLN.InventorySystem = InventorySystem;
})(window);
