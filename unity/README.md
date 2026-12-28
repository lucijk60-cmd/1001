# DON'T LOOK BEHIND — Unity C# 3D Codebase

এই ফোল্ডারে **DON'T LOOK BEHIND**-এর সকল **3D এবং মাল্টিপ্লেয়ার সিস্টেমের সম্পূর্ণ C# (Unity) স্ক্রিপ্ট** তৈরি করে রাখা হয়েছে।

> **গুরুত্বপূর্ণ নোট:** ওয়েব ব্রাউজারে (`React + Vite + Node.js`) C# সরাসরি চালানো যায় না, তাই আপনার লাইভ ওয়েব প্রিভিউটি **Three.js + TypeScript**-এ সম্পূর্ণ চালু রাখা হয়েছে। এই C# স্ক্রিপ্টগুলো **Unity 2022.3 LTS / Unity 6**-এ ওপেন করে নেটিভ **Android APK** বা **Windows EXE** বিল্ড করার জন্য প্রস্তুত।

## C# স্ক্রিপ্টগুলোর তালিকা (`Assets/Scripts/`)

| ফাইল | কাজ |
|---|---|
| `Core/GameTypes.cs` | সকল ৪টি ক্যারেক্টার (`vex`, `mara`, `kael`, `dante`), ১০টি অস্ত্র, Enemy State, Squad Room DTO, এবং Diamond Extraction receipt টাইপ |
| `Core/GraphicsAndSettingsManager.cs` | `Low / Medium / High / Ultra` গ্রাফিক্স কোয়ালিটি এবং `30 / 45 / 60 / Unlimited` FPS Cap (Android ব্যাটারি সেভিংসহ) |
| `World/BangladeshWorldBuilder.cs` | বাংলাদেশের lat/lon প্রজেকশন, ৫টি ব্রিজ (পদ্মা ব্রিজ steel-truss সহ), টেরেইন হাইট এবং Day/Dusk/Dawn/Night/Storm ওয়েদার |
| `Lobby/SquadLobbyPodium.cs` | পদ্মা নদীর পাড়ে Free Fire-স্টাইল **4-Slot Squad Podium** (শুধু আসল সংযুক্ত প্লেয়ার দেখায়, খালি স্লটে কোনো ফেক বট নেই) |
| `Player/SurvivorController.cs` | 3rd/1st Person ক্যামেরা, মুভমেন্ট, স্ট্যামিনা, ক্রাউচ, স্প্রিন্ট, ফ্ল্যাশলাইট, রিলোড, ADS, রেইকাস্ট হেডশট/অ্যান্টি-ঘোস্ট ড্যামেজ, `HeroCharacterAnimator` হুক ও মোবাইল টাচ হুক |
| `Player/HeroCharacterAnimator.cs` | ১১টি অ্যানিমেশন ক্লিপ (`Idle`, `Walk`, `Run`, `Sprint`, `Jump`, `Land`, `Crouch`, `Aim`, `Shoot`, `Reload`, `Death`) ও রিকয়েল সিঙ্ক |
| `Player/HeroOutfitBuilder.cs` | রেফারেন্স-ম্যাচড URP PBR ম্যাটেরিয়াল ও কালার প্যালেট (ব্র্যান্ড-মুক্ত বেইজ টি-শার্ট `#b39f8d`, ওয়াশড চারকোল কার্গো প্যান্ট `#3b3835`, **কালো জুতা** `#141519`, ম্যাট ব্ল্যাক MOLLE ব্যাকপ্যাক `#18181d`, কালো রিস্টওয়াচ ও কোঁকড়া চুল/দাড়ি — কোনো মিলিটারি আর্মার নেই) |
| `Editor/HeroCharacterSetupWizard.cs` | ওয়ান-ক্লিক Unity Editor উইজার্ড (`Tools -> DON'T LOOK BEHIND -> Setup Hero Character`) যা ১১-স্টেট `HeroAnimator.controller`, টেক্সচার ও রেডি-টু-প্লে Prefab তৈরি করে |
| `Models/feni_hero_survivor.glb` | ১৭-জয়েন্ট রিগড ও ১১টি অ্যানিমেশনসহ অপ্টিমাইজড glTF 2.0 হিরো মডেল (`~683 KB`, ৫টি এমবেডেড PNG টেক্সচারসহ) |
| `Textures/Characters/*.png` | `hero_face_uv.png`, `hero_face_albedo.png`, `hero_skin_albedo.png`, `hero_tshirt_albedo.png`, `hero_cargo_albedo.png`, `hero_gear_albedo.png` |
| `AI/HorrorEnemyAI.cs` | Patrol, Search, Chase, Attack, Stunned ও Dead FSM (Ancient Demon ও Mutated Experiment বসসহ) |
| `Network/SquadNetworkClient.cs` | সরাসরি এই প্রজেক্টের **Node.js `/ws` সার্ভার** ও `/api/extraction/settle` এন্ডপয়েন্টে যুক্ত হওয়া রিয়েল C# WebSocket ক্লায়েন্ট |

## Unity-তে হিরো ক্যারেক্টার সেটআপ করার নিয়ম

1. **Unity Hub** থেকে **Unity 2022.3 LTS** বা **Unity 6** (URP 3D টেমপ্লেট) ওপেন করুন।
2. `Window -> Package Manager -> + -> Add package by name` দিয়ে **`com.unity.cloud.gltfast`** ইনস্টল করুন (যাতে `.glb` মেশ, স্কেলেটন ও ১১টি অ্যানিমেশন ক্লিপ সরাসরি ইম্পোর্ট হয়)।
3. `unity/Assets/` ফোল্ডারের সব ফাইল (`Models`, `Textures`, `Scripts`, `Editor`) আপনার Unity প্রজেক্টের `Assets/`-এ কপি করুন।
4. টপ মেনু থেকে **`Tools -> DON'T LOOK BEHIND -> Setup Hero Character`** ক্লিক করে **`Build Complete Hero Survivor Prefab`** চাপুন।
5. `SquadNetworkClient` কম্পোনেন্টের `wsUrl` এবং `httpBaseUrl`-এ আপনার লাইভ Node.js সার্ভার URL দিন।
6. **Android APK** বিল্ড করতে `Build Settings -> Android` সিলেক্ট করে `Switch Platform -> Build` দিন (এই ওয়েব এনভায়রনমেন্টে .NET, Blender বা Unity Editor ইনস্টল নেই, তাই এখান থেকে সরাসরি C# কম্পাইল বা `.apk` বিল্ড করা সম্ভব নয়)।

