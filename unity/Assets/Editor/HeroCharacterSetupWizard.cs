#if UNITY_EDITOR
using System.IO;
using System.Linq;
using DontLookBehind.Player;
using UnityEditor;
using UnityEditor.Animations;
using UnityEngine;

namespace DontLookBehind.EditorTools
{
    /// <summary>
    /// One-click Unity Editor Setup Wizard for DON'T LOOK BEHIND Hero Character.
    /// Open via: Tools -> DON'T LOOK BEHIND -> Setup Hero Character
    /// Requires glTFast (com.unity.cloud.gltfast) or UnityGLTF to import .glb directly.
    /// </summary>
    public class HeroCharacterSetupWizard : EditorWindow
    {
        private const string ModelPath = "Assets/Models/feni_hero_survivor.glb";
        private const string TexFolder = "Assets/Textures/Characters";
        private const string ControllerPath = "Assets/Animations/HeroAnimator.controller";
        private const string PrefabPath = "Assets/Prefabs/FeniHeroSurvivor.prefab";

        [MenuItem("Tools/DON'T LOOK BEHIND/Setup Hero Character")]
        public static void ShowWindow()
        {
            GetWindow<HeroCharacterSetupWizard>("DLB Hero Setup");
        }

        private void OnGUI()
        {
            GUILayout.Label("DON'T LOOK BEHIND — Hero Character Setup", EditorStyles.boldLabel);
            EditorGUILayout.HelpBox(
                "1) Install glTFast in Package Manager (com.unity.cloud.gltfast) so Unity imports .glb meshes, skeletons & all 11 animation clips.\n" +
                "2) Click 'Build Animator & Prefab' below to wire all 11 states (Idle, Walk, Run, Sprint, Jump, Land, Crouch, Aim, Shoot, Reload, Death), URP reference materials, and SurvivorController.",
                MessageType.Info);

            GUILayout.Space(8);
            if (GUILayout.Button("Configure Character Textures (Android-Friendly)", GUILayout.Height(30)))
            {
                ConfigureTextures();
            }
            if (GUILayout.Button("Generate 11-State AnimatorController", GUILayout.Height(30)))
            {
                BuildAnimatorController();
            }
            if (GUILayout.Button("Build Complete Hero Survivor Prefab", GUILayout.Height(36)))
            {
                ConfigureTextures();
                var ctrl = BuildAnimatorController();
                BuildHeroPrefab(ctrl);
            }
        }

        private static void ConfigureTextures()
        {
            if (!Directory.Exists(TexFolder)) return;
            foreach (var file in Directory.GetFiles(TexFolder, "*.png"))
            {
                string assetPath = file.Replace("\\", "/");
                var importer = AssetImporter.GetAtPath(assetPath) as TextureImporter;
                if (importer == null) continue;
                importer.textureType = TextureImporterType.Default;
                importer.sRGBTexture = true;
                importer.mipmapEnabled = true;
                importer.maxTextureSize = assetPath.Contains("face") ? 512 : 256;
                importer.textureCompression = TextureImporterCompression.Compressed;
                importer.SaveAndReimport();
            }
            Debug.Log("[DLB] Character textures configured for mobile/Android.");
        }

        private static AnimatorController BuildAnimatorController()
        {
            Directory.CreateDirectory(Path.GetDirectoryName(ControllerPath));
            var controller = AnimatorController.CreateAnimatorControllerAtPath(ControllerPath);

            controller.AddParameter("Speed", AnimatorControllerParameterType.Float);
            controller.AddParameter("IsSprinting", AnimatorControllerParameterType.Bool);
            controller.AddParameter("IsCrouching", AnimatorControllerParameterType.Bool);
            controller.AddParameter("IsGrounded", AnimatorControllerParameterType.Bool);
            controller.AddParameter("IsAiming", AnimatorControllerParameterType.Bool);
            controller.AddParameter("IsDead", AnimatorControllerParameterType.Bool);
            controller.AddParameter("Jump", AnimatorControllerParameterType.Trigger);
            controller.AddParameter("Land", AnimatorControllerParameterType.Trigger);
            controller.AddParameter("Shoot", AnimatorControllerParameterType.Trigger);
            controller.AddParameter("Reload", AnimatorControllerParameterType.Trigger);

            var clips = AssetDatabase.LoadAllAssetsAtPath(ModelPath).OfType<AnimationClip>()
                .Where(c => !c.name.StartsWith("__preview__"))
                .ToDictionary(c => c.name, c => c);

            AnimationClip GetClip(string name) => clips.TryGetValue(name, out var c) ? c : null;

            var sm = controller.layers[0].stateMachine;
            var sIdle = AddState(sm, "Idle", GetClip("Idle"));
            var sWalk = AddState(sm, "Walk", GetClip("Walk"));
            var sRun = AddState(sm, "Run", GetClip("Run"));
            var sSprint = AddState(sm, "Sprint", GetClip("Sprint"));
            var sJump = AddState(sm, "Jump", GetClip("Jump"));
            var sLand = AddState(sm, "Land", GetClip("Land"));
            var sCrouch = AddState(sm, "Crouch", GetClip("Crouch"));
            var sAim = AddState(sm, "Aim", GetClip("Aim"));
            var sShoot = AddState(sm, "Shoot", GetClip("Shoot"));
            var sReload = AddState(sm, "Reload", GetClip("Reload"));
            var sDeath = AddState(sm, "Death", GetClip("Death"));
            sm.defaultState = sIdle;

            // Locomotion transitions
            AddCond(sIdle, sWalk, 0.1f, (AnimatorConditionMode.Greater, 0.08f, "Speed"));
            AddCond(sWalk, sIdle, 0.1f, (AnimatorConditionMode.Less, 0.06f, "Speed"));
            AddCond(sWalk, sRun, 0.1f, (AnimatorConditionMode.Greater, 0.55f, "Speed"));
            AddCond(sRun, sWalk, 0.1f, (AnimatorConditionMode.Less, 0.45f, "Speed"));
            AddCond(sRun, sSprint, 0.08f, (AnimatorConditionMode.If, 0f, "IsSprinting"));
            AddCond(sSprint, sRun, 0.1f, (AnimatorConditionMode.IfNot, 0f, "IsSprinting"));

            // Crouch & Aim
            AddCond(sIdle, sCrouch, 0.1f, (AnimatorConditionMode.If, 0f, "IsCrouching"));
            AddCond(sWalk, sCrouch, 0.1f, (AnimatorConditionMode.If, 0f, "IsCrouching"));
            AddCond(sCrouch, sIdle, 0.12f, (AnimatorConditionMode.IfNot, 0f, "IsCrouching"));
            AddCond(sIdle, sAim, 0.08f, (AnimatorConditionMode.If, 0f, "IsAiming"));
            AddCond(sAim, sIdle, 0.1f, (AnimatorConditionMode.IfNot, 0f, "IsAiming"));

            // Any-state action triggers
            var tJump = sm.AddAnyStateTransition(sJump);
            tJump.hasExitTime = false;
            tJump.duration = 0.06f;
            tJump.AddCondition(AnimatorConditionMode.If, 0f, "Jump");
            AddCond(sJump, sLand, 0.05f, (AnimatorConditionMode.If, 0f, "Land"));
            var tLandExit = sLand.AddTransition(sIdle);
            tLandExit.hasExitTime = true;
            tLandExit.exitTime = 0.85f;
            tLandExit.duration = 0.1f;

            var tShoot = sm.AddAnyStateTransition(sShoot);
            tShoot.hasExitTime = false;
            tShoot.duration = 0.03f;
            tShoot.AddCondition(AnimatorConditionMode.If, 0f, "Shoot");
            var tShootExit = sShoot.AddTransition(sAim);
            tShootExit.hasExitTime = true;
            tShootExit.exitTime = 0.9f;
            tShootExit.duration = 0.08f;

            var tReload = sm.AddAnyStateTransition(sReload);
            tReload.hasExitTime = false;
            tReload.duration = 0.08f;
            tReload.AddCondition(AnimatorConditionMode.If, 0f, "Reload");
            var tReloadExit = sReload.AddTransition(sIdle);
            tReloadExit.hasExitTime = true;
            tReloadExit.exitTime = 0.92f;
            tReloadExit.duration = 0.12f;

            var tDead = sm.AddAnyStateTransition(sDeath);
            tDead.hasExitTime = false;
            tDead.duration = 0.1f;
            tDead.canTransitionToSelf = false;
            tDead.AddCondition(AnimatorConditionMode.If, 0f, "IsDead");

            AssetDatabase.SaveAssets();
            Debug.Log($"[DLB] Generated AnimatorController at {ControllerPath} with {clips.Count} imported clip(s).");
            return controller;
        }

        private static AnimatorState AddState(AnimatorStateMachine sm, string name, AnimationClip clip)
        {
            var st = sm.AddState(name);
            st.motion = clip;
            return st;
        }

        private static void AddCond(AnimatorState from, AnimatorState to, float duration, params (AnimatorConditionMode mode, float threshold, string param)[] conds)
        {
            var tr = from.AddTransition(to);
            tr.hasExitTime = false;
            tr.duration = duration;
            foreach (var c in conds)
            {
                tr.AddCondition(c.mode, c.threshold, c.param);
            }
        }

        private static void BuildHeroPrefab(AnimatorController ctrl)
        {
            var modelAsset = AssetDatabase.LoadAssetAtPath<GameObject>(ModelPath);
            if (modelAsset == null)
            {
                Debug.LogWarning($"[DLB] Could not load {ModelPath}. Install glTFast (com.unity.cloud.gltfast) first, then re-run.");
                return;
            }

            var root = new GameObject("FeniHeroSurvivor");
            var cc = root.AddComponent<CharacterController>();
            cc.height = 1.82f;
            cc.radius = 0.30f;
            cc.center = new Vector3(0f, 0.91f, 0f);

            var modelInstance = (GameObject)PrefabUtility.InstantiatePrefab(modelAsset, root.transform);
            modelInstance.name = "HeroModel";
            modelInstance.transform.localPosition = Vector3.zero;
            // glTF faces -Z; rotate 180 deg so Unity forward (+Z) matches character face
            modelInstance.transform.localRotation = Quaternion.Euler(0f, 180f, 0f);

            var anim = modelInstance.GetComponent<Animator>() ?? modelInstance.AddComponent<Animator>();
            anim.runtimeAnimatorController = ctrl;

            var pivot = new GameObject("CameraPivot").transform;
            pivot.SetParent(root.transform, false);
            pivot.localPosition = new Vector3(0f, 1.56f, 0f);

            var survivor = root.AddComponent<SurvivorController>();
            survivor.cameraPivot = pivot;

            var heroAnim = root.AddComponent<HeroCharacterAnimator>();
            heroAnim.animator = anim;
            survivor.heroAnimator = heroAnim;

            var outfit = root.AddComponent<HeroOutfitBuilder>();
            outfit.faceUvTexture = AssetDatabase.LoadAssetAtPath<Texture2D>($"{TexFolder}/hero_face_uv.png");
            outfit.skinAlbedoTexture = AssetDatabase.LoadAssetAtPath<Texture2D>($"{TexFolder}/hero_skin_albedo.png");
            outfit.tshirtAlbedoTexture = AssetDatabase.LoadAssetAtPath<Texture2D>($"{TexFolder}/hero_tshirt_albedo.png");
            outfit.cargoAlbedoTexture = AssetDatabase.LoadAssetAtPath<Texture2D>($"{TexFolder}/hero_cargo_albedo.png");
            outfit.gearAlbedoTexture = AssetDatabase.LoadAssetAtPath<Texture2D>($"{TexFolder}/hero_gear_albedo.png");
            outfit.ApplyReferencePalette();

            Directory.CreateDirectory(Path.GetDirectoryName(PrefabPath));
            PrefabUtility.SaveAsPrefabAsset(root, PrefabPath);
            DestroyImmediate(root);
            Debug.Log($"[DLB] Built ready-to-play Unity Hero Prefab at {PrefabPath}");
        }
    }
}
#endif
