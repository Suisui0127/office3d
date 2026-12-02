"""
Blender 辦公室場景建置腳本（Blender 3.6 / 4.x）

用法一：Blender → Scripting 分頁 → 開啟此檔 → Run Script
用法二：blender -b -P blender_office_builder.py

事前準備：
  ASSET_DIR 資料夾放好 GLB 模型（例如 Kenney Furniture Kit、Quaternius 家具）
  找不到的模型會用方塊代替，方便先排版

LAYOUT 與 three.js / Godot 範本是同一份格式：
  單位公尺、Y 軸向上（glTF 座標）。本腳本會自動轉成 Blender 的 Z 軸向上。
"""
import bpy
import math
import os

# ========== 設定 ==========
ASSET_DIR = bpy.path.abspath("//assets")          # 與 .blend 檔同層的 assets 資料夾
EXPORT_PATH = bpy.path.abspath("//office_scene.glb")
CLEAR_SCENE = True

LAYOUT = {
    "room": {"width": 8, "depth": 6, "height": 3},
    "items": [
        {"id": "office_desk_01",  "file": "desk.glb",       "pos": [-2, 0, -1.5], "rot_y": 0,   "scale": 1, "size": [1.4, 0.75, 0.7]},
        {"id": "office_desk_02",  "file": "desk.glb",       "pos": [0, 0, -1.5],  "rot_y": 0,   "scale": 1, "size": [1.4, 0.75, 0.7]},
        {"id": "office_desk_03",  "file": "desk.glb",       "pos": [2, 0, -1.5],  "rot_y": 0,   "scale": 1, "size": [1.4, 0.75, 0.7]},
        {"id": "office_chair_01", "file": "chairDesk.glb",  "pos": [-2, 0, -0.7], "rot_y": 180, "scale": 1, "size": [0.5, 0.9, 0.5]},
        {"id": "office_chair_02", "file": "chairDesk.glb",  "pos": [0, 0, -0.7],  "rot_y": 180, "scale": 1, "size": [0.5, 0.9, 0.5]},
        {"id": "office_chair_03", "file": "chairDesk.glb",  "pos": [2, 0, -0.7],  "rot_y": 180, "scale": 1, "size": [0.5, 0.9, 0.5]},
        {"id": "lounge_sofa_01",  "file": "loungeSofa.glb", "pos": [0, 0, 2.0],   "rot_y": 0,   "scale": 1, "size": [2.0, 0.8, 0.9]},
        {"id": "deco_plant_01",   "file": "pottedPlant.glb","pos": [3.4, 0, 2.4], "rot_y": 0,   "scale": 1, "size": [0.4, 1.0, 0.4]},
    ],
    "anchors": [
        {"id": "anchor_workstation_01", "pos": [-2, 1.2, -1.5]},
        {"id": "anchor_workstation_02", "pos": [0, 1.2, -1.5]},
        {"id": "anchor_workstation_03", "pos": [2, 1.2, -1.5]},
        {"id": "anchor_lounge",         "pos": [0, 1.0, 2.0]},
    ],
}


# ========== 工具函式 ==========
def to_blender(pos):
    """glTF (x, y上, z) → Blender (x, y, z上)"""
    x, y, z = pos
    return (x, -z, y)


def get_collection(name):
    col = bpy.data.collections.get(name)
    if col is None:
        col = bpy.data.collections.new(name)
        bpy.context.scene.collection.children.link(col)
    return col


def move_to_collection(obj, col):
    for c in obj.users_collection:
        c.objects.unlink(obj)
    col.objects.link(obj)


def make_material(name, color, roughness=0.9):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (*color, 1)
    bsdf.inputs["Roughness"].default_value = roughness
    return mat


def add_box(name, size, location, material=None):
    bpy.ops.mesh.primitive_cube_add(size=1, location=location)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = size
    if material:
        obj.data.materials.append(material)
    return obj


# ========== 1. 清空場景 ==========
if CLEAR_SCENE:
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete()

col_room = get_collection("Room")
col_props = get_collection("Props")
col_anchors = get_collection("Anchors")

# ========== 2. 房間（地板＋三面牆）==========
W, D, H = (LAYOUT["room"][k] for k in ("width", "depth", "height"))
floor_mat = make_material("floor_wood", (0.80, 0.72, 0.60))
wall_mat = make_material("wall_white", (0.91, 0.90, 0.88), 1.0)
T = 0.1  # 牆厚

parts = [
    add_box("room_floor",      (W, D, T),     (0, 0, -T / 2),           floor_mat),
    add_box("room_wall_back",  (W, T, H),     (0, D / 2 + T / 2, H / 2), wall_mat),
    add_box("room_wall_left",  (T, D, H),     (-W / 2 - T / 2, 0, H / 2), wall_mat),
    add_box("room_wall_right", (T, D, H),     (W / 2 + T / 2, 0, H / 2),  wall_mat),
]
for p in parts:
    move_to_collection(p, col_room)

# ========== 3. 放置模型 ==========
for it in LAYOUT["items"]:
    path = os.path.join(ASSET_DIR, it["file"])
    loc = to_blender(it["pos"])
    rot_z = math.radians(it["rot_y"])      # glTF 繞 Y ＝ Blender 繞 Z

    root = bpy.data.objects.new(it["id"], None)   # 用空物件當根節點，匯出後名稱乾淨
    root.empty_display_type = "PLAIN_AXES"
    root.location = loc
    root.rotation_euler = (0, 0, rot_z)
    root.scale = (it["scale"],) * 3
    col_props.objects.link(root)

    if os.path.exists(path):
        before = set(bpy.data.objects)
        bpy.ops.import_scene.gltf(filepath=path)
        new_objs = [o for o in bpy.data.objects if o not in before]
        for o in new_objs:
            if o.parent is None:            # 只處理最上層，子物件跟著走
                o.parent = root
                o.matrix_parent_inverse.identity()
            move_to_collection(o, col_props)
    else:
        print(f"[警告] 找不到 {path}，改用方塊代替")
        sx, sy, sz = it["size"]
        box = add_box(it["id"] + "_placeholder", (sx, sz, sy), (0, 0, sy / 2))
        move_to_collection(box, col_props)
        box.parent = root
        box.matrix_parent_inverse.identity()

# ========== 4. 互動錨點（空物件，之後掛角色／動畫／事件）==========
for a in LAYOUT["anchors"]:
    e = bpy.data.objects.new(a["id"], None)
    e.empty_display_type = "SPHERE"
    e.empty_display_size = 0.1
    e.location = to_blender(a["pos"])
    col_anchors.objects.link(e)

# ========== 5. 燈光與攝影機 ==========
sun_data = bpy.data.lights.new("sun", type="SUN")
sun_data.energy = 3.0
sun = bpy.data.objects.new("sun", sun_data)
sun.rotation_euler = (math.radians(50), 0, math.radians(35))
bpy.context.scene.collection.objects.link(sun)

cam_data = bpy.data.cameras.new("cam")
cam = bpy.data.objects.new("cam", cam_data)
cam.location = (6, -7, 5)
cam.rotation_euler = (math.radians(65), 0, math.radians(40))
bpy.context.scene.collection.objects.link(cam)
bpy.context.scene.camera = cam

# ========== 6. 匯出 GLB（給 three.js / Godot 使用）==========
bpy.ops.export_scene.gltf(
    filepath=EXPORT_PATH,
    export_format="GLB",
    export_apply=True,        # 套用修改器
    export_yup=True,          # 轉回 Y 軸向上
    use_visible=True,
)
print("完成，已匯出：", EXPORT_PATH)
