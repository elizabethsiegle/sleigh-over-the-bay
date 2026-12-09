"""Run blender -b -P blender/build.py from the repository root."""

import bpy, math, os
from mathutils import Vector
from math import pi, sin, cos

bpy.ops.wm.read_factory_settings(use_empty=True)
mat = bpy.data.materials.new("Painted timber")
mat.use_nodes = True
node = mat.node_tree.nodes.new("ShaderNodeVertexColor")
node.layer_name = "Ink"
mat.node_tree.links.new(
    node.outputs["Color"],
    mat.node_tree.nodes.get("Principled BSDF").inputs["Base Color"],
)
parts = []


def pt(x, y, z):
    return (x, -z, y)


def ink(o, color):
    col = tuple(int(color[i : i + 2], 16) / 255 for i in (0, 2, 4)) + (1,)
    attr = o.data.color_attributes.new(name="Ink", type="BYTE_COLOR", domain="CORNER")
    for v in attr.data:
        v.color_srgb = col
    o.data.materials.append(mat)
    parts.append(o)
    return o


def box(x, y, z, w, h, d, c):
    bpy.ops.mesh.primitive_cube_add(size=1, location=pt(x, y, z))
    o = bpy.context.object
    o.dimensions = (w, d, h)
    return ink(o, c)


def ball(x, y, z, w, h, d, c):
    bpy.ops.mesh.primitive_uv_sphere_add(
        segments=12, ring_count=8, location=pt(x, y, z)
    )
    o = bpy.context.object
    o.scale = (w, d, h)
    return ink(o, c)


def cone(x, y, z, a, b, h, c, n=10):
    bpy.ops.mesh.primitive_cone_add(
        vertices=n, radius1=a, radius2=b, depth=h, location=pt(x, y, z)
    )
    return ink(bpy.context.object, c)


def rod(a, b, r, c):
    v = Vector(pt(*b)) - Vector(pt(*a))
    o = cone(*[(a[i] + b[i]) / 2 for i in range(3)], r, r, v.length, c, 6)
    o.rotation_euler = v.to_track_quat("Z", "Y").to_euler()
    return o


def finish(name):
    bpy.ops.object.select_all(action="DESELECT")
    for o in parts:
        o.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.join()
    o = bpy.context.object
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    o.name = name
    parts.clear()


red = "c42c50"
gold = "ffc45b"
snow = "fff2dc"
green = "36856e"
wood = "995a3b"
dark = "432e43"
skin = "f3b892"
blue = "6ab5ce"
# Sleigh, Santa pilot, Grandma in her brass-riveted helmet, tartan scarf and runners.
box(0, 0.56, 0.15, 1.7, 0.56, 2.8, red)
for x in [-0.83, 0.83]:
    box(x, 0.94, 0.2, 0.14, 0.62, 2.7, red)
    box(x, 1.27, 0.2, 0.17, 0.09, 2.75, gold)
    for z in [-0.78, 0.88]:
        rod((x, 0.35, z), (x, 0.02, z + 0.15), 0.085, gold)
    rod((x, 0.02, 1.55), (x, 0.02, -1.42), 0.09, gold)
    rod((x, 0.02, -1.42), (x, 0.4, -1.77), 0.09, gold)
    ball(x, 1.26, -1.15, 0.13, 0.22, 0.24, gold)
for z, coat in [(-0.58, red), (0.7, "bb4783")]:
    ball(0, 1.23, z, 0.49, 0.62, 0.45, coat)
    ball(0, 1.98, z, 0.36, 0.4, 0.35, skin)
    ball(0, 2.1, z + 0.20, 0.36, 0.34, 0.24, snow)
    if z < 0:
        ball(0, 1.91, z - 0.24, 0.34, 0.27, 0.2, snow)
        cone(0, 2.48, z, 0.43, 0.02, 0.65, red)
        ball(0, 2.8, z, 0.12, 0.12, 0.12, snow)
    else:
        ball(0, 2.26, z, 0.45, 0.32, 0.43, green)
        box(0, 2.27, z - 0.39, 0.52, 0.13, 0.06, gold)
        box(0, 1.7, z, 0.62, 0.15, 0.52, "f185b9")
        box(0.19, 1.49, z + 0.36, 0.17, 0.44, 0.12, "f185b9")
    for x in [-0.18, 0.18]:
        ball(x, 2.05, z - 0.30, 0.046, 0.052, 0.048, dark)
finish("sleigh")
ball(0, 1, 0, 0.32, 0.44, 0.66, wood)
rod((0, 1.1, -0.3), (0, 1.6, -0.69), 0.24, wood)
ball(0, 1.67, -0.68, 0.28, 0.32, 0.3, wood)
ball(0, 1.58, -0.93, 0.22, 0.18, 0.22, "b77851")
ball(0, 1.65, -1.14, 0.105, 0.11, 0.09, "ff3651")
for x in [-1, 1]:
    ball(0.24 * x, 1.76, -0.84, 0.052, 0.055, 0.055, dark)
    ball(0.27 * x, 1.86, -0.55, 0.13, 0.16, 0.09, wood)
    rod((0.14 * x, 1.87, -0.6), (0.35 * x, 2.36, -0.36), 0.048, gold)
    rod((0.26 * x, 2.13, -0.47), (0.53 * x, 2.29, -0.50), 0.046, gold)
    rod((0.36 * x, 2.35, -0.36), (0.42 * x, 2.55, -0.49), 0.04, gold)
box(0, 1.09, -0.3, 0.63, 0.49, 0.12, red)
ball(0, 1.09, 0.65, 0.12, 0.15, 0.15, snow)
finish("deer")
rod((0, 0, 0), (0, -0.37, 0.08), 0.09, wood)
rod((0, -0.37, 0.08), (0, -0.58, -0.07), 0.07, wood)
box(0, -0.59, -0.09, 0.15, 0.12, 0.2, dark)
finish("hoof")
# Nine seasonal hazards and pickups.
for i in range(8):
    cone(0, -1 + i * 0.24, 0, 0.18, 0.18, 0.25, red if i % 2 else snow)
for i in range(9):
    a = i * pi / 9
    b = (i + 1) * pi / 9
    rod(
        (0.43 - 0.43 * cos(a), 0.70 + 0.43 * sin(a), 0),
        (0.43 - 0.43 * cos(b), 0.70 + 0.43 * sin(b), 0),
        0.18,
        red if i % 2 else snow,
    )
finish("cane")
ball(0, 0, 0, 0.92, 0.95, 0.92, "d74978")
cone(0, 0.95, 0, 0.23, 0.23, 0.23, gold)
cone(0, 0, 0, 0.93, 0.93, 0.13, gold)
finish("ornament")
for y, r in [(0, 0.6), (0.75, 0.44)]:
    ball(0, y, 0, r, r, r, snow)
cone(0, 1.18, 0, 0.45, 0.45, 0.09, dark)
cone(0, 1.32, 0, 0.28, 0.28, 0.28, dark)
for x in [-0.17, 0.17]:
    ball(x, 0.83, 0.39, 0.055, 0.06, 0.05, dark)
for x in [-1, 1]:
    rod((0, 1, 0), (x, 1.7, 0), 0.025, gold)
    ball(x, 1.72, 0, 0.62, 0.05, 0.21, green)
finish("snowman")
for x in [-1.35, 1.35]:
    rod((x, -1, 0), (x, 1, 0), 0.055, green)
for y in [-1, 0, 1]:
    rod((-1.35, y, 0), (1.35, y, 0), 0.05, gold)
    for i in range(7):
        ball(-1.2 + i * 0.4, y - 0.07, 0, 0.105, 0.14, 0.10, [red, green, gold][i % 3])
finish("grid")
box(0, 0, 0, 1.35, 1.3, 1.35, green)
box(0, 0, 0, 0.23, 1.32, 1.37, gold)
box(0, 0, 0, 1.37, 1.32, 0.23, gold)
for x in [-0.24, 0.24]:
    ball(x, 0.76, 0, 0.26, 0.15, 0.12, red)
finish("present")
ball(0, 0.4, 0, 0.40, 0.40, 0.15, wood)
ball(0, -0.15, 0, 0.36, 0.45, 0.17, wood)
for x in [-1, 1]:
    rod((0, -0.08, 0), (x * 0.61, 0.10, 0), 0.15, wood)
    rod((x * 0.15, -0.4, 0), (x * 0.38, -0.75, 0), 0.16, wood)
    rod((x * 0.56, 0.13, 0), (x * 0.86, 1.38, 0), 0.025, snow)
ball(0, 1.5, 0, 1.1, 0.38, 0.65, red)
finish("ginger")
box(0, 0, 0, 1.4, 0.8, 0.95, wood)
for i in range(9):
    ball(
        (i % 3 - 1) * 0.43,
        0.42,
        (i // 3 - 1) * 0.31,
        0.12,
        0.09,
        0.1,
        [green, red, gold][i % 3],
    )
finish("cake")
for x in [-0.32, 0.32]:
    ball(x, 0, 0, 0.38, 0.17, 0.65, green)
for x in [-0.14, 0.14]:
    ball(x, 0.1, 0.42, 0.19, 0.19, 0.19, red)
cone(0, -0.05, 0.62, 0.2, 0, 0.7, gold)
finish("dart")
for x in [-0.45, 0, 0.44]:
    cone(x, 0, 0, 0.42, 0.02, 2.9 - abs(x) * 2, blue, 6)
finish("ice")
cone(0, 0, 0, 0.72, 0.72, 0.26, "e5a656", 12)
for i in range(7):
    ball(0.48 * cos(i * 2.4), 0.14, 0.48 * sin(i * 2.4), 0.09, 0.04, 0.09, dark)
finish("cookie")
cone(0, 0, 0, 0.42, 0.49, 0.79, "e6775d")
cone(0, 0.4, 0, 0.44, 0.44, 0.03, wood)
ball(0.50, 0.04, 0, 0.22, 0.24, 0.10, gold)
for x in [-0.17, 0.15]:
    box(x, 0.45, 0, 0.16, 0.12, 0.16, snow)
finish("cocoa")
cone(0, 0, 0, 0.66, 0.66, 0.24, snow, 12)
for i in range(6):
    rod((0, 0.14, 0), (0.58 * cos(i * pi / 3), 0.14, 0.58 * sin(i * pi / 3)), 0.09, red)
finish("mint")
ball(0, 0, 0, 0.56, 0.54, 0.54, "c36dce")
for x in [-0.25, 0.24]:
    rod((x - 0.22, -0.4, 0), (x + 0.22, 0.83, 0), 0.035, gold)
finish("yarn")
ball(0, 0, 0, 1.2, 1.35, 0.9, red)
ball(0, 1.43, 0, 0.79, 0.79, 0.72, skin)
ball(0, 1.20, 0.45, 0.72, 0.62, 0.38, snow)
cone(0, 2.33, 0, 0.8, 0.01, 1, red)
ball(0, 2.83, 0, 0.19, 0.19, 0.19, snow)
for x in [-1, 1]:
    ball(1.14 * x, 0.47, 0, 0.45, 0.86, 0.43, red)
    ball(0.6 * x, -1.18, 0, 0.53, 0.4, 0.65, dark)
finish("inflatable")


# Landmark models, their local bases at sea level. Towers and suspension spans share scale.
def bridge(name, c):
    box(0, 5, 0, 3, 0.42, 76, c)
    for side in ([-1, 1] if name == "goldengate" else []):
        approach = box(0, 2.95, side * 48, 3, 0.42, 20.45, c)
        approach.rotation_euler.x = side * math.atan2(4.1, 20)
        for distance in [39, 44, 49, 54]:
            deck_height = 5 - (distance - 38) * 0.205
            box(0, deck_height / 2, side * distance, 2.2, deck_height, 0.65, c)
    span = 26 if name == "goldengate" else 19
    for z in [-span, span]:
        for x in [-1.9, 1.9]:
            box(x, 8, z, 0.72, 16, 0.92, c)
            box(x, 13, z, 0.84, 4, 0.99, c)
        for y in [5, 9, 12, 15]:
            box(0, y, z, 4, 0.68, 0.72, c)
    for x in [-1.8, 1.8]:
        last = None
        for i in range(77):
            z = i - 38
            ratio = abs(z) / span if abs(z) < span else (38 - abs(z)) / (38 - span)
            y = 6 + 9 * ratio**2
            if last:
                rod(last, (x, y, z), 0.064, c)
            if i % 2 == 0:
                rod((x, 5, z), (x, y, z), 0.032, c)
                ball(x, y + 0.03, z, 0.11, 0.11, 0.11, gold)
            last = (x, y, z)
    finish(name)


bridge("goldengate", "dd5336")
bridge("baybridge", "a5b2bd")
cone(0, 7, 0, 2.7, 2.1, 14, "7a96ac", 16)
ball(0, 14, 0, 2.1, 2.6, 2.1, "a4b9cf")
cone(0, 17.8, 0, 2.1, 0, 4, green)
ball(0, 20, 0, 0.4, 0.4, 0.4, gold)
for i in range(13):
    y = 1 + i * 0.97
    radius = 2.7 - 0.6 * y / 14
    cone(0, y, 0, radius + 0.025, radius + 0.025, 0.08, "b5d4db", 16)
for i in range(16):
    a = i * 2 * pi / 16
    rod(
        (2.7 * cos(a), 0, 2.7 * sin(a)),
        (2.1 * cos(a), 14, 2.1 * sin(a)),
        0.027,
        "b9ccca",
    )
finish("salesforce")
cone(0, 8, 0, 3.4, 0.04, 16, "e0c8b2", 4)
box(0, 7, 0, 2.6, 4, 1.6, "cfc2bd")
finish("pyramid")
cone(0, 2.3, 0, 0.91, 0.72, 4.6, "ecd2b7")
cone(0, 4.9, 0, 0.94, 0.88, 0.73, "e8cfb2")
for i in range(12):
    a = i * pi / 6
    rod(
        (0.88 * cos(a), 0.3, 0.88 * sin(a)),
        (0.72 * cos(a), 4.4, 0.72 * sin(a)),
        0.065,
        "ead8be",
    )
    ball(0.90 * cos(a), 4.91, 0.90 * sin(a), 0.10, 0.22, 0.10, "536475")
cone(0, 5.34, 0, 0.95, 0.89, 0.11, "efe0c9")
finish("coit")
box(0, 0.8, 0, 6, 1.6, 1.9, "c09f85")
box(0, 2.9, 0, 1.1, 4.4, 1.1, "d3ba9c")
ball(0, 4.45, 0.55, 0.37, 0.37, 0.06, snow)
cone(0, 5.7, 0, 0.96, 0, 1.6, "486b72", 4)
# Clock faces on four sides, arched waterfront arcade and projecting piers.
for angle in range(4):
    a = angle * pi / 2

    def dial(dx, y, out):
        return (out * sin(a) + dx * cos(a), y, out * cos(a) - dx * sin(a))

    face = ball(*dial(0, 4.45, 0.575), 0.42, 0.42, 0.055, "f8deb0")
    face.rotation_euler.z = -a
    for hour in range(12):
        h = hour * pi / 6
        ball(
            *dial(0.32 * sin(h), 4.45 + 0.32 * cos(h), 0.65), 0.032, 0.032, 0.032, dark
        )
    rod(dial(0, 4.45, 0.67), dial(0.17, 4.64, 0.67), 0.035, dark)
    rod(dial(0, 4.45, 0.67), dial(-0.22, 4.50, 0.67), 0.025, dark)
for i in range(13):
    x = (i - 6) * 0.43
    for z in [-0.96, 0.96]:
        box(x, 0.63, z, 0.26, 0.64, 0.045, "65798a")
        ball(x, 0.95, z, 0.13, 0.16, 0.035, "65798a")
for x in [-2, 0, 2]:
    box(x, 0.1, -2.65, 0.72, 0.19, 3.6, "a17e67")
finish("ferry")
for a in range(3):
    x = 1.35 * cos(a * 2 * pi / 3)
    z = 1.35 * sin(a * 2 * pi / 3)
    rod((x, 0.1, z), (x * 0.65, 9, z * 0.65), 0.15, red)
    rod((x * 0.65, 9, z * 0.65), (x * 0.65, 13, z * 0.65), 0.09, snow)
for y in [3, 6, 9]:
    cone(0, y, 0, 1.45, 1.45, 0.25, red, 3)
finish("sutro")
for i in range(8):
    cone(2 * cos(i * pi / 4), 1.3, 2 * sin(i * pi / 4), 0.22, 0.22, 2.6, "e9bd90")
ball(0, 2.65, 0, 2.4, 0.88, 2.4, "bb865f")
finish("palace")
box(0, 1, 0, 6, 2, 2, "d7bfab")
cone(2, 2.1, 0, 0.35, 0.25, 4.2, snow)
for i in range(12):
    for y in [0.6, 1.2, 1.7]:
        box(-2.75 + i * 0.5, y, 1.01, 0.23, 0.27, 0.045, "596670")
cone(2, 4.29, 0, 0.39, 0.39, 0.28, "657888")
cone(2, 4.56, 0, 0.46, 0, 0.28, dark)
box(-1.3, 1.95, 0, 1.15, 1.5, 1.2, "ba9881")
box(1.6, 0.45, -1.65, 2.2, 0.9, 1.1, "bf9d83")
finish("alcatraz")
cone(0, 0.4, 0, 3.6, 4.3, 0.8, "a87267", 8)
cone(0, 0.84, 0, 3.4, 3.4, 0.08, green, 8)
finish("oracle")
for i in range(6):
    x = i * 1.25
    box(x, 0.6, 0, 1.1, 1.2, 1.2, [blue, "dea79b", green][i % 3])
    cone(x, 1.55, 0, 0.88, 0, 0.7, dark, 4)
    box(x, 0.77, 0.6, 0.37, 0.46, 0.08, snow)
for i in range(6):
    x = i * 1.25
    for z in [-0.62, 0.62]:
        box(x - 0.29, 0.65, z, 0.30, 0.94, 0.20, "f3d5bb")
        for y in [0.48, 0.86]:
            box(x - 0.29, y, z * 1.19, 0.22, 0.24, 0.035, "738a96")
        box(x + 0.21, 0.26, z, 0.25, 0.51, 0.035, "795951")
        box(x, 1.2, z, 1.12, 0.08, 0.08, "ffddb7")
        rod((x - 0.53, 1.22, z), (x, 1.80, z), 0.045, "f9e7cc")
        rod((x, 1.80, z), (x + 0.53, 1.22, z), 0.045, "f9e7cc")
finish("ladies")
# Model coordinates use x east, z south and y up, as in the game.
stone = "d4c4ae"
slate = "596673"
grass = "658053"


def cypress(x, z, y=0, size=1):
    rod((x, y, z), (x + 0.18 * size, y + 1.15 * size, z), 0.12 * size, wood)
    ball(
        x + 0.3 * size,
        y + 1.32 * size,
        z,
        0.90 * size,
        0.42 * size,
        0.68 * size,
        "416554",
    )


# Grace Cathedral's east-facing twin towers, rose window and nave.
box(0, 1, 0, 4.8, 2, 2, stone)
box(-0.1, 2.05, 0, 4.8, 0.32, 1.45, slate)
for z in [-0.9, 0.9]:
    box(1.95, 1.75, z, 0.85, 3.5, 0.85, stone)
    for dz in [-0.22, 0, 0.22]:
        box(2.39, 2.95, z + dz, 0.035, 0.65, 0.09, slate)
    for dx in [-0.34, 0.34]:
        for dz in [-0.34, 0.34]:
            cone(1.95 + dx, 3.62, z + dz, 0.10, 0.025, 0.38, stone, 4)
ball(2.42, 1.85, 0, 0.055, 0.38, 0.38, "789fa9")
for z in [-0.45, 0, 0.45]:
    ball(2.43, 0.45, z, 0.07, 0.46, 0.17, slate)
# Tall lancets, rose-window tracery and projecting side buttresses.
for i in range(8):
    a = i * pi / 4
    rod((2.49, 1.85, 0), (2.49, 1.85 + 0.33 * cos(a), 0.33 * sin(a)), 0.025, stone)
for side in [-1, 1]:
    for x in [-1.9, -1.2, -0.5, 0.2, 0.9]:
        box(x, 1.15, side * 1.02, 0.30, 1.00, 0.055, "677b95")
        cone(x, 1.76, side * 1.02, 0.20, 0, 0.30, "677b95", 4)
        rod((x + 0.25, 0.14, side * 1.35), (x + 0.25, 1.9, side * 1.02), 0.095, stone)
for x in [-2, -1, 0, 1]:
    for side in [-1, 1]:
        rod((x, 2.16, side * 0.78), (x, 2.65, 0), 0.07, slate)
finish("grace")

# Golden Gate Park is a long ribbon running east-west, with groves and lakes.
box(0, 0.07, 0, 145, 0.14, 24, grass)
for i in range(72):
    x = -69 + (i * 13.73) % 138
    z = 9 * sin(i * 2.4)
    cypress(x, z, 0.12, 0.7 + 0.35 * (i % 4))
for x, z, rx, rz in [(-33, -3, 6, 1.8), (-55, 3, 3, 1.6), (22, 4, 5, 2.5)]:
    ball(x, 0.18, z, rx, 0.08, rz, "688d96")
for i in range(14):
    x = -70 + i * 10
    rod(
        (x, 0.22, 4 * sin(i * 0.75)),
        (x + 10, 0.22, 4 * sin((i + 1) * 0.75)),
        0.22,
        "ccb389",
    )
finish("ggpark")

# Sand and surf on the Pacific side of the Great Highway.
box(0, 0.09, 0, 5, 0.18, 69, "ddc599")
for i in range(14):
    z = -32 + i * 4.8
    ball(-2.4 + 0.33 * sin(i), 0.12, z, 0.6, 0.08, 2.8, "d7ece6")
    ball(1.75, 0.18, z, 0.85, 0.38, 2.1, "bcad85")
finish("oceanbeach")

for i in range(11):
    x = i * 1.25 - 6
    ball(x, 0.05, 1.4 * sin(i * 0.43), 2.1, 1.8 + 0.65 * sin(i), 2.6, "847765")
    if i % 2 == 0:
        cypress(x, 1.4 * sin(i * 0.43), 1.7, 1.1)
for x, z in [(-5, -3), (-3, -4.1), (3, -3.4)]:
    ball(x, 0.2, z, 1, 0.8, 0.65, slate)
finish("landsend")

# Pacific Heights terraces, southern stairway and tennis courts.
for level in range(3):
    box(
        0,
        0.25 + level * 0.5,
        -level * 0.55,
        9 - level * 0.8,
        0.5,
        7 - level * 1.8,
        grass,
    )
for i in range(8):
    box(0, 0.1 + i * 0.15, 3.8 - i * 0.35, 1.45, 0.2 + i * 0.12, 0.45, stone)
for x in [-2.8, -0.8]:
    box(x, 1.53, -1.2, 1.55, 0.06, 1.65, "57869b")
    rod((x - 0.78, 1.64, -1.2), (x + 0.78, 1.64, -1.2), 0.035, snow)
for x in [-3.5, 2.9]:
    cypress(x, -2.1, 1.3, 0.9)
finish("altaplaza")

# Chase Center's oval shell with stacked silver bands and glazed concourse.
for y, h, w, d, c in [
    (0.4, 0.8, 4.6, 3.6, "729ba9"),
    (1, 0.35, 5, 4, slate),
    (1.45, 0.65, 5.2, 4.1, "c1d0d3"),
    (1.9, 0.18, 5.18, 4.1, "7f99a3"),
    (2.14, 0.3, 5.1, 4, "d5dfe0"),
]:
    o = cone(0, y, 0, 1, 1, h, c, 36)
    o.scale = (w, d, 1)
ball(0, 2.26, 0, 4.8, 0.42, 3.75, "ced6d7")
for i in range(40):
    a = i * 2 * pi / 40
    rod(
        (4.56 * cos(a), 0.05, 3.56 * sin(a)),
        (4.61 * cos(a), 0.9, 3.61 * sin(a)),
        0.047,
        "d2dce3",
    )
for i in range(28):
    a = i * 2 * pi / 28
    box(4.68 * cos(a), 0.93, 3.68 * sin(a), 0.18, 0.09, 0.18, "ffcd76")
box(0, 0.04, 4.9, 8, 0.1, 2.2, "cbbaa2")
for i in range(6):
    cypress(-3.6 + i * 1.4, 5.7, 0.1, 0.52)
finish("chase")

# Conservatory of Flowers, with its white glazed wings and lantern dome.
box(0, 0.36, 0, 5.6, 0.72, 1.6, "cfe5dc")
for x in [-1.7, 1.7]:
    ball(x, 0.69, 0, 1.27, 0.63, 0.87, "e1efe3")
ball(0, 0.98, 0, 1.12, 1.14, 1.05, "e8eee4")
for i in range(11):
    box(-2.5 + i * 0.5, 0.43, 0.82, 0.055, 0.66, 0.045, snow)
cone(0, 2.19, 0, 0.19, 0.15, 0.31, snow)
cone(0, 2.47, 0, 0.22, 0, 0.28, slate)
finish("conservatory")

# Dutch Windmill at the west end of Golden Gate Park.
cone(0, 1.25, 0, 0.9, 0.58, 2.5, "84674f", 12)
cone(0, 2.64, 0, 0.72, 0.16, 0.6, slate)
for i in range(4):
    a = pi * 0.18 + i * pi / 2
    rod((0, 2.42, 0.69), (2.05 * cos(a), 2.42 + 2.05 * sin(a), 0.69), 0.065, wood)
    rod(
        (0.88 * cos(a), 2.42 + 0.88 * sin(a), 0.69),
        (1.92 * cos(a), 2.42 + 1.92 * sin(a), 0.69),
        0.16,
        "e8cea6",
    )
for i in range(4):
    a = pi * 0.18 + i * pi / 2
    for j in range(5):
        t = 0.75 + j * 0.28
        rod(
            (t * cos(a), 2.42 + t * sin(a), 0.76),
            (t * cos(a) - 0.33 * sin(a), 2.42 + t * sin(a) + 0.33 * cos(a), 0.76),
            0.032,
            wood,
        )
    rod(
        (0.75 * cos(a) - 0.33 * sin(a), 2.42 + 0.75 * sin(a) + 0.33 * cos(a), 0.76),
        (1.90 * cos(a) - 0.33 * sin(a), 2.42 + 1.90 * sin(a) + 0.33 * cos(a), 0.76),
        0.035,
        wood,
    )
for i in range(4):
    for j in range(9):
        ball(
            -1.9 + j * 0.45,
            0.11,
            1.45 + i * 0.37,
            0.18,
            0.13,
            0.12,
            [red, gold, "ef9ea8", "bb8dc5"][i],
        )
finish("windmill")

# City Hall's stepped drum, dome, lantern and paired civic wings.
box(0, 0.65, 0, 6.6, 1.3, 2.5, stone)
cone(0, 1.65, 0, 1.26, 1.13, 1.05, stone, 16)
ball(0, 2.2, 0, 1.22, 1.32, 1.22, "7c978a")
cone(0, 3.58, 0, 0.27, 0.21, 0.44, stone)
cone(0, 3.98, 0, 0.24, 0, 0.48, gold)
for z in [-1.3, 1.3]:
    for x in [-1, -0.5, 0, 0.5, 1]:
        cone(x, 0.82, z, 0.12, 0.12, 1.5, stone)
for i in range(12):
    a = i * 2 * pi / 12
    rod(
        (1.14 * cos(a), 1.6, 1.14 * sin(a)),
        (1.04 * cos(a), 2.48, 1.04 * sin(a)),
        0.075,
        "edddbb",
    )
    rod(
        (1.15 * cos(a), 2.45, 1.15 * sin(a)),
        (0.27 * cos(a), 3.45, 0.27 * sin(a)),
        0.035,
        "d7af6e",
    )
for i in range(13):
    for z in [-1.26, 1.26]:
        box(-3 + i * 0.5, 0.70, z, 0.24, 0.48, 0.034, "697f86")
finish("cityhall")

out = os.path.abspath("public/assets/flight.glb")
bpy.ops.export_scene.gltf(
    filepath=out,
    export_format="GLB",
    export_draco_mesh_compression_enable=True,
    export_yup=True,
)
print("EXPORTED", out)
