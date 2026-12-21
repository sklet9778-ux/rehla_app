import type { Section, Stage } from '../types';
import quranStages from './quran-stages.json';

function stages(prefix: string, titles: string[]): Stage[] {
  return titles.map((title, i) => ({ id: `${prefix}-${i + 1}`, title }));
}

const MUTUN_TRACKS: { key: string; title: string }[] = [
  { key: 'nawawi', title: 'الأربعون النووية' },
  { key: 'usul', title: 'الأصول الثلاثة' },
  { key: 'qawaid', title: 'القواعد الأربع' },
  { key: 'tawhid', title: 'كتاب التوحيد' },
  { key: 'tuhfa', title: 'تحفة الأطفال' },
  { key: 'bayquni', title: 'البيقونية' },
  { key: 'adab', title: 'منظومة الآداب' },
];
const MUTUN_STAGE_TITLES = [
  'النص والتعريف',
  'إكمال النص',
  'ترتيب المقاطع',
  'المصطلحات',
  'الفهم والشرح',
  'شامل',
];

const mutunStages: Stage[] = MUTUN_TRACKS.flatMap((track) =>
  MUTUN_STAGE_TITLES.map((title, i) => ({
    id: `mutun-${track.key}-${i + 1}`,
    title,
    track: track.title,
  })),
);

export const SECTIONS: Section[] = [
  {
    id: 'quran',
    title: 'القرآن الكريم',
    region: 'بوابة النور',
    icon: '📖',
    color: '#0e6b4a',
    description: 'رحلة عبر أحزاب المصحف الستين، حزبًا بعد حزب، من الفاتحة إلى الناس.',
    stages: quranStages as Stage[],
  },
  {
    id: 'hadith',
    title: 'الحديث الشريف',
    region: 'حديقة السنة',
    icon: '🌿',
    color: '#2e7d5b',
    description: 'أحاديث نبوية في الإيمان والعبادات والأخلاق والمعاملات والآداب والفضائل.',
    stages: stages('hadith', [
      'الأربعون النووية', 'الإيمان', 'العبادات', 'الأخلاق',
      'المعاملات', 'الآداب', 'الفضائل', 'شامل',
    ]),
  },
  {
    id: 'mutun',
    title: 'المتون العلمية',
    region: 'مكتبة العلوم',
    icon: '📚',
    color: '#7a5c2e',
    description: 'سبعة متون مختصرة، لكل متن مساره الخاص: النص ثم الإكمال والترتيب والمصطلحات والفهم.',
    stages: mutunStages,
  },
  {
    id: 'aqeedah',
    title: 'العقيدة',
    region: 'حصن الإيمان',
    icon: '🛡️',
    color: '#14532d',
    description: 'أركان الإيمان والتوحيد بأنواعه الثلاثة، حصنًا منيعًا لقلب المؤمن.',
    stages: stages('aqeedah', [
      'أركان الإيمان', 'توحيد الربوبية', 'توحيد الألوهية', 'توحيد الأسماء والصفات',
      'الإيمان بالملائكة', 'الإيمان بالكتب', 'الإيمان بالرسل', 'الإيمان باليوم الآخر',
      'الإيمان بالقدر', 'شامل',
    ]),
  },
  {
    id: 'fiqh',
    title: 'الفقه',
    region: 'مدينة الفقه',
    icon: '⚖️',
    color: '#8a6d3b',
    description: 'أحكام الطهارة والصلاة والزكاة والصيام والحج والمعاملات والأسرة.',
    stages: stages('fiqh', [
      'الطهارة', 'الوضوء والغسل', 'التيمم والمسح', 'الصلاة',
      'الأذان وصلاة الجماعة', 'الجمعة والعيدان', 'الزكاة', 'الصيام',
      'الحج والعمرة', 'المعاملات المالية', 'أحكام الأسرة', 'شامل',
    ]),
  },
  {
    id: 'seerah',
    title: 'السيرة النبوية',
    region: 'طريق النبوة',
    icon: '🧭',
    color: '#9a3412',
    description: 'من مولده ﷺ بمكة إلى وفاته بالمدينة، محطات مضيئة على طريق النبوة.',
    stages: stages('seerah', [
      'مولده ونشأته ﷺ', 'البعثة وبدء الوحي', 'الدعوة في مكة', 'الهجرة إلى الحبشة',
      'الإسراء والمعراج', 'بيعتا العقبة', 'الهجرة إلى المدينة', 'بناء الدولة والمجتمع',
      'غزوة بدر', 'غزوة أحد', 'غزوة الخندق', 'صلح الحديبية',
      'فتح مكة', 'حجة الوداع', 'وفاته ﷺ وشامل',
    ]),
  },
  {
    id: 'ulum',
    title: 'علوم القرآن',
    region: 'دار التفسير',
    icon: '🕯️',
    color: '#6d4c41',
    description: 'نزول القرآن وجمعه والمكي والمدني وأسباب النزول والناسخ والمنسوخ والقراءات والتفسير.',
    stages: stages('ulum', [
      'نزول القرآن', 'جمع القرآن وتدوينه', 'المكي والمدني', 'أسباب النزول',
      'الناسخ والمنسوخ', 'القراءات والتجويد', 'التفسير — شامل',
    ]),
  },
  {
    id: 'mustalah',
    title: 'مصطلح الحديث',
    region: 'برج الرواية',
    icon: '🗼',
    color: '#33566b',
    description: 'كيف ميّز العلماء الصحيح من الضعيف؟ اصعد برج الرواية درجة درجة.',
    stages: stages('mustalah', [
      'مدخل ومصطلحات', 'الصحيح والحسن', 'الضعيف وأنواعه', 'المرفوع والموقوف والمقطوع',
      'المرسل والمنقطع والمعضل', 'التدليس والإرسال الخفي', 'الجرح والتعديل', 'شامل',
    ]),
  },
  {
    id: 'tazkiyah',
    title: 'التزكية والأخلاق',
    region: 'حديقة الإيمان',
    icon: '🌸',
    color: '#7c4a6e',
    description: 'الإخلاص والتوبة والصبر والشكر ومحاسبة النفس وحسن الخلق.',
    stages: stages('tazkiyah', [
      'الإخلاص', 'التوبة والاستغفار', 'الصبر', 'الشكر',
      'الخوف والرجاء', 'الزهد والورع', 'محاسبة النفس', 'حسن الخلق', 'شامل',
    ]),
  },
  {
    id: 'arabic',
    title: 'اللغة العربية',
    region: 'مدينة البيان',
    icon: '✒️',
    color: '#5b4a8a',
    description: 'النحو والصرف والبلاغة والأدب والإملاء، لغة القرآن الكريم.',
    stages: stages('arabic', [
      'أساسيات النحو', 'الإعراب', 'الصرف', 'البلاغة',
      'الأدب والشعر', 'الإملاء والخط', 'المفردات والمعاني', 'شامل',
    ]),
  },
];

export function findSection(sectionId: string): Section | undefined {
  return SECTIONS.find((s) => s.id === sectionId);
}
export function findStage(sectionId: string, stageId: string): Stage | undefined {
  return findSection(sectionId)?.stages.find((s) => s.id === stageId);
}
