/**
 * All Arabic copy in one place. Changing the site's words = editing this file only.
 *   final()    → written in PLAN.md
 *   temp()     → placeholder value from PLAN.md «البيانات المؤقتة» (replace before hand-over)
 */
import { final, temp, type Txt } from './types';

export type PartStage = 'v1' | 'later';

export type Part = {
  readonly mesh: 'screen' | 'motor' | 'led_ring' | 'battery' | 'chip' | 'strap';
  readonly name: Txt;
  /** Which version the part belongs to — the plan does not say yet. */
  readonly stage: { readonly value: PartStage | null; readonly placeholder: boolean };
};

const unknownStage = { value: null, placeholder: true } as const;

export const site = {
  project: {
    name: temp('الإسورة الذكية'),
    slogan: temp('تواصل أقرب. طمأنينة أكبر.'),
  },

  contact: {
    email: temp('team@example.com'),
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
      { mesh: 'screen', name: final('الشاشة'), stage: unknownStage },
      { mesh: 'motor', name: final('موتور الاهتزاز'), stage: unknownStage },
      { mesh: 'led_ring', name: final('حلقة الليد'), stage: unknownStage },
      { mesh: 'battery', name: final('البطارية'), stage: unknownStage },
      { mesh: 'chip', name: final('شريحة الاتصال'), stage: unknownStage },
      { mesh: 'strap', name: final('السوار'), stage: unknownStage },
    ] satisfies Part[],
  },

  support: {
    note: final('المشروع تصور مقترح، لم يُصنع أو يُختبر بعد'),
  },

  /**
   * The scroll story (PLAN.md v2). `{name}` is the visitor's name from the opening screen
   * (or `story.you` when they skip it): the bracelet in the story is theirs.
   */
  story: {
    intro: {
      ask: final('قبل ما نبدأ… اسمك إيه؟'),
      field: final('اسمك'),
      withSound: final('ابدأ بالصوت'),
      headphones: final('البس السماعة، الحكاية بتتسمع'),
      silent: final('ابدأ من غير صوت'),
    },
    you: final('حبيبي'),
    silence: {
      hello: final('أهلاً يا {name}'),
      hint: final('اسكرول عشان تبدأ الحكاية'),
    },
    call: {
      first: final('ماما بتنادي…'),
      second: final('…وهو مش سامع'),
      muffled: final('ده اللي هو سامعه'),
      try: final('نادي عليه إنت'),
      /** The visitor calls with their own voice (microphone, analysed on the device only). */
      voice: final('نادي عليه بصوتك'),
      say: final('قول بصوت عالي: «يا حبيبي!»'),
      missed: final('صوتك وقف في نص الطريق… وهو ما سمعش'),
      noMic: final('من غير ميكروفون'),
      denied: final('الميكروفون مقفول، فماما هتنادي بدالك'),
      privacy: final('الصوت بيتحلل على جهازك بس، ومش بيتسجل'),
    },
    number: {
      crowd: final('من كل ٤ عندهم إعاقة سمعية، واحد اتولد بيها'),
    },
    build: {
      line: final('إسورة بتحوّل نداء ماما لنور ورعشة على إيده'),
      parts: final('شاشة، موتور اهتزاز، حلقة ليد، بطارية، شريحة اتصال'),
    },
    light: {
      woke: final('الإسورة دي بتاعتك يا {name}'),
      /** Small LED line on the bracelet's screen when it wakes, over the owner's name. */
      screenHello: final('أهلاً'),
      line: final('نفس النداء… بس المرة دي وصل'),
      replay: final('نادي تاني'),
      voice: final('نادي عليه تاني بصوتك'),
      heard: final('وصل! نوّرت ورعشت على إيده'),
      phone: final('على أندرويد موبايلك هيرعش نفس الرعشة'),
    },
    haptics: {
      title: final('كل رعشة ليها معنى'),
      hint: final('دوس على أي واحدة وحسّها'),
    },
    journey: {
      pick: final('إنت في المدرسة يا {name}. عايز إيه؟'),
      sent: final('رسالتك طالعة من حوش المدرسة'),
      arrived: final('وصلت لماما'),
      reply: final('رد مكان ماما'),
      back: final('الرد رجع على إيدك'),
    },
    inside: {
      title: final('من جوه'),
      hint: final('اسكرول والإسورة تتفك'),
    },
    team: {
      title: final('اللي عملوها'),
      hint: final('أسامينا محفورة على السوار. دوس على أي اسم.'),
      last: final('معمولة عشان كل طفل يتسمع'),
    },
    /** The visitor's own bracelet card, drawn in the browser and shared or saved as a PNG. */
    card: {
      title: final('إسورة {name}'),
      line: final('بتحوّل نداء ماما لنور ورعشة'),
      share: final('شارك كارت إسورتك'),
      save: final('نزّل كارت إسورتك'),
      saved: final('الكارت نزل على جهازك'),
      text: final('دي إسورتي من حكاية الإسورة الذكية'),
    },
    nav: final('فصول الحكاية'),
  },

  ui: {
    soundOff: final('تشغيل الصوت'),
    soundOn: final('إيقاف الصوت'),
  },
} as const;

export type Site = typeof site;
