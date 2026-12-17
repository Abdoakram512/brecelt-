/**
 * Graduation project team (students + supervisor), engraved on the strap in the Team chapter.
 * Site development team is exported separately below.
 */
import { final, type Txt } from './types';

export const team: {
  readonly students: readonly Txt[];
  readonly supervisor: { readonly name: Txt; readonly role: Txt };
} = {
  students: [
    final('أمنية محمد السيد'),
    final('جنة علاء أحمد'),
    final('ندى محمد أبو الفتوح'),
    final('مي محمود عبدالسلام'),
    final('أسماء طارق ثروت'),
    final('مريم السيد السيد'),
    final('ملك وليد عبدالله'),
    final('حنين محمد كمال'),
    final('نور حسن إبراهيم'),
    final('ضحى هشام يوسف'),
  ],
  supervisor: {
    name: final('دكتور عطية عطية محمد'),
    role: final('المشرف الأكاديمي'),
  },
};

export type DeveloperMember = {
  readonly name: Txt;
  readonly avatar: string;
};

/** Separate site development team (distinct from the students' graduation project team). */
export const developers: {
  readonly title: Txt;
  readonly members: readonly DeveloperMember[];
  readonly phone: string;
} = {
  title: final('فريق التطوير'),
  members: [
    { name: final('أكرم'), avatar: '/media/dev-akram.webp' },
    { name: final('أبو القاسم'), avatar: '/media/dev-abolqasem.webp' },
  ],
  phone: '01115240237',
};
