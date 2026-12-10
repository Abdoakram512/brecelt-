/**
 * Students and supervisor — engraved on the strap (Team section) and listed as plain text.
 * All values are the plan's placeholders; replace with the final spelling before hand-over.
 */
import { temp, type Txt } from './types';

export const team: { readonly students: readonly Txt[]; readonly supervisor: { readonly name: Txt; readonly role: Txt } } = {
  students: [
    temp('أحمد محمود'),
    temp('سارة علي'),
    temp('يوسف حسن'),
    temp('مريم خالد'),
    temp('عمر سمير'),
    temp('نور أشرف'),
    temp('كريم عادل'),
    temp('هنا مصطفى'),
  ],
  supervisor: {
    name: temp('د. اسم المشرف'),
    role: temp('المشرف الأكاديمي'),
  },
};
