from pathlib import Path as P
import json
import nbtlib as n, numpy as np

t = n.Compound
D = P("BP/structures/utilitycraft/fallen")
D.mkdir(exist_ok=True)
W = P("BP/worldgen/template_pools")
W.mkdir(parents=True, exist_ok=True)


def pool(name, *items):
    def element(k):
        street = name in ("streets", "junction", "lanes", "west", "east", "close")
        entry = dict(
            element_type="minecraft:single_pool_element",
            location="utilitycraft/fallen/" + k,
            projection="terrain_matching" if street else "rigid",
        )
        if street:
            entry["processors"] = "utilitycraft:fallen_paving"
        return entry

    (W / ("fallen_" + name + ".json")).write_text(
        json.dumps(
            {
                "format_version": "1.21.100",
                "minecraft:template_pool": dict(
                    description=dict(identifier="utilitycraft:fallen_" + name),
                    elements=[dict(element=element(k), weight=w) for k, w in items],
                ),
            },
            indent=4,
        )
        + "\n"
    )


def start(w, h, l):
    global a, pal, ents
    a = np.full((w, h, l), -1, "i")
    pal = []
    ents = t()


def put(x, y, z, b, **states):
    if ":" not in b:
        b = "minecraft:" + b
    block = t(
        name=n.String(b),
        states=t(
            {
                k: (
                    n.Int(v)
                    if type(v) == int
                    else n.Byte(v) if type(v) == bool else n.String(v)
                )
                for k, v in states.items()
            }
        ),
        version=n.Int(18168865),
    )
    if block not in pal:
        pal.append(block)
    a[x, y, z] = pal.index(block)


def joint(
    x, y, z, face, name="", target="", pool="", final="polished_blackstone_bricks"
):
    put(x, y, z, "jigsaw", facing_direction=face, rotation=0)
    ents[str(np.ravel_multi_index((x, y, z), a.shape))] = t(
        block_entity_data=t(
            id=n.String("JigsawBlock"),
            isMovable=n.Byte(1),
            joint=n.String("rollable"),
            name=n.String("utilitycraft:" + name if name else ""),
            target=n.String("utilitycraft:" + target if target else ""),
            target_pool=n.String(
                "utilitycraft:fallen_" + pool if pool else "minecraft:empty"
            ),
            final_state=n.String("minecraft:" + final),
            placement_priority=n.Int(0),
            selection_priority=n.Int(0),
            x=n.Int(x),
            y=n.Int(y),
            z=n.Int(z),
        )
    )


def foundation(depth=4):
    """Keep rigid floors level with their street connector on a slope."""
    global a, ents
    width, height, length = a.shape
    shifted = t()
    for tag in ents.values():
        data = tag["block_entity_data"]
        data["y"] = n.Int(int(data["y"]) + depth)
        point = tuple(int(data[axis]) for axis in "xyz")
        index = np.ravel_multi_index(point, (width, height + depth, length))
        shifted[str(index)] = tag
    ents = shifted
    a = np.pad(a, ((0, 0), (depth, 0), (0, 0)), constant_values=-1)
    for x, z in np.ndindex(width, length):
        corner = x in (0, width-1) and z in (0, length-1)
        for y in range(depth):
            put(x, y, z, rib if corner else stone if y == depth - 1 else "blackstone")
        # -1 preserves existing blocks. Explicit air cuts a bank out of the doorway.
        for y in range(depth + 1, 2 * depth + 1):
            if a[x, y, z] == -1:
                put(x, y, z, "air")


def save(k):
    obj = n.File(
        dict(
            format_version=n.Int(1),
            size=n.List[n.Int](a.shape),
            structure_world_origin=n.List[n.Int]([0] * 3),
            structure=t(
                block_indices=n.List[n.List[n.Int]](
                    [n.List[n.Int](a.flatten()), n.List[n.Int]([-1] * a.size)]
                ),
                entities=n.List[n.Compound](),
                palette=t(
                    default=t(
                        block_palette=n.List[n.Compound](pal), block_position_data=ents
                    )
                ),
            ),
        )
    )
    obj.save(D / (k + ".mcstructure"), byteorder="little")


stone = "polished_blackstone_bricks"
rib = "utilitycraft:fluted_obsidian"
brick = "utilitycraft:refractory_bricks"
red = "utilitycraft:incandescent_crust"
lamp = "shroomlight"
pale = "end_bricks"
blue = "sea_lantern"
ash = "utilitycraft:vitrified_stone"


def line(x, z, y, h, b):
    for i in range(y, h + 1):
        put(x, i, z, b)


def arch(x, y, z, r, b):
    for i in range(-r, r + 1):
        if i != 1:
            put(x + i, y + r - abs(i) // 2, z, b)
        put(x + i, y - r + abs(i) // 2, z, b)
    for i in range(-r // 2, r // 2 + 1):
        for u in (-r, r):
            put(x + u, y + i, z, b)


processors = W.parent / "processors"
processors.mkdir(exist_ok=True)
(processors / "fallen_paving.json").write_text(json.dumps({
    "format_version": "1.21.100",
    "minecraft:processor_list": {
        "description": {"identifier": "utilitycraft:fallen_paving"},
        "processors": [{
            "processor_type": "minecraft:rule",
            "rules": [{
                "input_predicate": {
                    "block": "minecraft:polished_blackstone_bricks",
                    "predicate_type": "minecraft:random_block_match",
                    "probability": 0.18,
                },
                "location_predicate": {"predicate_type": "minecraft:always_true"},
                "output_state": {"name": "minecraft:cracked_polished_blackstone_bricks"},
            }],
        }],
    },
}, indent=4) + "\n")

pool("heart", ("market", 2), ("well", 2), ("court", 1))
pool("streets", ("procession", 3), ("steps", 2), ("cloister", 2))
pool("homes", ("refuge", 4), ("cottage", 5))
pool("frontage", ("cottage", 2), ("kiln", 3), ("scriptorium", 2), ("relic", 1))
pool("ends", ("chapel", 3), ("garden", 2), ("shrine", 2))
pool("junction", ("fork", 2), ("bend", 3), ("turn", 3), ("lane", 4))
pool("lanes", ("alley", 2), ("row", 3))
pool("west", ("west_mews", 3), ("west_path", 2))
pool("east", ("east_mews", 3), ("east_path", 2))
pool("close", ("close", 1))
# A standalone eight-storey arena. Keep the central axes clear for the four sentries.
start(23, 78, 23)
for i in range(9):
    y = i * 8
    for x, z in np.ndindex(23, 23):
        u, v = abs(x - 11), abs(z - 11)
        r = max(u, v)
        s = min(u, v)
        if i == 0 or not (x in (18, 19, 20) and 11 <= z <= 14):
            put(
                x,
                y,
                z,
                brick if (u + v == 5 + i % 4 or r == 10) else stone if r >= 6 else ash,
            )
        if r == 11:
            if s >= 8:
                line(x, z, y + 1, y + (7 if i < 8 else 2), rib if s == 9 else stone)
                put(x, y + 2, z, brick)
            elif i < 8:
                for j in range(1, 8):
                    if i == 0 and s <= 2 and j < 6:
                        continue
                    put(
                        x,
                        y + j,
                        z,
                        (
                            brick
                            if j == 7 or j == 6 - s % 4
                            else (
                                stone
                                if s % 4 == 0 or j == 1 or j > 6 - s % 4
                                else "iron_bars"
                            )
                        ),
                    )
            elif s % 2 == 0:
                put(x, y + 1, z, stone)
        if r == 10 and s == 10:
            h = 7 if i < 8 else 10 + (x + z) % 3
            line(x, z, y + 1, y + h, rib)
            put(x, y + h, z, lamp if i % 2 else red)
        if r == 11 and s == 4 and i < 8:
            put(x, y + 3, z, blue if i % 2 == 0 else lamp)
    put(11, y, 11, "crying_obsidian")
    if i == 8:
        break
    for j in range(8):
        for x in (18, 19, 20):
            put(x, y + j + 1, j + 7, ash if j % 2 else pale)
    for x, z in [(4, 4), (4, 18), (16, 4), (16, 18)]:
        put(x, y + 6, z, blue if i < 4 else lamp)
        put(x, y + 7, z, rib)
    if i in (1, 4, 6):
        for x in (6, 16):
            for z in ([6, 16] if i == 1 else [5, 9, 13, 17] if i == 4 else [8, 14]):
                line(x, z, y + 1, y + 7, rib)
                put(x, y + 4, z, blue)
    if i in (2, 5, 6):
        for z in (5, 17):
            for x in range(7, 16):
                if i == 5 and x in (9, 13):
                    continue
                line(
                    x,
                    z,
                    y + 1,
                    y + (2 if i == 5 else 1),
                    "chiseled_polished_blackstone" if x % 2 else pale,
                )
    if i in (3, 7):
        arch(11, y + 4, 3, 3, pale)
        for x in range(8, 15):
            put(x, y + 1, 4, brick)
        if i == 7:
            for x in (5, 17):
                for z in (6, 16):
                    line(x, z, y + 1, y + 3, rib)
                    put(x, y + 4, z, red)
for x in (5, 17):
    line(x, 4, 65, 73, rib)
    put(x, 74, 4, lamp)
arch(11, 71, 4, 6, pale)
save("vigil")
for i, k in enumerate(["market", "well", "court"]):
    start(15, 13, 15)
    for x, z in np.ndindex(15, 15):
        r = max(abs(x - 7), abs(z - 7))
        put(x, 0, z, stone if r in (3, 6) else brick if x == 7 or z == 7 else ash)
    for x, z in [(2, 2), (12, 12), (2, 12), (12, 2)]:
        line(x, z, 1, 3, rib)
        put(x, 4, z, blue)
        if i == 0:
            for xx in range(x - 1, x + 2):
                put(xx, 1, z, "barrel")
                for zz in range(z - 1, z + 2):
                    put(xx, 4, zz, "cyan_wool" if xx == x else pale)
    if i == 1:
        for x, z in np.ndindex(5, 5):
            put(
                x + 5,
                1,
                z + 5,
                stone if x in (0, 4) or z in (0, 4) else "blue_stained_glass",
            )
            put(x + 5, 5, z + 5, brick)
            if x in (0, 4) and z in (0, 4):
                line(x + 5, z + 5, 2, 4, rib)
    elif i == 2:
        arch(7, 5, 7, 4, pale)
    else:
        line(7, 7, 1, 4, rib)
        put(7, 5, 7, blue)
    for x, z, f in [(7, 0, 2), (7, 14, 3), (0, 7, 4), (14, 7, 5)][: 4 if i == 2 else 3]:
        joint(x, 0, z, f, "", "street", "streets")
    if k == "market":
        # A short residential court behind the stalls, opposite the long avenue.
        joint(14, 0, 7, 5, "", "street", "close")
    joint(7, 0, 7, 0, "origin", final="chiseled_polished_blackstone")
    save(k)
for i, k in enumerate(["procession", "steps", "cloister"]):
    L = [16, 17, 18][i]
    start(5, 1, L)
    for z in range(L):
        for x in range(5):
            put(x, 0, z, brick if x in (1, 3) else stone if x == 2 else ash)
        # Project paving only. Overhead arches would shear across uneven columns.
        if z in (2, L - 2):
            for x in (0, 4):
                put(x, 0, z, blue if i == 0 else lamp)
        if i == 2 and z % 4 == 0:
            for x in (1, 3):
                put(x, 0, z, pale)
    joint(2, 0, 0, 2, "street")
    # Keep adjacent avenues clear of each other at the plaza corners.
    near, far = (7, L - 5) if i != 1 else (L - 5, 7)
    joint(0, 0, near, 4, "", "door", "frontage" if i == 2 else "homes")
    joint(4, 0, far, 5, "", "door", "homes" if i == 2 else "frontage")
    joint(2, 0, L - 1, 3, "", "door", "junction")
    save(k)

# All directions below are local to the incoming road. Bends leave room for
# outward-facing houses instead of trying to fill the same corner twice.
for k in ("fork", "bend", "turn", "lane"):
    start(5, 1, 5)
    for x, z in np.ndindex(5, 5):
        put(x, 0, z, stone if x == 2 or z == 2 else ash)
    joint(2, 0, 0, 2, "door")
    if k in ("fork", "bend"):
        joint(0, 0, 2, 4, "", "lane", "west")
    if k in ("fork", "turn"):
        joint(4, 0, 2, 5, "", "lane", "east")
    if k == "lane":
        joint(2, 0, 4, 3, "", "lane", "lanes")
    elif k in ("fork", "turn"):
        joint(2, 0, 4, 3, "", "door", "ends")
    else:
        put(2, 0, 4, blue)
    save(k)


def residential_road(length, entrance="lane"):
    start(5, 1, length)
    for x, z in np.ndindex(5, length):
        put(x, 0, z, stone if x == 2 else brick if x in (1, 3) else ash)
    joint(2, 0, 0, 2, entrance)


for k, length in [("alley", 11), ("row", 14)]:
    residential_road(length)
    joint(0, 0, 4, 4, "", "door", "homes")
    joint(4, 0, length - 5, 5, "", "door", "homes" if k == "row" else "frontage")
    joint(2, 0, length - 1, 3, "", "door", "ends")
    save(k)

residential_road(13, "street")
joint(4, 0, 7, 5, "", "door", "homes")
joint(2, 0, 12, 3, "", "door", "homes")
save("close")

# Only the west arm uses the inner quadrant shared with the next avenue.
# Two 9-wide lots on the outside have a one-block gap between their roofs.
for side, x, face in [("west", 4, 5), ("east", 0, 4)]:
    for kind, length in [("mews", 21), ("path", 18 if side == "west" else 14)]:
        residential_road(length)
        if kind == "mews":
            joint(x, 0, 6, face, "", "door", "homes")
            joint(x, 0, 16, face, "", "door", "homes" if side == "east" else "frontage")
        else:
            joint(x, 0, 8, face, "", "door", "homes")
        if side == "west":
            joint(0, 0, 13, 4, "", "door", "homes")
        for edge in (0, 4):
            put(edge, 0, length - 1, lamp)
        save(side + "_" + kind)

for k in (
    "refuge",
    "cottage",
    "kiln",
    "scriptorium",
    "relic",
    "chapel",
    "garden",
    "shrine",
):
    start(9, 14, 8)
    for x, z in np.ndindex(9, 8):
        put(x, 0, z, stone if x in (0, 8) or z in (0, 7) else brick if x == 4 else ash)
    joint(4, 0, 0, 2, "door")
    if k in ("chapel", "shrine", "garden", "relic"):
        ruined = k in ("shrine", "relic")
        for x in (1, 7):
            for z in (1, 4, 6):
                h = (x + z) % 4 + 1 if ruined else 3 if k == "garden" else 6
                line(x, z, 1, h, rib)
                put(x, h + 1, z, blue)
        if k == "garden":
            for x in (2, 6):
                for z in range(2, 6):
                    put(x, 0, z, "end_stone")
                    put(x, 1, z, "chorus_flower")
        else:
            arch(4, 5, 6, 3, pale)
            for x in range(2, 7):
                put(x, 1, 5, stone)
            put(4, 2, 5, "crying_obsidian")
            if k == "chapel":
                for z in range(1, 8):
                    for x in range(9):
                        put(x, 7 + min(x, 8 - x), z, rib if z in (1, 7) else brick)
                for x in (2, 6):
                    for z in (2, 3):
                        put(x, 1, z, "polished_blackstone_stairs")
                put(4, 10, 1, blue)
            elif k == "relic":
                for x in range(5, 9):
                    line(x, 2, 1, x - 4, stone)
                put(2, 1, 3, "chiseled_polished_blackstone")
            else:
                line(4, 4, 2, 4, rib)
                put(4, 5, 4, lamp)
                put(4, 1, 4, stone)
    else:
        h = 4 if k == "kiln" else 5 if k == "refuge" else 4 if k == "cottage" else 6
        for x in range(1, 8):
            for z in range(1, 7):
                if x in (1, 7) and z in (1, 6):
                    line(x, z, 1, h, rib)
                elif (x in (1, 7) or z in (1, 6)) and not (z == 1 and abs(x - 4) < 2):
                    for j in range(1, h):
                        if k == "kiln" and z != 6 and j > 1:
                            continue
                        put(
                            x,
                            j,
                            z,
                            (
                                "iron_bars"
                                if j in (2, 3) and (x + z) % 3
                                else brick if j == 1 else stone
                            ),
                        )
        for x, z in np.ndindex(9, 8):
            roof = (
                min(x, 8 - x)
                if k == "refuge"
                else min(z, 7 - z) if k == "scriptorium" else min(1, x, 8 - x, z, 7 - z)
            )
            put(x, h + roof, z, rib if x in (0, 8) or z in (0, 7) else brick)
            if roof:
                put(x, h + roof - 1, z, stone)
        put(4, h, 3, lamp)
        if k == "kiln":
            line(2, 5, 1, 10, rib)
            put(2, 11, 5, red)
            put(2, 1, 4, "furnace")
            put(5, 1, 4, "smithing_table")
            put(5, 1, 5, red)
        if k in ("refuge", "cottage"):
            for x in ([2, 6] if k == "refuge" else [2]):
                for z in (3, 4):
                    put(
                        x,
                        1,
                        z,
                        "bed",
                        direction=0,
                        head_piece_bit=z == 4,
                        occupied_bit=False,
                    )
            put(3, 1, 1, stone)
            put(5, 1, 1, stone)
            put(3, 2, 1, pale)
            put(5, 2, 1, pale)
            for j in (1, 2):
                put(
                    4,
                    j,
                    1,
                    "wooden_door",
                    direction=1,
                    door_hinge_bit=False,
                    open_bit=False,
                    upper_block_bit=j == 2,
                )
            if k == "cottage":
                put(6, 1, 3, "barrel")
            put(6, 1, 5, "crafting_table")
            put(5, 1, 5, "bookshelf")
        if k == "scriptorium":
            for x in (2, 6):
                for z in range(3, 6):
                    line(x, z, 1, 3, "bookshelf")
            put(4, 1, 4, "lectern")
    foundation()
    save(k)
