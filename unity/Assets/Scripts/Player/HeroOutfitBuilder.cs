using UnityEngine;

namespace DontLookBehind.Player
{
    /// <summary>
    /// Enforces the exact reference outfit palette on imported glTF/URP materials
    /// for the Feni Hero Survivor (no military armor, unbranded beige T-shirt,
    /// washed charcoal-brown cargo pants, explicit black sneakers, matte black MOLLE backpack,
    /// rugged wristwatch, warm tan skin, and curly dark hair/beard).
    /// </summary>
    [DisallowMultipleComponent]
    public class HeroOutfitBuilder : MonoBehaviour
    {
        [Header("Reference Palette (Unbranded / Zero Military Armor)")]
        public Color skinColor = new Color32(0xC2, 0x8D, 0x76, 255);
        public Color hairBeardColor = new Color32(0x14, 0x13, 0x19, 255);
        public Color beigeTShirtColor = new Color32(0xB3, 0x9F, 0x8D, 255);
        public Color cargoPantsColor = new Color32(0x3B, 0x38, 0x35, 255);
        public Color blackShoesAndPackColor = new Color32(0x18, 0x18, 0x1D, 255);
        public Color shoeSoleColor = new Color32(0x26, 0x28, 0x2E, 255);
        public Color watchMetalColor = new Color32(0x45, 0x4A, 0x54, 255);

        [Header("Optional Texture Overrides")]
        public Texture2D faceUvTexture;
        public Texture2D skinAlbedoTexture;
        public Texture2D tshirtAlbedoTexture;
        public Texture2D cargoAlbedoTexture;
        public Texture2D gearAlbedoTexture;

        private static readonly int PropBaseColor = Shader.PropertyToID("_BaseColor");
        private static readonly int PropColor = Shader.PropertyToID("_Color");
        private static readonly int PropBaseMap = Shader.PropertyToID("_BaseMap");
        private static readonly int PropMainTex = Shader.PropertyToID("_MainTex");
        private static readonly int PropSmoothness = Shader.PropertyToID("_Smoothness");
        private static readonly int PropMetallic = Shader.PropertyToID("_Metallic");

        private void Awake()
        {
            ApplyReferencePalette();
        }

        [ContextMenu("Apply Reference Hero Outfit")]
        public void ApplyReferencePalette()
        {
            var renderers = GetComponentsInChildren<Renderer>(true);
            foreach (var r in renderers)
            {
                var mats = r.materials;
                for (int i = 0; i < mats.Length; i++)
                {
                    var m = mats[i];
                    if (m == null) continue;
                    string n = m.name.ToLowerInvariant();

                    if (n.Contains("heroface"))
                    {
                        SetColor(m, Color.white, 0.36f, 0.0f);
                        SetTex(m, faceUvTexture);
                    }
                    else if (n.Contains("heroskin"))
                    {
                        SetColor(m, skinColor, 0.40f, 0.0f);
                        SetTex(m, skinAlbedoTexture);
                    }
                    else if (n.Contains("herohair") || n.Contains("beard"))
                    {
                        SetColor(m, hairBeardColor, 0.22f, 0.05f);
                    }
                    else if (n.Contains("tshirt") || n.Contains("shirt"))
                    {
                        SetColor(m, beigeTShirtColor, 0.10f, 0.02f);
                        SetTex(m, tshirtAlbedoTexture);
                    }
                    else if (n.Contains("cargo") || n.Contains("pants"))
                    {
                        SetColor(m, cargoPantsColor, 0.12f, 0.02f);
                        SetTex(m, cargoAlbedoTexture);
                    }
                    else if (n.Contains("blackshoes") || n.Contains("pack") || n.Contains("gear"))
                    {
                        SetColor(m, blackShoesAndPackColor, 0.38f, 0.08f);
                        SetTex(m, gearAlbedoTexture);
                    }
                    else if (n.Contains("sole"))
                    {
                        SetColor(m, shoeSoleColor, 0.15f, 0.04f);
                    }
                    else if (n.Contains("watchmetal") || n.Contains("metal"))
                    {
                        SetColor(m, watchMetalColor, 0.72f, 0.85f);
                    }
                }
            }
        }

        private static void SetColor(Material m, Color col, float smoothness, float metallic)
        {
            if (m.HasProperty(PropBaseColor)) m.SetColor(PropBaseColor, col);
            if (m.HasProperty(PropColor)) m.SetColor(PropColor, col);
            if (m.HasProperty(PropSmoothness)) m.SetFloat(PropSmoothness, smoothness);
            if (m.HasProperty(PropMetallic)) m.SetFloat(PropMetallic, metallic);
        }

        private static void SetTex(Material m, Texture2D tex)
        {
            if (tex == null) return;
            if (m.HasProperty(PropBaseMap)) m.SetTexture(PropBaseMap, tex);
            if (m.HasProperty(PropMainTex)) m.SetTexture(PropMainTex, tex);
        }
    }
}
