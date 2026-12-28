using UnityEngine;

namespace DontLookBehind.Player
{
    /// <summary>
    /// Unity Animator driver for the Feni Hero Survivor (feni_hero_survivor.glb).
    /// Synchronizes all 11 rigged animation clips:
    /// Idle, Walk, Run, Sprint, Jump, Land, Crouch, Aim, Shoot, Reload, Death.
    /// Compatible with Unity 2022.3 LTS and Unity 6 (URP).
    /// </summary>
    [DisallowMultipleComponent]
    public class HeroCharacterAnimator : MonoBehaviour
    {
        public Animator animator;
        public Transform headBone;
        public Transform weaponSocket;

        [Header("Damping")]
        public float speedDampTime = 0.12f;
        public float headLookWeight = 0.35f;

        private static readonly int HashSpeed = Animator.StringToHash("Speed");
        private static readonly int HashSprinting = Animator.StringToHash("IsSprinting");
        private static readonly int HashCrouching = Animator.StringToHash("IsCrouching");
        private static readonly int HashGrounded = Animator.StringToHash("IsGrounded");
        private static readonly int HashAiming = Animator.StringToHash("IsAiming");
        private static readonly int HashDead = Animator.StringToHash("IsDead");
        private static readonly int HashJump = Animator.StringToHash("Jump");
        private static readonly int HashLand = Animator.StringToHash("Land");
        private static readonly int HashShoot = Animator.StringToHash("Shoot");
        private static readonly int HashReload = Animator.StringToHash("Reload");

        private float recoilImpulse;
        private float currentSpeed;
        private bool wasGrounded = true;

        private void Awake()
        {
            if (animator == null)
            {
                animator = GetComponentInChildren<Animator>();
            }
            if (animator != null && headBone == null && animator.isHuman)
            {
                headBone = animator.GetBoneTransform(HumanBodyBones.Head);
            }
        }

        public void SyncLocomotion(
            float normalizedSpeed,
            bool isSprinting,
            bool isCrouching,
            bool isGrounded,
            bool isAiming,
            bool isDead,
            float dt)
        {
            currentSpeed = Mathf.Lerp(currentSpeed, normalizedSpeed, Mathf.Clamp01(dt * 12f));
            if (recoilImpulse > 0f) recoilImpulse = Mathf.Max(0f, recoilImpulse - dt * 7f);

            if (animator != null)
            {
                animator.SetFloat(HashSpeed, currentSpeed, speedDampTime, dt);
                animator.SetBool(HashSprinting, isSprinting);
                animator.SetBool(HashCrouching, isCrouching);
                animator.SetBool(HashGrounded, isGrounded);
                animator.SetBool(HashAiming, isAiming);
                animator.SetBool(HashDead, isDead);

                if (!wasGrounded && isGrounded)
                {
                    animator.SetTrigger(HashLand);
                }
            }
            wasGrounded = isGrounded;
        }

        public void TriggerJump()
        {
            if (animator != null) animator.SetTrigger(HashJump);
        }

        public void TriggerLand()
        {
            if (animator != null) animator.SetTrigger(HashLand);
        }

        public void TriggerShoot()
        {
            recoilImpulse = 1f;
            if (animator != null) animator.SetTrigger(HashShoot);
        }

        public void TriggerReload()
        {
            if (animator != null) animator.SetTrigger(HashReload);
        }

        public void TriggerDeath()
        {
            if (animator != null) animator.SetBool(HashDead, true);
        }

        private void LateUpdate()
        {
            // Subtle weapon recoil kickback & organic breathing sway layered on top of clip
            if (weaponSocket != null && recoilImpulse > 0.001f)
            {
                weaponSocket.localRotation *= Quaternion.Euler(-recoilImpulse * 6.5f, 0f, 0f);
            }
        }
    }
}
