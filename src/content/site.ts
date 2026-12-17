/**
 * All Arabic copy in one place. Changing the site's words = editing this file only.
 *   final()    → written in PLAN.md
 *   temp()     → placeholder value from PLAN.md «البيانات المؤقتة» (replace before hand-over)
 */
import { final, type Txt } from './types';

export type PartStage = 'v1' | 'later';

export type Part = {
  readonly mesh: 'screen' | 'motor' | 'led_ring' | 'battery' | 'chip' | 'strap';
  readonly name: Txt;
  /** Which version the part belongs to. */
  readonly stage: { readonly value: PartStage; readonly placeholder: false };
};

const v1Stage = { value: 'v1' as const, placeholder: false as const };

export const site = {
  project: {
    name: final('الإسورة الذكية'),
    slogan: final('تواصل أقرب. طمأنينة أكبر.'),
  },

  wake: {
    line: final('ماما بتنادي… وهو مش سامع'),
  },

  board: {
    tiles: {
      why: final('ليه؟'),
      message: final('رسالة'),
      inside: final('من جوه'),
      team: final('الفريق'),
    },
    bar: final('عايز أتواصل'),
  },

  problem: {
    /**
     * One sourced statistic — CAPMAS, National Survey of Persons with Disabilities (Jan–Apr 2022),
     * final results report, section 2-5 (hearing disability): «أشار ٢٣٫٦٪ من ذوي الإعاقة السمعية
     * أي ما يقارب الربع أن الإعاقة حدثت لهم منذ الولادة». The same table counts 840,174 people with
     * a hearing disability (all degrees). Wording below is Claude's — the owner confirms it.
     */
    statistic: {
      value: final('حوالي ربع ذوي الإعاقة السمعية في مصر (٢٣٫٦٪) حدثت لهم الإعاقة منذ الولادة'),
      sourceName: final('الجهاز المركزي للتعبئة العامة والإحصاء — المسح القومي للأشخاص ذوي الإعاقة ٢٠٢٢'),
      sourceUrl: {
        text: 'https://censusinfo.capmas.gov.eg/Metadata-ar-v4.2/index.php/catalog/1922/download/6946',
        placeholder: false,
      } as Txt,
    },
  },

  journey: {
    /** Need tiles the visitor can send (the two the plan names). */
    needs: [
      { icon: 'water', label: final('أريد ماء') },
      { icon: 'contact', label: final('أريد التواصل مع والدي') },
    ] as const,
    /** The mother's quick replies — shown as symbols; these are their screen-reader labels. */
    replies: [
      { icon: 'ok', label: final('تمام') },
      { icon: 'heart', label: final('جاية حالًا') },
    ] as const,
    features: {
      dashboard: final('لوحة المتابعة'),
      location: final('آخر موقع ووقت آخر تحديث'),
    },
  },

  haptics: {
    parent: final('رسالة من الأهل'),
    school: final('تنبيه مدرسي'),
    urgent: final('تذكير مهم'),
  },

  inside: {
    parts: [
      { mesh: 'screen', name: final('الشاشة'), stage: v1Stage },
      { mesh: 'motor', name: final('موتور الاهتزاز'), stage: v1Stage },
      { mesh: 'led_ring', name: final('حلقة الليد'), stage: v1Stage },
      { mesh: 'battery', name: final('البطارية'), stage: v1Stage },
      { mesh: 'chip', name: final('شريحة الاتصال'), stage: v1Stage },
      { mesh: 'strap', name: final('السوار'), stage: v1Stage },
    ] satisfies Part[],
  },

  support: {
    note: final('المشروع تصور مقترح، لم يُصنع أو يُختبر بعد'),
  },

  /**
   * The scroll story (PLAN.md v2). `{child}` is the deaf child of the story; `{name}` is the
   * visitor's name from the opening screen (lines with {name} have an `…Anon` twin for when they skip it).
   */
  story: {
    intro: {
      ask: final('قبل ما نبدأ… اسمك إيه؟'),
      field: final('اسمك'),
      withSound: final('ابدأ بالصوت'),
      headphones: final('البس السماعة، الحكاية بتتسمع'),
      silent: final('ابدأ من غير صوت'),
      /** Start with sound and let the story scroll by itself (a screen in a room, a presentation). */
      auto: final('شغّلها لوحدها'),
      /** What the visitor is about to do, under the question. */
      promise: final('هتقابل {child}… وهتحاول توصّله صوتك'),
    },
    /** The title card shown while the ripple carries the visitor from one world to the next. */
    cuts: {
      number: final('{child} مش لوحده'),
      build: final('طب لو النداء بقى نور؟'),
      light: final('ودلوقتي… هي في إيد {child}'),
      haptics: final('والنور له لغة'),
      journey: final('يوم في المدرسة'),
      inside: final('تعالى نشوفها من جوه'),
      together: final('ودلوقتي… نوصّلها سوا'),
    },
    /** The deaf child of the story. The mother's recording (A10) calls this name: change both together. */
    child: final('آدم'),
    silence: {
      hello: final('أهلاً يا {name}'),
      helloAnon: final('أهلاً بيك'),
      hint: final('اسكرول عشان تبدأ الحكاية'),
    },
    call: {
      first: final('ماما بتنادي: «يا {child}!»'),
      second: final('…وهو مش سامع'),
      muffled: final('ده اللي هو سامعه'),
      try: final('نادي على {child} إنت'),
      /** The visitor calls with their own voice (microphone, analysed on the device only). */
      voice: final('نادي على {child} بصوتك'),
      say: final('قول بصوت عالي: «يا {child}!»'),
      missed: final('صوتك وقف في نص الطريق… وهو ما سمعش'),
      noMic: final('من غير ميكروفون'),
      denied: final('الميكروفون مقفول، فماما هتنادي بدالك'),
      privacy: final('الصوت بيتحلل على جهازك بس، ومش بيتسجل'),
    },
    number: {
      crowd: final('من كل ٤ عندهم إعاقة سمعية، واحد اتولد بيها'),
    },
    build: {
      line: final('إسورة بتحوّل نداء ماما لنور واهتزاز على إيده'),
      parts: final('شاشة، موتور اهتزاز، حلقة ليد، بطارية، شريحة اتصال'),
    },
    light: {
      woke: final('دي إسورة {child}… واسمه محفور عليها'),
      /** Small LED line on the bracelet's screen when it wakes, over the owner's name. */
      screenHello: final('أهلاً'),
      line: final('نفس النداء… بس المرة دي وصل'),
      replay: final('نادي تاني'),
      voice: final('نادي على {child} تاني بصوتك'),
      heard: final('وصل! نوّرت واهتزّت على إيد {child}'),
      phone: final('على أندرويد موبايلك هيهتز نفس الاهتزاز'),
    },
    haptics: {
      title: final('كل اهتزاز ليه معنى'),
      hint: final('دوس على أي واحدة وحسّها'),
    },
    journey: {
      pick: final('{child} في المدرسة. يبعت إيه لماما؟'),
      sent: final('رسالته طالعة من حوش المدرسة'),
      crossing: final('بتعدّي الشارع… في ثانية'),
      arrived: final('وصلت لماما'),
      reply: final('رد مكان ماما'),
      replySent: final('رد ماما طالع على المدرسة'),
      back: final('الرد رجع على إيد {child}'),
    },
    inside: {
      title: final('من جوه'),
      hint: final('اسكرول والإسورة تتفك'),
      jobs: final('كل حتة ليها شغلانة'),
      each: [
        final('الشاشة بتكتب مين بينادي'),
        final('الموتور بيهتز بالإيقاع'),
        final('الليد بينوّر بلون الرسالة'),
        final('الشريحة بتوصّلها بموبايل ماما'),
      ] as const,
      small: final('صغيرة… بس شايلة صوت ماما كله'),
    },
    team: {
      title: final('اللي عملوها'),
      hint: final('أسامينا محفورة على السوار. دوس على أي اسم.'),
      last: final('معمولة عشان كل طفل يتسمع'),
    },
    /**
     * The shared light at the end: everyone on the site right now lights the children of the
     * crowd island together ({lit}, {all}, {n} are filled in by the page).
     */
    together: {
      title: final('نوّر لكل طفل'),
      hint: final('كل نور منك، أو من أي حد فاتح الموقع دلوقتي، بينوّر طفل. لما يتنوّروا كلهم… الكل هيشوف'),
      send: final('ابعت نور'),
      hold: final('دوس أو اضغط مطوّل'),
      count: final('{lit} من {all} نوّروا'),
      people: final('{n} فاتحين الموقع معاك دلوقتي'),
      alone: final('إنت لوحدك هنا دلوقتي… ابعت الرابط لحد ينوّر معاك'),
      invite: final('ابعت الرابط'),
      copied: final('الرابط اتنسخ'),
      offline: final('مش قادرين نوصل باللي هنا دلوقتي، بس نورك شغال'),
      others: final('نور من حد تاني'),
      bloom: final('وصل! كل الأطفال نوّروا'),
      bloomMany: final('إنتوا {n} نوّرتوهم سوا'),
      bloomOne: final('نوّرتهم كلهم بنفسك'),
      again: final('جولة كمان؟'),
      shareText: final('تعالى نوّر معايا لكل طفل في حكاية الإسورة الذكية'),
    },
    /** The visitor's own bracelet card, drawn in the browser and shared or saved as a PNG. */
    card: {
      title: final('صوت {name} وصل ل{child}'),
      titleAnon: final('صوتك وصل ل{child}'),
      line: final('الإسورة حوّلت النداء لنور واهتزاز على إيده'),
      /** On the drawn bracelet's screen, over the caller's name. */
      from: final('نداء من'),
      about: final('كارت تذكاري باسمك محفور على إسورة {child} — احفظه أو شاركه مع صحابك'),
      share: final('شارك كارت إسورتك'),
      save: final('نزّل كارت إسورتك'),
      saved: final('الكارت نزل على جهازك'),
      text: final('دي إسورتي من حكاية الإسورة الذكية'),
    },
    /** The phone becomes the bracelet (QR link from the computer). */
    link: {
      open: final('موبايلك إسورة'),
      hint: final('اربط موبايلك بـ QR عشان يهتز وينوّر مع الحكاية'),
      title: final('خلّي موبايلك إسورة'),
      scan: final('اربط موبايلك بالكمبيوتر عشان تعيش التجربة بإيدك: موبايلك هيتحوّل لإسورة آدم، يهتز وينوّر مع كل نداء في الحكاية وتقدر تبعت منه رسائل للشاشة دي.'),
      steps: [
        final('امسح كود الـ QR بكاميرا موبايلك'),
        final('اكتب اسمك ودوس «البس الإسورة»'),
        final('موبايلك هيهتز مع كل نداء وتقدر تبعت منه رسائل هنا'),
      ] as const,
      /** The small QR left in the corner once the room is open. */
      corner: final('امسح وادخل باسمك'),
      guests: final('{n} لابسين الإسورة'),
      none: final('لسه محدش دخل'),
      joined: final('أهلاً يا {name}!'),
      joinLine: final('إسورتك جاهزة، وكل نداء في الحكاية هيوصل لإيدك'),
      go: final('يلا نكمل الحكاية'),
      /** Who sent it, over the big card (works for anyone: «رسالة من سلمى»). */
      from: final('رسالة من {name}'),
      someone: final('حد'),
      preparing: final('بنجهز الكود…'),
      waiting: final('مستنيين موبايلك…'),
      connected: final('الموبايلات متوصلة'),
      error: final('الربط مش شغال دلوقتي'),
      retry: final('جرّب تاني'),
      everyBuzz: final('وكل اهتزاز في الحكاية هيوصل لموبايلك كمان'),
      sendTitle: final('ابعت للإسورة'),
      close: final('قفل'),
      /** On the computer when the phone sends something: «{child} بعت من الإسورة». */
      got: final('{child} بعت من الإسورة'),
      linked: final('موبايلك متوصل'),
      /** The phone was shaken. */
      buzz: final('اهتزاز من إيد {child}!'),
      love: final('بحبك'),
      haptics: final('حسّها على موبايلك'),
      /** Local addresses can't be opened from a phone. */
      localNote: final('الموقع شغال على الكمبيوتر بس دلوقتي، فالموبايل مش هيقدر يفتح الكود. جرّبه من الرابط المنشور.'),
    },
    /** What the phone shows once it is the bracelet. */
    wrist: {
      start: final('البس الإسورة'),
      nameAsk: final('اسمك إيه؟'),
      namePh: final('اسمك'),
      bracelet: final('إسورة'),
      togetherHint: final('دلوقتي: نوّر لكل طفل مع الكل!'),
      endHint: final('الحكاية خلصت… خد صورة للذكرى'),
      souvenir: final('صورة للذكرى'),
      souvenirTitle: final('{name} في حكاية الإسورة الذكية'),
      souvenirAnon: final('في حكاية الإسورة الذكية'),
      souvenirWith: final('كنت مع: {names}'),
      take: final('صوّر'),
      retake: final('صوّر تاني'),
      saveShot: final('احفظ الصورة'),
      shareShot: final('شارك الصورة'),
      savedShot: final('الصورة نزلت على موبايلك'),
      noCam: final('الكاميرا مش متاحة، فعملنالك الكارت من غيرها'),
      back: final('رجوع'),
      startNote: final('خلّي الشاشة منورة والموبايل في إيدك'),
      connecting: final('بيوصل بالكمبيوتر…'),
      connected: final('متوصل'),
      lost: final('الاتصال وقع… بنحاول تاني'),
      kinds: {
        parent: final('ماما بتنادي'),
        school: final('المدرسة'),
        urgent: final('تذكير مهم'),
      },
      send: final('ابعت من الإسورة'),
      sent: final('بتتبعت…'),
      arrived: final('وصلت ✓'),
      love: final('بحبك'),
      light: final('نوّر لطفل'),
      /** Under the light tile: how many are on the site now. */
      people: final('{n} على الموقع دلوقتي'),
      shake: final('هز الموبايل… وشاشة الكمبيوتر هتهتز'),
      waitHost: final('افتح الحكاية على الكمبيوتر وامسح الكود تاني'),
      noVibrate: final('الموبايل ده مش بيهتز من المتصفح، فهينوّر بس'),
    },
    /** The last lesson: a sign, checked by the camera on the device. Easiest first. */
    sign: {
      open: final('اتعلم إشارة بإيدك'),
      about: final('افتح الكاميرا وجرّب تتعلّم ٣ إشارات بسيطة بإيدك (أهلاً، تمام، بحبك) عشان تسلّم على طفل أصم — على جهازك بس من غير تسجيل'),
      title: final('اتعلم إشارة'),
      signs: {
        hello: { name: final('أهلاً'), emoji: '👋', how: final('افرد صوابعك كلها وسلّم بإيدك قدام الكاميرا'), level: final('سهلة') },
        ok: { name: final('تمام'), emoji: '👍', how: final('اقفل إيدك وارفع صباع الإبهام لفوق'), level: final('سهلة') },
        love: { name: final('بحبك'), emoji: '🤟', how: final('افرد الإبهام والسبابة والخنصر، واقفل الوسطى والبنصر'), level: final('أصعب شوية') },
      },
      loading: final('بنجهز الكاميرا…'),
      privacy: final('الكاميرا بتشتغل على جهازك بس، ومفيش أي تسجيل'),
      fingers: [final('الإبهام'), final('السبابة'), final('الوسطى'), final('البنصر'), final('الخنصر')] as const,
      any: final('براحتك'),
      show: final('وريني إيدك قدام الكاميرا'),
      hold: final('كده صح… ثبّتها'),
      done: final('برافو يا {name}! دي إشارة «{sign}»'),
      doneAnon: final('برافو! دي إشارة «{sign}»'),
      doneNote: final('دلوقتي تقدر تقولها ل{child}'),
      next: final('جرّب إشارة تانية'),
      /** On the card: «👋 اتعلم إشارة «أهلاً»» or, for more, «👋 👍 اتعلم ٢ إشارات». */
      badge: final('{emoji} اتعلم إشارة «{sign}»'),
      badgeMany: final('{emoji} اتعلم {n} إشارات'),
      denied: final('الكاميرا مقفولة. تقدر تفتحها من إعدادات المتصفح'),
      noCamera: final('مفيش كاميرا شغالة على الجهاز ده'),
      failed: final('الكاميرا مش راضية تشتغل دلوقتي'),
      close: final('قفل'),
    },
    /** The story playing by itself. */
    auto: {
      play: final('شغّل الحكاية'),
      pause: final('وقّف'),
    },
    nav: final('فصول الحكاية'),
    /** Chapter names on the rail across the top. */
    rail: {
      silence: final('البداية'),
      call: final('النداء'),
      number: final('مش لوحده'),
      build: final('الفكرة'),
      light: final('النور'),
      haptics: final('لغة الاهتزاز'),
      journey: final('في المدرسة'),
      inside: final('من جوه'),
      team: final('الفريق'),
      together: final('سوا'),
    },
  },

  ui: {
    soundOff: final('تشغيل الصوت'),
    soundOn: final('إيقاف الصوت'),
  },
} as const;

export type Site = typeof site;
