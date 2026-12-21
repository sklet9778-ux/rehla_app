export type QuestionType =
  | 'mcq' // اختيار من متعدد
  | 'truefalse' // صح / خطأ (بطاقتان كبيرتان)
  | 'fill' // إكمال الكلمة الناقصة
  | 'ordering' // ترتيب بالضغط
  | 'matching' // مطابقة
  | 'symbol' // بطاقات رموز / أرقام
  | 'chained'; // سؤال متسلسل من جزأين مع مكافأة

export type ReviewStatus = 'approved' | 'pending' | 'rejected';

export interface Question {
  id: string;
  sectionId: string;
  stageId: string;
  type: QuestionType;
  prompt: string;
  /** خيارات mcq / truefalse / fill / symbol / الجزء الأول من chained */
  options?: string[];
  /** الإجابة الصحيحة (نص الخيار، أو ترتيب الكلمات مفصولًا بمسافة في ordering) */
  answer: string;
  /** كلمات الترتيب بترتيبها الصحيح */
  items?: string[];
  /** أزواج المطابقة */
  pairs?: { left: string; right: string }[];
  /** الجزء الثاني من السؤال المتسلسل */
  chain?: { prompt: string; options: string[]; answer: string };
  explanation: string;
  difficulty: 1 | 2 | 3;
  source: string;
  status: ReviewStatus;
}

export interface Stage {
  id: string;
  title: string;
  subtitle?: string;
  /** اسم المسار داخل القسم (للمتون) */
  track?: string;
}

export interface Section {
  id: string;
  title: string;
  region: string; // اسم المنطقة على الخريطة
  icon: string; // رمز (بلا وجوه)
  color: string;
  description: string;
  stages: Stage[];
}

export interface StageProgress {
  completed: boolean; // اجتازها بنسبة 70% فأكثر مرة على الأقل
  best: number; // أفضل نسبة 0-100
  stars: number; // 0-3
  attempts: number;
}

export interface AnswerLogEntry {
  questionId: string;
  sectionId: string;
  stageId: string;
  correct: boolean;
  at: number;
}

export interface Settings {
  sound: boolean;
  vibration: boolean;
  theme: 'light' | 'dark';
  fontSize: 'small' | 'medium' | 'large';
}

export interface GameState {
  version: 1;
  profile: { name: string; avatar: string };
  points: number;
  progress: Record<string, StageProgress>;
  /** صعوبة تكيفية لكل قسم: 1 إلى 3 (عدد عشري) */
  difficulty: Record<string, number>;
  achievements: string[];
  log: AnswerLogEntry[];
  /** عدد مرات الخطأ في كل سؤال لصفحة المراجعة */
  mistakes: Record<string, number>;
  saved: string[];
  reviewAnswered: number;
  settings: Settings;
  customQuestions: Question[];
  onboarded: boolean;
}
