/**
 * All Arabic copy in one place. Changing the site's words = editing this file only.
 *   final()    → written in PLAN.md
 *   temp()     → placeholder value from PLAN.md «البيانات المؤقتة» (replace before hand-over)
 *   todo()     → missing; shows an English [[TODO]] marker (never invented)
 *   proposed() → Claude's suggested functional label, awaiting the owner's approval
 */
import { final, proposed, temp, todo, type Txt } from './types';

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
    college: temp('اسم الكلية'),
  },

  contact: {
    email: temp('team@example.com'),
  },

  wake: {
    line: final('ماما بتنادي… وهو مش سامع'),
    mobileLine: final('موبايلك دلوقتي هو الإسورة'),
  },

  board: {
    tiles: {
      why: final('ليه؟'),
      message: final('رسالة'),
      inside: final('من جوه'),
      team: final('الفريق'),
    },
    bar: final('عايز أتواصل'),
    back: final('رجوع'),
  },

  problem: {
    without: final('بدون الإسورة'),
    with: final('بالإسورة'),
    /** The three problems from the presentation — three short lines. */
    lines: [
      todo('problem line 1 (from the presentation)'),
      todo('problem line 2 (from the presentation)'),
      todo('problem line 3 (from the presentation)'),
    ],
    /**
     * One sourced statistic — CAPMAS, National Survey of Persons with Disabilities (Jan–Apr 2022),
     * final results report, section 2-5 (hearing disability): «أشار ٢٣٫٦٪ من ذوي الإعاقة السمعية
     * أي ما يقارب الربع أن الإعاقة حدثت لهم منذ الولادة». The same table counts 840,174 people with
     * a hearing disability (all degrees). Wording below is Claude's — the owner confirms it.
     */
    statistic: {
      value: proposed('حوالي ربع ذوي الإعاقة السمعية في مصر (٢٣٫٦٪) حدثت لهم الإعاقة منذ الولادة'),
      sourceName: proposed('الجهاز المركزي للتعبئة العامة والإحصاء — المسح القومي للأشخاص ذوي الإعاقة ٢٠٢٢'),
      sourceUrl: {
        text: 'https://censusinfo.capmas.gov.eg/Metadata-ar-v4.2/index.php/catalog/1922/download/6946',
        placeholder: false,
      } as Txt,
    },
  },

  journey: {
    exampleNeed: final('أريد ماء'),
    /** Need tiles the visitor can send. The plan names two; the rest come from the presentation. */
    needs: [
      { icon: 'water', label: final('أريد ماء') },
      { icon: 'contact', label: final('أريد التواصل مع والدي') },
      { icon: 'message', label: todo('need 3 (from the presentation needs screen)') },
      { icon: 'message', label: todo('need 4 (from the presentation needs screen)') },
    ] as const,
    /** The mother's quick replies — shown as symbols; these are their screen-reader labels. */
    replies: [
      { icon: 'ok', label: proposed('تمام') },
      { icon: 'heart', label: proposed('جاية حالًا') },
    ] as const,
    again: proposed('ابعت رسالة تانية'),
    childName: temp('ليلى'),
    features: {
      dashboard: final('لوحة المتابعة'),
      location: final('آخر موقع ووقت آخر تحديث'),
      customise: final('تخصيص الرموز'),
    },
    lastKnown: final('آخر موقع معروف'),
    locationAccuracyNote: todo('note: location accuracy depends on the device and the network'),
  },

  haptics: {
    parent: final('رسالة من الأهل'),
    school: final('تنبيه مدرسي'),
    urgent: final('تذكير مهم'),
  },

  inside: {
    chips: {
      v1: final('النسخة الأولى'),
      later: final('تطوير لاحق'),
    },
    parts: [
      { mesh: 'screen', name: final('الشاشة'), stage: unknownStage },
      { mesh: 'motor', name: final('موتور الاهتزاز'), stage: unknownStage },
      { mesh: 'led_ring', name: final('حلقة الليد'), stage: unknownStage },
      { mesh: 'battery', name: final('البطارية'), stage: unknownStage },
      { mesh: 'chip', name: final('شريحة الاتصال'), stage: unknownStage },
      { mesh: 'strap', name: final('السوار'), stage: unknownStage },
    ] satisfies Part[],
    v1List: [todo('v1 scope list')],
    laterList: [todo('later-development list')],
  },

  support: {
    /** Plan: one sentence on the need — approving the specs and a trial with children and parents. */
    need: todo('one sentence: next need = approving the specs + a trial with children and parents'),
    contactLabel: todo('contact button label'),
    note: final('المشروع تصور مقترح، لم يُصنع أو يُختبر بعد'),
  },

  /** The scroll story (PLAN.md v2 scenario). Lines are Claude's proposal until the owner approves them. */
  story: {
    silence: {
      hint: proposed('اسكرول عشان تبدأ الحكاية'),
      soundHint: proposed('شغّل الصوت عشان تسمع اللي هو سامعه'),
    },
    call: {
      first: final('ماما بتنادي…'),
      second: final('…وهو مش سامع'),
      muffled: proposed('ده اللي هو سامعه'),
    },
    build: {
      line: proposed('إسورة بتحوّل نداء ماما لنور ورعشة على إيده'),
      parts: proposed('شاشة، موتور اهتزاز، حلقة ليد، بطارية، شريحة اتصال'),
    },
    light: {
      line: proposed('نفس النداء… بس المرة دي وصل'),
      replay: proposed('نادي تاني'),
      phone: proposed('على أندرويد موبايلك هيرعش نفس الرعشة'),
    },
    haptics: {
      title: proposed('كل رعشة ليها معنى'),
      hint: proposed('دوس على أي واحدة وحسّها'),
    },
    journey: {
      pick: proposed('اختار هو عايز إيه'),
      sent: proposed('الرسالة طالعة من حوش المدرسة'),
      arrived: proposed('وصلت لماما'),
      reply: proposed('رد مكان ماما'),
      back: proposed('الرد رجع على إيده'),
    },
    inside: {
      title: proposed('من جوه'),
      hint: proposed('اسكرول والإسورة تتفك'),
    },
    team: {
      title: proposed('اللي عملوها'),
      hint: proposed('أسامينا محفورة على السوار. دوس على أي اسم.'),
    },
    nav: proposed('فصول الحكاية'),
  },

  ui: {
    soundOff: proposed('تشغيل الصوت'),
    soundOn: proposed('إيقاف الصوت'),
    /** Screen-reader label of the sleeping bracelet (the visitor taps it to wake it). */
    wake: proposed('صحّي الإسورة'),
    close: proposed('إغلاق'),
  },
} as const;

export type Site = typeof site;
