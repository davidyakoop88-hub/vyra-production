"""Bygger Arenans fem figurer med MakeHuman (MPFB 2.0.18) i Blender, headless.

Kör:  blender.exe -b --factory-startup -noaudio --python bygg-figurer.py -- <utmapp>

Alla tillgångar är MakeHumans systemtillgångar (CC0). Varje figur får kropp, hud, ögon,
bryn, frisyr, kläder, skor och skelettet "game_engine", och exporteras som en GLB med
texturer nerskalade till TEX px (JPEG) så att filerna håller sig små.
"""
import bpy, sys, os, importlib

UT = sys.argv[sys.argv.index("--") + 1] if "--" in sys.argv else os.path.abspath("figurer")
TEX = 512
os.makedirs(UT, exist_ok=True)

bpy.ops.preferences.addon_enable(module="bl_ext.user_default.mpfb")


def imp(p, k):
    for m in list(sys.modules):
        if m.endswith(p):
            return getattr(importlib.import_module(m), k)
    raise ImportError(p)


HumanService = imp("mpfb.services.humanservice", "HumanService")
AssetService = imp("mpfb.services.assetservice", "AssetService")
ExportService = imp("mpfb.services.exportservice", "ExportService")
ObjectService = imp("mpfb.services.objectservice", "ObjectService")
TargetService = imp("mpfb.services.targetservice", "TargetService")
HOP = imp("mpfb.entities.objectproperties", "HumanObjectProperties")

# Makrovärden 0..1 (MakeHuman): gender 1 = man, age 0.5 = 25 år, 1 = 90 år.
FIGURER = {
    "hjalte": dict(
        makro=dict(gender=1.0, age=0.52, muscle=0.62, weight=0.5, height=0.62, proportions=0.8,
                   caucasian=0.6, african=0.2, asian=0.2),
        hud="young_caucasian_male", har="short02", bryn="eyebrow001",
        klader=["male_elegantsuit01", "shoes04"]),
    "lopare": dict(
        makro=dict(gender=0.0, age=0.47, muscle=0.55, weight=0.4, height=0.55, proportions=0.8,
                   caucasian=0.2, african=0.1, asian=0.7),
        hud="young_asian_female", har="ponytail01", bryn="eyebrow010",
        klader=["female_casualsuit01", "shoes05"]),
    "krigare": dict(
        makro=dict(gender=1.0, age=0.55, muscle=0.85, weight=0.58, height=0.6, proportions=0.75,
                   caucasian=0.1, african=0.8, asian=0.1),
        hud="young_african_male", har="short04", bryn="eyebrow005",
        klader=["male_casualsuit05", "shoes03"]),
    "jatte": dict(
        makro=dict(gender=1.0, age=0.68, muscle=0.7, weight=0.9, height=0.85, proportions=0.6,
                   caucasian=0.8, african=0.1, asian=0.1),
        hud="middleage_caucasian_male", har=None, bryn="eyebrow008",
        klader=["male_worksuit01", "shoes02"]),
    "titan": dict(
        makro=dict(gender=1.0, age=0.8, muscle=0.75, weight=0.75, height=1.0, proportions=0.7,
                   caucasian=0.5, african=0.3, asian=0.2),
        hud="old_caucasian_male", har=None, bryn="eyebrow011",
        klader=["male_casualsuit03", "shoes01", "fedora01"]),
}


def rensa():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.preferences.addon_enable(module="bl_ext.user_default.mpfb")


def tillgang(namn, mapp):
    p = AssetService.find_asset_absolute_path(namn + ".mhclo", asset_subdir=mapp)
    if p is None:
        raise RuntimeError("saknas: %s/%s" % (mapp, namn))
    return p


def bygg(namn, f):
    rensa()
    kropp = HumanService.create_human(feet_on_ground=True, scale=0.1)
    for k, v in f["makro"].items():
        HOP.set_value(k, v, entity_reference=kropp)
    TargetService.reapply_macro_details(kropp)

    hud = AssetService.find_asset_absolute_path(f["hud"] + ".mhmat", asset_subdir="skins")
    HumanService.set_character_skin(hud, kropp, skin_type="GAMEENGINE")
    HumanService.add_builtin_rig(kropp, "game_engine")

    delar = [("eyes", "low-poly", "Eyes"), ("eyebrows", f["bryn"], "Eyebrows"),
             ("eyelashes", "eyelashes01", "Eyelashes")]
    if f["har"]:
        delar.append(("hair", f["har"], "Hair"))
    for k in f["klader"]:
        delar.append(("clothes", k, "Clothes"))
    for mapp, n, typ in delar:
        HumanService.add_mhclo_asset(tillgang(n, mapp), kropp, asset_type=typ,
                                     subdiv_levels=0, material_type="GAMEENGINE")

    rot = ExportService.create_character_copy(kropp, name_suffix="_ut")
    bas = ObjectService.find_object_of_type_amongst_nearest_relatives(rot, "Basemesh")
    ExportService.bake_modifiers_remove_helpers(bas, bake_masks=True, bake_subdiv=False,
                                                remove_helpers=True, also_proxy=True)

    barn = ObjectService.get_list_of_children(rot)
    # Inga formnycklar eller underindelning i spelet: baka in kroppsformen och ta bort resten.
    for o in barn:
        if o.type != "MESH":
            continue
        for m in list(o.modifiers):
            if m.type == "SUBSURF":
                o.modifiers.remove(m)
        if o.data.shape_keys:
            bpy.ops.object.select_all(action="DESELECT")
            o.select_set(True)
            bpy.context.view_layer.objects.active = o
            bpy.ops.object.shape_key_remove(all=True, apply_mix=True)

    for img in bpy.data.images:
        if img.size[0] > TEX or img.size[1] > TEX:
            s = TEX / max(img.size[0], img.size[1])
            img.scale(max(1, int(img.size[0] * s)), max(1, int(img.size[1] * s)))

    bpy.ops.object.select_all(action="DESELECT")
    rot.select_set(True)
    for o in barn:
        o.select_set(True)
    bpy.context.view_layer.objects.active = rot
    fil = os.path.join(UT, namn + ".glb")
    bpy.ops.export_scene.gltf(
        filepath=fil, export_format="GLB", use_selection=True, export_apply=True,
        export_animations=False, export_morph=False, export_skins=True,
        export_image_format="WEBP", export_image_quality=80, export_tangents=False,
        export_yup=True)
    hojd = max((rot.matrix_world @ v.co).z for v in bas.data.vertices) if bas else 0
    print("FIGUR %s %.0f KB hojd %.2f m ben %d" % (namn, os.path.getsize(fil) / 1024, hojd,
                                                 len(rot.data.bones) if rot.type == "ARMATURE" else -1))


val = sys.argv[sys.argv.index("--") + 2:] if "--" in sys.argv else []
for namn, f in FIGURER.items():
    if val and namn not in val:
        continue
    bygg(namn, f)
