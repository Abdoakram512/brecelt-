# خطة تنفيذ موقع الإسورة الذكية

Dec 10, 2026 · @Abo Aobida

## تعليمات للـ AI المنفذ

الخطة دي مكتوبة عشان Claude ينفذها مرحلة مرحلة. الموقع موقع عرض لمشروع تخرج «الإسورة الذكية»، إسورة للأطفال الصم وضعاف السمع معاها تطبيق لأولياء الأمور، وموجه للجنة التخرج ولجهة ممولة.

**قواعد التنفيذ:**

1. اقرأ الخطة كلها الأول. بعدين نفّذ مرحلة واحدة بس بالترتيب، وبعد كل مرحلة وقّف، واكتب اللي اتعمل وإزاي يتجرب، واستنى الموافقة قبل اللي بعدها.
2. المرحلة ما تتحسبش خلصانة غير لما كل بنود «تخلص لما» المكتوبة جنبها تتحقق، والبناء يعدي من غير أخطاء TypeScript ولا أخطاء في الـ console.
3. ما تخترعش محتوى: لا نصوص عربي، ولا أرقام أو إحصائيات، ولا أسامي. النصوص كلها في `site.ts` و`team.ts`، وأي حاجة ناقصة تبقى placeholder متعلم عليه.
4. إنت اللي بتعمل كل الصور والفيديوهات والأصوات، بالطريقة المكتوبة في «المرحلة 0: توليد الأصول»، وبتحطها بنفس الأسماء والمسارات المكتوبة في الخطة. لحد ما توصل، اعمل لكل أصل placeholder بنفس الاسم والمقاس (مستطيل كريمي مكتوب عليه كوده زي `Z2`، وملف صوت صامت). الكود ما يتغيرش لما الملف الحقيقي يتحط.
5. الإسورة تتبنى بالكود جوه Three.js (procedural)، مفيش ملفات 3D خارجية.
6. ممنوع أي عنصر من عمود «في حكاية» في جدول القسم الجاي، حتى لو بدا حل أسهل.
7. المكتبات هي اللي في قسم التقنيات بس. لو محتاج مكتبة تانية، أو لقيت حاجة مش واضحة أو متعارضة في الخطة، اسأل الأول.
8. الكود بيترفع على [github.com/Abdoakram512/brecelt-](https://github.com/Abdoakram512/brecelt-.git) (الـ remote: `https://github.com/Abdoakram512/brecelt-.git`). حط الخطة في الريبو باسم `PLAN.md`، وملفات `.env` ومفاتيح Supabase وأي مفاتيح تانية ما تترفعش (حطهم في `.gitignore`). بعد كل مرحلة commit واضح باسمها وpush، زي `phase-2: bracelet + board`.

الـ prompts اللي في قسم «مراحل التنفيذ» هي مواصفات كل مرحلة، وباقي الأقسام هي المرجع للألوان والحركة والمحتوى.

## الفكرة والاتجاه

الموقع نفسه هو الإسورة: الزائر بيستخدمه بإيده زي ما الطفل بيستخدم الإسورة، مش بيتفرج عليه زي فيلم. الجمهور نوعين: لجنة التخرج (تشوف شغل الطلاب وأساميهم)، والجهة الممولة (تفهم المشكلة وتقتنع إن الحل يستاهل الدعم). مفيش أسعار في الموقع في المرحلة دي.

**المبادئ الستة:**

1. **التنقل بالرموز.** القائمة لوحة رموز زي شاشة الإسورة، والزائر بيتكلم بالرموز من أول ثانية.
2. **جهاز واحد ثابت.** الإسورة موديل 3D واحد بيظهر في كل الموقع، فشكلها ما بيتغيرش من صورة للتانية، والزائر يقدر يلفها ويفكها بإيده.
3. **الحركة في المكان.** رحلة الرسالة zoom متصل من الإسورة لحد موبايل الأم، مش سكرول طويل.
4. **الضوء والنبض أولًا.** كل تفاعل ليه نبضة ضوء ونمط اهتزاز. الأصوات من ElevenLabs طبقة إضافية مقفولة لوحدها، والموقع مفهوم كامل من غيرها.
5. **موبايلك هو الإسورة.** على الموبايل الشاشة كلها بتتحول لواجهة الإسورة وبتهتز فعلًا، ويوم المناقشة ممكن موبايل عضو اللجنة يبقى «موبايل الأم» ويستقبل رسالة حقيقية.
6. **الصراحة.** المشروع تصور مقترح لسه ما اتصنعش، والموقع بيقول كده. الموقع بيعرض آخر موقع معروف ووقت آخر تحديث، مش تتبع مستمر.

**الحاجات اللي مستخدمة في حكاية وممنوع تتكرر هنا:**

| في حكاية | البديل في الإسورة |
| --- | --- |
| خلفية سودا وذهبي، جو سينمائي، والبداية شاشة سودا | خلفية كريمي فاتحة، جو منتج في نور النهار، والبداية إسورة نايمة بتصحى |
| مشغل فيديو: timecode وفصول وscrubber وعد تنازلي | لوحة رموز للتنقل وzoom في المكان |
| ساعة شغالة ويوم في الفصل مع طفلة والجرس | نداء الأم في البيت، وزرار «بدون الإسورة / بالإسورة» |
| شاشة متقسمة جوه وبره النظارة | شاشة واحدة والكاميرا بتتحرك |
| راوي بالصوت وراوي بلغة الإشارة وترجمة | نبض وضوء واهتزاز، وأصوات واجهة خفيفة |
| سؤال «اسمك إيه» في الأول | الزائر يبدأ بدوسة تصحّي الإسورة |
| الأسامي تترات في الآخر | الأسامي محفورة على السوار |
| preloader مربعات pixel | 3 نقط بتنبض بإيقاع «رسالة من الأهل» |
| صور ومشاهد مرسومة | موديل 3D للجهاز وصور Dreamina للناس والأماكن |

## الهوية البصرية

**الفكرة:** عالم الطفل ساكت لحد ما الإسورة تنوّره. الموقع بيبدأ رمادي هادي («السكوت»)، وأول دوسة على الإسورة النور الأصفر بيطلع من مركزها ويغرّق الصفحة كلها. الصفحة نفسها هي النور. ده العنصر الجريء الوحيد، وكل حاجة حواليه هادية ومنضبطة. (اتغيرت من الكريمي والكحلي بعد ملاحظة صاحب المشروع إن الألوان قديمة وشكلها مولّد.)

| الاستخدام | اللون | القيمة |
| --- | --- | --- |
| السكوت (الإسورة نايمة) | رمادي هادي | #D9DADF |
| النور (الصفحة بعد الصحيان + المسارح الـ 3D) | أصفر شمس — من النقط الصفرا في غلاف العرض | #FFD23F |
| النصوص والعناوين والسوار | أزرق قلم جاف | #1D2799 |
| خلفية الأقسام | أبيض | #FFFFFF |
| رسالة من الأهل | أخضر نعناعي | #14C8A0 |
| تنبيه مدرسي | أصفر شمس | #FFD23F |
| تذكير مهم / طلب مساعدة | أحمر مرجاني | #FF5A4F |
| زجاج شاشة الإسورة | كحلي غامق | #0E1340 |

القيم دي في `src/styles/global.css` و`src/core/palette.ts` (للـ 3D والـ canvas) ولازم يفضلوا متطابقين.

**لوحة الرموز ملونة** زي لوحات التواصل اللي بيستخدمها الأطفال: كل رمز ليه لونه (ليه؟ مرجاني فاتح، رسالة نعناعي، من جوه لبني، الفريق أبيض، عايز أتواصل أصفر). القسم بيفتح من الرمز بنفس لونه، وهيدر القسم بيفضل بلونه.

**الإسورة:** سوار سيليكون أزرق، جسم أبيض ناعم، وحلقة الليد بيضا وهي مستنية (الإشارات بتنور بلونها).

**الخطوط:** Lalezar للعناوين وكلام الرموز (خط بوسترات عربي تقيل بروح يفط الشارع المصري، وزن واحد)، وIBM Plex Sans Arabic لكل حاجة بتتقري أو بتتداس. مفيش ظلال تحت الكروت؛ الفصل بالألوان المسطحة.

**الأشكال:** الزوايا حسب المستوى: 36px للمسارح، 22px للرموز، والأزرار كبسولة كاملة. الرموز كبيرة وواضحة بنفس روح شاشة الاحتياجات في العرض.

**الحركة:**

- **الضوء بيمشي كخط.** أي رسالة بتتحرك كخط ضوء رفيع زي الخيط الذهبي في غلاف العرض، وده العنصر اللي بيربط كل أقسام الموقع ببعض.
- **نبضة الضوء:** هالة بتكبر وتختفي، وده التوقيع البصري للموقع كله.
- **الضغط بإحساس spring:** الرمز ينزل وينطّ لفوق بخفة (spring physics في GSAP)، مش easing عادي، فيحسسك إنه زرار مطاطي حقيقي.
- **3 مدد بس للحركة في الموقع كله:** 200ms للضغط والتفاعلات الصغيرة، و600ms للنبضة وظهور الكروت، و1200ms للـ zoom والانتقال بين الأقسام.
- **أنماط الاهتزاز:** اهتزازتين قصيرتين لرسالة الأهل، وواحدة طويلة لتنبيه المدرسة، و3 متدرجة للتذكير المهم. كل نمط ليه رسمة نبض على الشاشة واهتزاز حقيقي على أندرويد.

**التوقيع اللمسي:** النقط الصفرا اللي تحت العنوان في غلاف العرض تبقى رمز المشروع: 3 نقط بتنبض بإيقاع نمط «رسالة من الأهل». نفس الإيقاع بيظهر في اللودر، وفي مؤشر الماوس فوق أي رمز، وفي علامة القسم الحالي، وصورة المشاركة.

## خريطة الموقع والأقسام

الموقع صفحة واحدة، والرئيسية هي شاشة الإسورة نفسها: 4 رموز وشريط تحتهم، زي واجهة الاحتياجات في العرض بالظبط. كل رمز بيفتح قسم، وزرار «رجوع» دايمًا بيرجعك للوحة.

1. **شاشة الصحيان (Wake).** الموقع بيفتح في نور النهار على خلفية كريمي، والإسورة الـ 3D نايمة وشاشتها باهتة والـ 3 نقط بتنبض تحتها. الزائر يدوس عليها فتصحى بنبضة ضوء، وتظهر جملة واحدة: «ماما بتنادي… وهو مش سامع». بعدها اللوحة تنور رمز رمز. على الموبايل الإسورة بتكبر لحد ما شاشتها تملا الموبايل كله، مع جملة «موبايلك دلوقتي هو الإسورة».
2. **لوحة الرموز (الرئيسية).** 4 رموز كبيرة + شريط سفلي:
   - رمز «ليه؟» يفتح قسم المشكلة.
   - رمز «رسالة» يفتح رحلة الرسالة.
   - رمز «من جوه» يفتح الإسورة المفككة ونطاق النسخة الأولى.
   - رمز «الفريق» يفتح السوار المحفور عليه الأسامي.
   - الشريط السفلي «عايز أتواصل» يفتح قسم دعم المشروع، بنفس مكان زرار «أريد التواصل مع والدي» في العرض.
3. **المشكلة: بدون الإسورة / بالإسورة.** مشهد واحد: الأم في المطبخ بتنادي، والطفل ضهره ليها وبيلعب. تحت المشهد 3 سطور بس للمشاكل التلاتة من العرض، وإحصائية واحدة موثقة عن الأطفال الصم في مصر بمصدرها. زرار واحد كبير بيبدل بين حالتين:
   - «بدون الإسورة»: موجات الصوت بتخرج من الأم وبتبهت قبل ما توصله، وهو مش واخد باله.
   - «بالإسورة»: نفس النداء، بس الإسورة على إيده تنور وتهتز، وهو يلف ويبص لها.
4. **رحلة الرسالة (infinite zoom).** الزائر يختار رمز (مثلًا «أريد ماء»)، والكاميرا تبعد بـ zoom متصل من الشاشة للإيد للطفل لحوش المدرسة من فوق. من هناك المشهد يتحول لخريطة SVG مرسومة لحي في القاهرة، وخط الضوء يمشي من المدرسة للبيت. بعدين zoom لجوه البيت لحد شاشة موبايل الأم، والإشعار يوصل. الأم ترد، والرد يرجع بنفس الطريق بسرعة ويخلص بنبضة واهتزاز على الإسورة. جوه الرحلة تظهر ميزات تطبيق ولي الأمر: لوحة المتابعة، وآخر موقع ووقت آخر تحديث، وتخصيص الرموز.
5. **لغة الاهتزاز.** فاصل صغير جوه رحلة الرسالة: 3 كروت للأنماط الثلاثة، والزائر يدوس على أي كارت فيحس بالنمط (أندرويد) أو يشوفه نبضات.
6. **من جوه.** الموديل الـ 3D نفسه بيتفك لما الزائر يسحب، وأجزاؤه بتبعد عن بعض: الشاشة، موتور الاهتزاز، حلقة الليد، البطارية، شريحة الاتصال، السوار. كل جزء عليه علامة «النسخة الأولى» أو «تطوير لاحق»، والجزء ده كله موجه للممول.
7. **الفريق.** السوار من نفس الموديل بيلف ببطء، وأسامي الطلاب محفورة عليه، واسم المشرف على القفل. لما تدوس على اسم يتنور ويظهر في كارت كبير واضح، عشان الأسامي تفضل مقروءة.
8. **ادعم المشروع.** جملة واحدة عن احتياج المشروع (اعتماد المواصفات وتجربة مع أطفال وأولياء أمور)، وزرار تواصل واحد، وملاحظة صريحة: «المشروع تصور مقترح، لم يُصنع أو يُختبر بعد».
9. **العرض الحي بجهازين (اختياري).** على اللابتوب يظهر QR، وعضو اللجنة أو الممول يمسحه بموبايله فيتحول لـ«موبايل الأم». الطالب يدوس رمز على اللابتوب، والإشعار يوصل موبايل الضيف ويهتز في إيده، ولو رد الرد ينور على الإسورة في اللابتوب.
10. **وضع العرض.** التنقل بين الأقسام بالأسهم أو الـ clicker يوم المناقشة، والموقع ما يستناش دوسة ماوس.

## الأصول البصرية: موديل 3D وDreamina

الإسورة نفسها موديل 3D بيتبنى بالكود، وDreamina للمشاهد اللي فيها ناس وأماكن بس، والخريطة SVG بالكود. السبب إن Dreamina بيطلع جهاز مختلف شوية في كل صورة، والعروض المفككة اللي بيولدها الـ AI بتطلع أجزاء مالهاش معنى.

### الموديل 3D بالكود (M1)

الموديل بيتبنى جوه Three.js من أشكال أساسية، من غير GLB ولا Blender، في `src/three/BraceletModel.tsx`.

| الجزء (اسم الـ mesh) | إزاي يتبنى | الخامة |
| --- | --- | --- |
| `strap` | TubeGeometry على منحنى بيضاوي مقفول بحجم رسغ طفل، مفلطح بنسبة 4:1 | سيليكون كحلي #1B2A4A، roughness 0.8 |
| `accent` | أنبوبة أنحف على حافة السوار الخارجية | أخضر مزرق #17A89A |
| `body` | RoundedBox منحني شوية مع الرسغ | كحلي، roughness 0.5 |
| `screen` | مستطيل زواياه دايرية، أصغر وأنعم من شاشة الساعة الذكية | أسود لامع، وعليها لوحة الرموز حية |
| `led_ring` | حلقة رفيعة حوالين الشاشة | emissive، لونها وشدتها من النبضة |
| `motor` · `battery` · `chip` | أشكال بسيطة جوه الجسم، بتبان بس مع التفكيك | رمادي معدني فاتح |
| `clasp` | RoundedBox صغير تحت السوار | ذهبي #E8B04B معدني |

- **الـ props:** `awake` (نايمة / صاحية)، `exploded` من 0 لـ 1 (كل جزء يبعد على محوره)، `ledColor`، `names` (للحفر على السوار).
- **الـ UV بتاع السوار ماشي بطوله**، فالأسامي بتترسم على CanvasTexture وتلف معاه من غير تشوه.
- **الإضاءة:** Environment هادي + نور رئيسي واحد + ظل ناعم تحت الإسورة، على خلفية كريمي.
- **صفحة ضبط (`/lab`)** فيها orbit controls وsliders للـ awake والـ exploded والمقاسات، عشان نظبط الشكل قبل ما يدخل الموقع. الصفحة دي مش بتظهر في نسخة الـ production.
- **صور ثابتة من الموديل:** صورة المشاركة (1200×630) وصورة مؤقتة تظهر لحد ما Three.js يحمل، الاتنين بيتصوروا من صفحة الضبط.

### مشاهد Dreamina

**ثبات الشخصيات:** الأول نعمل character sheet للطفل (C1) وللأم (C2)، كل واحد من 3 زوايا، ونستخدمهم reference في كل مشهد بعد كده. الإسورة في المشاهد تفضل صغيرة، والنور بتاعها بيتضاف بالكود.

**الـ infinite zoom:** اللقطات Z1 لحد Z3 بتتعمل ورا بعض بـ Expand (outpainting) في Dreamina: نبدأ باللقطة الأقرب، وكل لقطة بعدها توسيع للي قبلها بنسبة 2x من النص. كده كل صورة موجودة حرفيًا جوه اللي بعدها، والكود يعمل zoom سلس بينهم. نفس الفكرة لـ Z4 وZ5 في البيت.

| الكود | النوع | فين في الموقع | المقاس |
| --- | --- | --- | --- |
| M1 | موديل 3D بالكود (Three.js) | الصحيان، اللوحة، من جوه، الفريق، صورة المشاركة | مفيش ملف |
| C1 | character sheet | مرجع الطفل (مش بيظهر في الموقع) | 16:9 |
| C2 | character sheet | مرجع الأم (مش بيظهر في الموقع) | 16:9 |
| P1 | صورة | المشكلة: الأم بتنادي والطفل ضهره ليها | 16:9 + 4:5 للموبايل |
| P2 | صورة | المشكلة: نفس المشهد والطفل بيلف ويبص | 16:9 + 4:5 |
| Z1 | صورة | الرحلة: إيد الطفل والإسورة من قريب جدًا | 16:9 |
| Z2 | صورة (Expand من Z1) | الطفل كله في حوش المدرسة | 16:9 |
| Z3 | صورة (Expand من Z2) | حوش المدرسة من فوق | 16:9 |
| Z4 | صورة | شاشة موبايل الأم من قريب (شاشة فاضية) | 16:9 |
| Z5 | صورة (Expand من Z4) | الأم في الصالة ماسكة الموبايل | 16:9 |
| V1 | فيديو loop 5ث | حركة هادية في P1 (ستارة، ضل) | 16:9 |
| V2 | فيديو loop 5ث | حركة هادية في Z5 (الأم بتتنفس، نور العصر) | 16:9 |

**الـ prompts:**

```text
STYLE (add to every prompt): soft premium 3D animated-film look, warm cream and daylight palette, deep navy and teal accents with a small warm-gold touch, soft natural light, gentle shadows, calm and hopeful, Egyptian setting, no text, no letters, no logos.

C1: Character sheet of an Egyptian boy, about 8 years old, short curly dark hair, white school shirt and navy trousers, a small navy silicone wristband on his left wrist, front view, side view and back view on a plain cream background.

C2: Character sheet of an Egyptian mother in her thirties, soft teal hijab, cream long-sleeve top, kind face, front view, side view and back view on a plain cream background.

P1: (refs C1, C2) A bright Cairo apartment, the mother in the kitchen doorway calling out with one hand raised, the boy on the living-room rug with his back to her, building blocks, unaware, warm afternoon light, wide shot, room on both sides for overlays.

P2: (refs C1, C2, same framing as P1) The same moment, the boy has just turned his head toward his mother, looking at his wrist, a small smile.

Z1: (ref C1) Extreme close-up of the boy's left wrist and small hand with the navy wristband, sunny schoolyard softly blurred behind, the wristband centered in the frame.

Z2: Expand Z1 by 2x: the whole boy standing in a sunny Egyptian schoolyard with a backpack, the wrist exactly where the close-up was.

Z3: Expand Z2 by 2x: high wide view of the schoolyard and the school building, children playing, the boy small in the middle.

Z4: (ref C2) Close-up of a woman's hand holding a phone, the phone screen plain and dark, cream sofa fabric behind.

Z5: Expand Z4 by 2x: the mother sitting on a cream sofa in a bright living room, looking at her phone, warm afternoon light.
```

**الفيديوهات:** V1 وV2 بس، image-to-video من P1 وZ5 بحركة قليلة جدًا (`very subtle motion, seamless loop, static camera`). كل الانتقالات والـ zoom بالكود، فمفيش تشوهات في النص، والزائر يقدر يرجع ويقدم بالسحب.

**الخريطة (مش من Dreamina):** SVG مبسطة بألوان الموقع، شوارع وبلوكات ومبنى مدرسة ومبنى بيت، وخط الضوء بيترسم عليها بـ GSAP.

**أسماء الملفات (ثابتة، الكود بيعتمد عليها):**

- الصور: `public/media/<code>.webp` للابتوب و`public/media/<code>-m.webp` للموبايل، زي `Z2.webp` و`Z2-m.webp`.
- الفيديوهات: `public/media/V1.mp4` و`public/media/V1.webm`.
- الأصوات: `public/audio/A1.mp3` و`public/audio/A1.webm`.
- C1 وC2 مرجع للتصوير بس، ومش بيتحطوا في المشروع.

### المرحلة 0: توليد الأصول (Claude)

Claude بيعمل كل الأصول بنفسه. بيبدأ بالـ connector المتاح، واللي ما ينفعش منه بيعمله من الموقع نفسه في المتصفح.

| الأصل | الطريقة الأولى | لو ما نفعتش |
| --- | --- | --- |
| C1، C2، P1، P2، Z1، Z4 | ElevenLabs connector، موديل bytedance-seedream-5.5 (نفس عيلة Dreamina) | Dreamina في المتصفح |
| Z2، Z3، Z5 (التوسيع) | Dreamina في المتصفح، أداة Expand (أدق حاجة للـ infinite zoom) | ElevenLabs connector: تعديل بالصورة اللي قبلها كـ reference |
| V1، V2 | ElevenLabs connector، image-to-video من P1 وZ5 | Dreamina في المتصفح |
| A1–A11 | ElevenLabs Sound Effects | موقع ElevenLabs في المتصفح |
| A12 | ElevenLabs Music | موقع ElevenLabs في المتصفح |

**قواعد التوليد:**

- **التسجيل:** لو موقع طلب تسجيل دخول، المالك هو اللي بيدخل بياناته، وClaude ما يكتبش باسورد أبدًا.
- **الرصيد:** اسأل عن الرصيد قبل أول توليد، واستخدم estimate قبل أي فيديو. ممنوع تعيد نفس التوليد بدافع «مرة كمان»؛ لو النتيجة مش كويسة، عدّل الـ prompt الأول.
- **نقاط اعتماد من المالك (وقّف واعرض النسخ):** C1 وC2، بعدين P1، بعدين Z1. باقي الأصول بتمشي على نفس المراجع بعد الموافقة، وبتتعرض كلها مرة واحدة في الآخر.
- **الجودة:** بص على كل صورة قبل ما تحطها: مفيش نص أو حروف جوهها، والشخصيات شبه C1 وC2، وفي Z2–Z3 وZ5 الصورة اللي قبلها موجودة بالظبط في النص.
- **الحفظ:** نزّل أعلى جودة، وانقل الملف من مجلد التنزيلات لمساره، وحوّله webp (ونسخة `-m` للموبايل) أو mp4 + webm أو mp3 + webm بـ ffmpeg. واحفظ كل prompt اتستخدم في `assets/prompts.md` عشان أي أصل يتعمل تاني.
- **الإحصائية:** ابحث على الويب عن رقم واحد عن الأطفال الصم أو ضعاف السمع في مصر من مصدر رسمي (WHO أو الجهاز المركزي للتعبئة والإحصاء)، افتح الصفحة نفسها، وحط الرقم واللينك في `site.ts`. لو ما لقيتش مصدر رسمي، سيب الـ placeholder وقول للمالك.

```text
PHASE 0 — Generate assets (after Phase 1, before Phase 3)
Using the plan's asset table, STYLE line and prompts, generate every asset yourself. Order: C1, C2 → stop for approval → P1 → approval → P2 (same framing, refs C1/C2/P1) → Z1 → approval → Z2, Z3 (2x expansions of the previous image) → Z4 → Z5 (2x expansion) → V1, V2 (estimate first) → A1–A11 sound effects → A12 music → the statistic. Use the ElevenLabs connector first (images: bytedance-seedream-5.5; edits with reference images; image-to-video for V1/V2; sound effects and music). Use the browser for what the connector cannot do well or at all: Dreamina's Expand tool for Z2, Z3, Z5, and the ElevenLabs or Dreamina websites if the connector fails or has no credits. If a site needs sign-in, ask the owner to sign in; never type passwords. Check every result (no text in the image, characters match C1/C2, expansions contain the previous image exactly at the centre) before saving. Save to the plan's paths, convert with ffmpeg (webp + -m mobile version, mp4 + webm, mp3 + webm), log every prompt in assets/prompts.md, and mark the asset as real in assets.ts. Never re-run an identical generation; change the prompt first. Report credits used at the end.
Done when: no placeholders remain in assets.ts and the owner approved the checkpoints.
```

## أصول ElevenLabs: الأصوات

الأصوات كلها من Sound Effects وMusic في ElevenLabs، ومفيش راوي بالصوت. كل صوت ليه مقابل بصري بيحصل في نفس اللحظة، فاللي ما بيسمعش مش بيفوته حاجة.

**قواعد الصوت:**

- الصوت مقفول لوحده أول ما الموقع يفتح، وفيه زرار صغير في الركن يشغله.
- أصوات الواجهة قصيرة (أقل من ثانية) وهادية، وكل ملف أقل من 50KB.
- نصدر كل صوت mp3 وwebm/ogg، ونشغلهم بـ Howler.js.
- الأصوات بتمشي مع الاهتزاز: نفس النمط ونفس التوقيت، فالصوت والنبض والاهتزاز ثلاث طبقات لنفس اللحظة.

| الكود | الصوت | فين في الموقع | الـ prompt في Sound Effects |
| --- | --- | --- | --- |
| A1 | صحيان الإسورة | أول دوسة على الإسورة النايمة | soft electronic power-on hum that swells gently, warm, 1 second |
| A2 | دوسة الرمز | كل رموز اللوحة | soft rounded tap on a rubber button, subtle, 0.2 seconds |
| A3 | إرسال رسالة | بداية الرحلة | gentle airy whoosh rising upward, light, 0.6 seconds |
| A4 | وصول الإشعار | موبايل الأم والعرض الحي | warm two-note notification chime, friendly, 0.8 seconds |
| A5 | رسالة من الأهل | نمط الاهتزاز 1 | two short soft low buzzes like a smartwatch vibration |
| A6 | تنبيه مدرسي | نمط الاهتزاز 2 | one long soft low buzz like a smartwatch vibration, 1 second |
| A7 | تذكير مهم | نمط الاهتزاز 3 | three soft buzzes getting slightly stronger each time |
| A8 | حركة الـ zoom | أثناء الـ infinite zoom | soft continuous air movement, smooth and quiet, 2 seconds |
| A9 | الإسورة بتتفك | قسم «من جوه» | soft precise mechanical separation, small parts gliding apart |
| A10 | نداء الأم (مكتوم) | قسم المشكلة، حالة «بدون الإسورة» | a woman's voice calling a name from another room, heavily muffled as if through water, fading out |
| A11 | التوقيع (3 نقط) | اللودر واللوجو | three tiny soft bell-like ticks in a gentle rhythm, 0.6 seconds |
| A12 | خلفية موسيقية | الموقع كله، هادية جدًا | (Music) calm minimal ambient loop, soft piano and warm pads, hopeful, 60 seconds, seamless loop |

A10 هو الصوت الوحيد اللي فيه كلام، ومعمول مكتوم على القصد: الزائر اللي شغال الصوت يحس لحظة بإيه اللي الطفل مش سامعه. وموجات الصوت المرسومة بتقول نفس المعنى للي مش شغال الصوت.

لو الفريق عايز صوت بشري، مكانه الوحيد المناسب هو ملخص قصير (30 ثانية) اختياري في قسم «ادعم المشروع» بزرار تشغيل ومعاه النص مكتوب. الراوي اللي بيحكي القصة كلها ده أسلوب حكاية ومش هنكرره.

## التقنيات وبنية المشروع

الموقع Vite + React + TypeScript، وبيتنشر على Vercel زي حكاية. مفيش backend غير خدمة realtime اختيارية للعرض الحي، وزرار التواصل بيفتح إيميل أو فورم جاهزة.

| المكتبة | الغرض |
| --- | --- |
| GSAP (core + Flip) | نبضات الضوء، الانتقال من اللوحة للقسم، الـ infinite zoom، رسم خط الضوء على الخريطة |
| Three.js + @react-three/fiber + drei | بناء الموديل M1 بالكود (RoundedBox وTubeGeometry)، لفه وتفكيكه، شاشته الحية، والأسامي المحفورة على السوار |
| Howler.js | تشغيل أصوات ElevenLabs وزرار الصوت |
| Vibration API (من غير مكتبة) | اهتزاز حقيقي على أندرويد، والآيفون بياخد النبضات المرسومة بس |
| Supabase Realtime (اختياري) | العرض الحي بجهازين: قناة broadcast مؤقتة لكل جلسة، من غير قاعدة بيانات ولا تسجيل دخول |
| qrcode (اختياري) | QR العرض الحي على اللابتوب |

الموقع مش معتمد على السكرول، فمش محتاجين Lenis ولا ScrollTrigger. التنقل بالدوس والسحب والأسهم، وكل قسم ليه رابط خاص (`#problem` مثلًا) عشان يتبعت لوحده.

```text
smart-bracelet-website/
  public/
    media/        P1–P2, Z1–Z5 (webp, و-m للموبايل) + V1–V2 (mp4 + webm) + og.png + poster.webp
    audio/        A1–A12 (mp3 + webm)
  src/
    content/
      site.ts     كل النصوص العربي في مكان واحد
      team.ts     أسامي الطلاب والمشرف
      assets.ts   خريطة الأصول: الكود → المسار + هل هو placeholder
    core/
      signal.ts   النبضة الموحدة: ضوء + صوت + اهتزاز في نداء واحد
      sound.ts    Howler + حالة زرار الصوت
      haptics.ts  أنماط الاهتزاز الثلاثة
      motion.ts   المدد التلاتة والـ spring الموحد
      live.ts     العرض الحي (اختياري)
    three/
      BraceletModel.tsx  ScreenTexture.tsx  EngravedStrap.tsx  Lab.tsx
    sections/
      Wake.tsx  Board.tsx  Problem.tsx  Journey.tsx  CityMap.tsx
      Haptics.tsx  Inside.tsx  Team.tsx  Support.tsx  LiveDemo.tsx
    components/
      Tile.tsx  Pulse.tsx  SignatureDots.tsx  SoundToggle.tsx  Placeholder.tsx
```

`signal.ts` هو قلب الموقع: أي حدث ينادي `signal('parent' | 'school' | 'urgent')`، وهو يشغل النبضة باللون الصح والصوت (لو مفتوح) والاهتزاز (لو متاح). كده الثلاث طبقات ما يختلفوش عن بعض أبدًا.

## مراحل التنفيذ

التنفيذ 9 مراحل بعد مرحلة تجهيز الأصول، وكل مرحلة ليها prompt جاهز معاه شرط انتهاء (Done when). شغل الأصول (المرحلة 0) ماشي بالتوازي مع الكود: المراحل من 1 لـ 3 بتشتغل بصور مؤقتة، والأصول الحقيقية بتتحط مكانها لما تجهز. ابدأ كل مرحلة بعد ما تراجع اللي قبلها على الموبايل واللابتوب.

0. **توليد الأصول (Claude).** C1 وC2 واعتمادهم الأول، بعدين P1–P2 وZ1–Z5 وV1–V2. الأصوات A1–A12 في أي وقت. والإحصائية الموثقة بمصدرها (بحث على الويب). بتتعمل بعد المرحلة 1، وقبل المرحلة 3. تخلص لما: كل الأكواد في \`assets.ts\` مابقاش فيها placeholder، والمالك وافق على نقاط الاعتماد.
1. **الأساس.** تخلص لما: المشروع بيشتغل RTL بالخطوط والألوان، و`signal()` بيشغل النبضة والصوت والاهتزاز مع بعض في صفحة تجربة، وكل الأصول موجودة كـ placeholders.
2. **الموديل واللوحة.** تخلص لما: الموديل المبني بالكود ظاهر في `/lab` بـ sliders، والصحيان واللوحة شغالين، وكل رمز بيفتح قسمه (حتى لو فاضي)، والموبايل بيتحول لشاشة الإسورة.
3. **المشكلة.** تخلص لما: الزرار بيبدل بين الحالتين بالموجات والنبضة، ومفهوم من غير صوت.
4. **رحلة الرسالة ولغة الاهتزاز.** تخلص لما: الـ zoom متصل من غير قفزات بين Z1 وZ3، والخريطة بتترسم، والرد بيرجع للإسورة، والسحب بيرجع ويقدم الرحلة.
5. **من جوه.** تخلص لما: السحب بيفك الأجزاء ويرجعها، وكل جزء عليه اسمه وعلامته.
6. **الفريق.** تخلص لما: الأسامي محفورة ومقروءة على السوار، والكارت بيظهر، والقائمة النصية موجودة.
7. **ادعم المشروع والمشاركة.** تخلص لما: زرار التواصل شغال، وصورة المشاركة بتظهر في معاينة اللينك.
8. **الصقل والنشر.** تخلص لما: بنود قائمة الفحص كلها متحققة، والموقع منشور على Vercel.
9. **العرض الحي بجهازين (اختياري).** تخلص لما: رسالة من اللابتوب بتوصل موبايل حقيقي وتهتز، والرد بيرجع، والموقع شغال عادي لو الاتصال وقع.

**الـ prompts:**

```text
PHASE 1 — Foundation
Create a Vite + React + TypeScript (strict) single-page site, Arabic RTL (dir="rtl", lang="ar"). Fonts: Alexandria (headings, 600-700) and IBM Plex Sans Arabic (body). CSS variables: --cream #F4F1EA, --surface #FFFDF8, --navy #1B2A4A, --teal #17A89A, --yellow #FFD84D, --coral #F0807A, --gold #E8B04B; radius 24px cards, 16px buttons. Install gsap, howler, three, @react-three/fiber, @react-three/drei. Build src/core: motion.ts (only three durations: 0.2s, 0.6s, 1.2s, plus one shared spring for presses), haptics.ts (navigator.vibrate patterns: parent [120,80,120], school [900], urgent [150,100,250,100,400], safe no-op when unsupported), sound.ts (Howler, muted by default, state saved with try/catch localStorage), signal.ts (signal(kind) fires the coloured light pulse + sound + haptics together). Add SoundToggle and SignatureDots (three dots pulsing in the parent rhythm). Copy in src/content/site.ts, names in team.ts, using the plan's placeholder values, each marked placeholder: true. src/content/assets.ts maps every asset code (P1, Z1…, V1, A1…) to its path; a <Placeholder> component renders a cream box labelled with the code when the file is missing, and a silent sound is used for missing audio. In dev, outline placeholders with a dashed border; in production, warn in the console if any remain. Add a /dev page that fires each signal kind. No Lenis, no ScrollTrigger.
Done when: npm run build passes with no TS errors; /dev fires pulse + sound + vibration together; every asset code renders as a placeholder.

PHASE 2 — Procedural bracelet + Board
Build src/three/BraceletModel.tsx procedurally (no GLB), every part a named mesh in one group: strap (TubeGeometry on a closed child-wrist-sized elliptical CatmullRomCurve3, flattened ~4:1, navy, roughness 0.8, UVs along its length), accent (thin teal tube on the strap's outer edge), body (drei RoundedBox, slightly curved, navy, roughness 0.5), screen (rounded rectangle, glossy black, smaller and softer than a smartwatch), led_ring (thin emissive ring around the screen), motor / battery / chip (simple inner shapes, hidden until exploded), clasp (small gold metallic RoundedBox under the strap). Props: awake, exploded (0..1, each part moves out along its own axis), ledColor, names. Soft Environment + one key light + ContactShadows on cream. Build /lab (dev only) with OrbitControls and sliders for awake, exploded and key proportions, plus a button that saves a PNG (used for og.png 1200x630 and poster.webp).
Render the tile board onto the screen (CanvasTexture, or drei <Html transform occlude> pinned to the screen). <Wake>: daylight cream page, bracelet asleep (dim screen, SignatureDots under it); on tap it wakes (A1, teal pulse on led_ring), one Arabic line fades in, tiles light up one by one. <Board>: 2x2 tiles (ليه؟ / رسالة / من جوه / الفريق) + bottom bar (عايز أتواصل). Press = spring down/up, gold glow, A2, signal. Opening a section uses GSAP Flip from the tile; each section has a back button and a hash URL. Under 600px wide the bracelet scales up until its screen fills the viewport, with the line «موبايلك دلوقتي هو الإسورة». Tiles are real buttons; arrow keys move focus. Show poster.webp until the 3D canvas is ready.
Done when: /lab shows the model with working sliders; wake → board → each section → back works by mouse, touch and keyboard; the phone layout fills the screen.

PHASE 3 — Problem
Show P1 (V1 loop once loaded). A large toggle «بدون الإسورة / بالإسورة». Without: animated sound-wave rings leave the mother and fade before reaching the boy (A10 if sound is on). With: the same rings, then a teal pulse on the boy's wrist, signal('parent'), crossfade to P2 where he turns. Under it: three short lines from site.ts and one statistic with its source link, both from site.ts (placeholder until provided; never invent a number).
Done when: both states read clearly with sound off and on.

PHASE 4 — Journey + haptic language
Visitor picks a need tile. Infinite zoom out: Z1 inside Z2 inside Z3 (each image is the 2x expansion of the previous, so stack them and scale continuously with GSAP, A8). Crossfade into an SVG Cairo neighbourhood map (CityMap.tsx, drawn in code in the site colours) and draw a teal light line from school to home. Zoom in through Z5 to Z4 and show a parent-app notification card in HTML on the phone screen (child name, need, time, A4). The visitor taps a quick reply; play the path back fast and end on the bracelet with signal('parent'). Drag/swipe scrubs the zoom; never autoplay without a tap. Along the way show parent-app cards: status, last known location + last update time (with the note that accuracy depends on device and network), customising tiles. Then the haptic-language strip: three cards that play their pattern on tap.
Done when: no visible jump between zoom levels; scrubbing works both ways on touch and mouse.

PHASE 5 — Inside
Drag drives the model's exploded prop 0→1 (scrubbable, A9). Hotspot labels per part with a chip «النسخة الأولى» or «تطوير لاحق» from site.ts. Below: v1 scope vs later, two short lists.
Done when: every part is labelled and the model reassembles cleanly.

PHASE 6 — Team
Show the model's strap rotating slowly. Draw names from team.ts on a CanvasTexture along the strap UVs as engraved text; supervisor on the clasp. Drag to rotate. Tapping a name highlights it and opens a large readable card. Also render the names as a plain accessible list, used as the fallback without WebGL.
Done when: every name is readable at least once per rotation and in the list.

PHASE 7 — Support
One sentence on what the project needs next, one contact button (from site.ts), and the visible note that it is a proposed concept not yet manufactured or tested. Meta tags, og:image (og.png from /lab), favicon from SignatureDots.
Done when: the link preview shows og.png and the title.

PHASE 8 — Polish
prefers-reduced-motion: crossfades instead of zooms, no looping pulses. Lazy-load Three.js and each section's media after Wake. Images webp in two sizes, videos mp4 + webm under 3MB each. Presentation mode: arrow keys and clicker (PageUp/PageDown) move between sections. Test 360px phones, iOS Safari (no vibration), Android Chrome (vibration). Lighthouse performance and accessibility above 90. Deploy to Vercel.
Done when: every item of the plan's checklist is ticked.

PHASE 9 — Live two-device demo (optional)
Add LiveDemo: the laptop shows a QR with a random session id. Scanning opens /parent#<id> on a phone, which joins a Supabase Realtime broadcast channel for that id (no database, no login, channel expires after 30 minutes). Tapping a tile on the laptop sends the need; the phone shows the parent notification, vibrates (Android) and plays A4 if sound is on. A quick reply from the phone lights the bracelet on the laptop with signal('parent'). Show a clear message if the connection fails, and keep the rest of the site working without it. Supabase keys come from env vars, never committed.
Done when: tested with two real phones on the venue network.
```

## الأداء والوصولية والموبايل

الموقع لازم يشتغل كويس على موبايل متوسط بشبكة 4G، لأن معظم اللجنة والممولين هيفتحوه من لينك على الموبايل.

**الأداء:**

- أول شاشة (الصحيان + اللوحة) تحمّل في أقل من 2.5 ثانية، وباقي الأقسام تحمّل لما الزائر يقرب منها.
- الصور webp/avif بمقاسين (موبايل ولابتوب)، والفيديوهات mp4 + webm وكل واحد أقل من 3MB.
- Three.js والموديل بيتحملوا بعد ما الصفحة تظهر، وقبله بتظهر صورة ثابتة منه (أقل من 100KB)، عشان أول شاشة ما تتأخرش.

**الموبايل:**

- الإسورة بتملا عرض الشاشة تقريبًا، والرموز أكبر من 64px عشان الدوس يبقى سهل.
- رحلة الرسالة بتتقلب بالسحب يمين وشمال، زي الصور.
- الاهتزاز شغال على أندرويد بس. على الآيفون النبضات المرسومة بتعوض، ومفيش رسالة خطأ.

**الوصولية** (المشروع لأطفال صم، فالموقع نفسه لازم يكون قدوة):

- كل معلومة بتوصل بالعين: مفيش حاجة في الصوت بس.
- كل الرموز أزرار حقيقية بتشتغل بالكيبورد وليها اسم مفهوم لقارئ الشاشة.
- `prefers-reduced-motion`: الـ zoom بيتحول لـ crossfade، والنبضات ما بتتكررش.
- تباين النص الكحلي على الكريمي عالي، والنص على الألوان الفاتحة (الأصفر) بيبقى كحلي مش أبيض.
- الأسامي في قسم الفريق موجودة كمان كقائمة نص عادية لقارئ الشاشة ولو WebGL مش شغال.

## البيانات المؤقتة وقائمة الفحص

الموقع هيتبني دلوقتي ببيانات مؤقتة، وكلها في `team.ts` و`site.ts` بس. لما البيانات الحقيقية تيجي، نغير الملفين دول وبس، من غير ما نلمس أي كود تاني.

**البيانات المؤقتة (تتغير قبل التسليم):**

| البيان | القيمة المؤقتة | الملف |
| --- | --- | --- |
| أسامي الطلاب (8) | أحمد محمود، سارة علي، يوسف حسن، مريم خالد، عمر سمير، نور أشرف، كريم عادل، هنا مصطفى | team.ts |
| المشرف | د. اسم المشرف — المشرف الأكاديمي | team.ts |
| إيميل التواصل | team@example.com | site.ts |
| اسم المشروع والشعار | الإسورة الذكية — تواصل أقرب. طمأنينة أكبر. (من العرض) | site.ts |
| اسم الطفل في إشعار الأم | ليلى (من العرض) | site.ts |
| اسم الجامعة أو الكلية | اسم الكلية | site.ts |

كل عنصر مؤقت في الكود عليه `placeholder: true`، وفي وضع التطوير بيظهر بإطار متقطع عشان ما يتنسيش. ده مكتوب أصلًا في prompt المرحلة 1.

**قبل التسليم نبدلهم بالحقيقي:**

- [ ] أسامي الطلاب النهائية بالإملاء الصح
- [ ] اسم المشرف ولقبه
- [ ] إيميل أو لينك فورم التواصل
- [ ] تأكيد اسم المشروع والشعار
- [ ] اسم الطفل في الإشعار
- [ ] اسم الكلية

**قائمة الفحص قبل التسليم:**

- [ ] مفيش أي أسعار في أي مكان في الموقع
- [ ] جملة «تصور مقترح، لم يُصنع أو يُختبر بعد» ظاهرة في قسم الدعم
- [ ] الموقع بيقول «آخر موقع معروف» مش «تتبع مستمر»
- [ ] الإحصائية في قسم المشكلة من مصدر رسمي (WHO أو الجهاز المركزي للتعبئة والإحصاء) ولينك المصدر ظاهر
- [ ] الإسورة نفس الشكل في كل الأقسام، والطفل والأم نفس الشخصيات في كل المشاهد
- [ ] كل النصوص العربي مراجعة، ومفيش نص متولد جوه صورة
- [ ] الموقع مفهوم كامل والصوت مقفول
- [ ] الاهتزاز شغال على أندرويد، ومفيش أخطاء على الآيفون
- [ ] اتجرب على موبايل 360px ولابتوب
- [ ] كل الرموز شغالة بالكيبورد، ووضع العرض شغال بالـ clicker
- [ ] Lighthouse أعلى من 90 في الأداء والوصولية
- [ ] صورة المشاركة بتظهر صح لما اللينك يتبعت على واتساب
- [ ] لو العرض الحي اتعمل: اتجرب بموبايلين مختلفين على شبكة مكان المناقشة، والموقع شغال عادي لو الاتصال وقع
- [ ] مراجعة أخيرة إن مفيش حاجة شبه حكاية (الجدول في أول قسم)
