/**
 * Authentic, standardized Iranian Cities and Medical Specialties dictionary.
 * Used for instant Divar-style search, offline reliability, and fast suggestions.
 */

export interface LocationOption {
  key: string;
  label: string;
  value: string;
  province?: string;
  popular?: boolean;
}

export interface SpecialtyOption {
  key: string;
  label: string;
  value: string;
  category?: string;
  popular?: boolean;
}

export const POPULAR_CITIES: LocationOption[] = [
  { key: "tehran", label: "تهران", value: "تهران", province: "تهران", popular: true },
  { key: "mashhad", label: "مشهد", value: "مشهد", province: "خراسان رضوی", popular: true },
  { key: "isfahan", label: "اصفهان", value: "اصفهان", province: "اصفهان", popular: true },
  { key: "karaj", label: "کرج", value: "کرج", province: "البرز", popular: true },
  { key: "shiraz", label: "شیراز", value: "شیراز", province: "فارس", popular: true },
  { key: "tabriz", label: "تبریز", value: "تبریز", province: "آذربایجان شرقی", popular: true },
  { key: "ahvaz", label: "اهواز", value: "اهواز", province: "خوزستان", popular: true },
  { key: "qom", label: "قم", value: "قم", province: "قم", popular: true },
  { key: "rasht", label: "رشت", value: "رشت", province: "گیلان", popular: true },
  { key: "kermanshah", label: "کرمانشاه", value: "کرمانشاه", province: "کرمانشاه", popular: true },
  { key: "urmia", label: "ارومیه", value: "ارومیه", province: "آذربایجان غربی", popular: true },
  { key: "zahedan", label: "زاهدان", value: "زاهدان", province: "سیستان و بلوچستان", popular: true },
  { key: "kerman", label: "کرمان", value: "کرمان", province: "کرمان", popular: true },
  { key: "hamadan", label: "همدان", value: "همدان", province: "همدان", popular: true },
  { key: "yazd", label: "یزد", value: "یزد", province: "یزد", popular: true },
  { key: "ardabil", label: "اردبیل", value: "اردبیل", province: "اردبیل", popular: true },
  { key: "bandar_abbas", label: "بندرعباس", value: "بندرعباس", province: "هرمزگان", popular: true },
  { key: "arak", label: "اراک", value: "اراک", province: "مرکزی", popular: true },
  { key: "zanjan", label: "زنجان", value: "زنجان", province: "زنجان", popular: true },
  { key: "sanandaj", label: "سنندج", value: "سنندج", province: "کردستان", popular: true },
  { key: "qazvin", label: "قزوین", value: "قزوین", province: "قزوین", popular: true },
  { key: "khorramabad", label: "خرم‌آباد", value: "خرم‌آباد", province: "لرستان", popular: true },
  { key: "gorgan", label: "گرگان", value: "گرگان", province: "گلستان", popular: true },
  { key: "sari", label: "ساری", value: "ساری", province: "مازندران", popular: true },
  { key: "bojnurd", label: "بجنورد", value: "بجنورد", province: "خراسان شمالی", popular: true },
  { key: "bushehr", label: "بوشهر", value: "بوشهر", province: "بوشهر", popular: true },
  { key: "birjand", label: "بیرجند", value: "بیرجند", province: "خراسان جنوبی", popular: true },
  { key: "ilam", label: "ایلام", value: "ایلام", province: "ایلام", popular: true },
  { key: "shahrekord", label: "شهرکرد", value: "شهرکرد", province: "چهارمحال و بختیاری", popular: true },
  { key: "semnan", label: "سمنان", value: "سمنان", province: "سمنان", popular: true },
  { key: "yasuj", label: "یاسوج", value: "یاسوج", province: "کهگیلویه و بویراحمد", popular: true },
  { key: "kish", label: "کیش", value: "کیش", province: "هرمزگان", popular: true },
  { key: "qeshm", label: "قشم", value: "قشم", province: "هرمزگان", popular: true },
];

export const ALL_IRAN_CITIES: LocationOption[] = [
  ...POPULAR_CITIES,
  { key: "kashan", label: "کاشان", value: "کاشان", province: "اصفهان" },
  { key: "dezful", label: "دزفول", value: "دزفول", province: "خوزستان" },
  { key: "neyshabur", label: "نیشابور", value: "نیشابور", province: "خراسان رضوی" },
  { key: "babol", label: "بابل", value: "بابل", province: "مازندران" },
  { key: "amol", label: "آمل", value: "آمل", province: "مازندران" },
  { key: "qaemshahr", label: "قائم‌شهر", value: "قائم‌شهر", province: "مازندران" },
  { key: "borujerd", label: "بروجرد", value: "بروجرد", province: "لرستان" },
  { key: "abadan", label: "آبادان", value: "آبادان", province: "خوزستان" },
  { key: "sirjan", label: "سیرجان", value: "سیرجان", province: "کرمان" },
  { key: "khoy", label: "خوی", value: "خوی", province: "آذربایجان غربی" },
  { key: "saveh", label: "ساوه", value: "ساوه", province: "مرکزی" },
  { key: "malayer", label: "ملایر", value: "ملایر", province: "همدان" },
  { key: "maragheh", label: "مراغه", value: "مراغه", province: "آذربایجان شرقی" },
  { key: "mahabad", label: "مهاباد", value: "مهاباد", province: "آذربایجان غربی" },
  { key: "saqqez", label: "سقز", value: "سقز", province: "کردستان" },
  { key: "zabol", label: "زابل", value: "زابل", province: "سیستان و بلوچستان" },
  { key: "rafsanjan", label: "رفسنجان", value: "رفسنجان", province: "کرمان" },
  { key: "shahroud", label: "شاهرود", value: "شاهرود", province: "سمنان" },
  { key: "shahriar", label: "شهریار", value: "شهریار", province: "تهران" },
  { key: "qods", label: "شهر قدس", value: "شهر قدس", province: "تهران" },
  { key: "eslamshahr", label: "اسلامشهر", value: "اسلامشهر", province: "تهران" },
  { key: "marvdasht", label: "مرودشت", value: "مرودشت", province: "فارس" },
  { key: "torbat_heydariyeh", label: "تربت حیدریه", value: "تربت حیدریه", province: "خراسان رضوی" },
  { key: "sabzevar", label: "سبزوار", value: "سبزوار", province: "خراسان رضوی" },
  { key: "lahijan", label: "لاهیجان", value: "لاهیجان", province: "گیلان" },
  { key: "anzali", label: "بندر انزلی", value: "بندر انزلی", province: "گیلان" },
  { key: "gonbad_e_kavus", label: "گنبد کاووس", value: "گنبد کاووس", province: "گلستان" },
  { key: "marand", label: "مرند", value: "مرند", province: "آذربایجان شرقی" },
  { key: "miandoab", label: "میاندوآب", value: "میاندوآب", province: "آذربایجان غربی" },
  { key: "khorramshahr", label: "خرمشهر", value: "خرمشهر", province: "خوزستان" },
  { key: "mahshahr", label: "بندر ماهشهر", value: "بندر ماهشهر", province: "خوزستان" },
  { key: "masjed_soleyman", label: "مسجد سلیمان", value: "مسجد سلیمان", province: "خوزستان" },
  { key: "behbahan", label: "بهبهان", value: "بهبهان", province: "خوزستان" },
  { key: "shushtar", label: "شوشتر", value: "شوشتر", province: "خوزستان" },
  { key: "andimeshk", label: "اندیمشک", value: "اندیمشک", province: "خوزستان" },
  { key: "izeh", label: "ایذه", value: "ایذه", province: "خوزستان" },
  { key: "dorud", label: "دورود", value: "دورود", province: "لرستان" },
  { key: "kouhdasht", label: "کوهدشت", value: "کوهدشت", province: "لرستان" },
  { key: "aligudarz", label: "الیگودرز", value: "الیگودرز", province: "لرستان" },
  { key: "abadeh", label: "آباده", value: "آباده", province: "فارس" },
  { key: "jahrom", label: "جهرم", value: "جهرم", province: "فارس" },
  { key: "fasa", label: "فسا", value: "فسا", province: "فارس" },
  { key: "lar", label: "لار", value: "لار", province: "فارس" },
  { key: "kazeroon", label: "کازرون", value: "کازرون", province: "فارس" },
  { key: "shahinshahr", label: "شاهین‌شهر", value: "شاهین‌شهر", province: "اصفهان" },
  { key: "najafabad", label: "نجف‌آباد", value: "نجف‌آباد", province: "اصفهان" },
  { key: "khomeinishahr", label: "خمینی‌شهر", value: "خمینی‌شهر", province: "اصفهان" },
  { key: "fuladshahr", label: "فولادشهر", value: "فولادشهر", province: "اصفهان" },
  { key: "mobarakeh", label: "مبارکه", value: "مبارکه", province: "اصفهان" },
  { key: "borujen", label: "بروجن", value: "بروجن", province: "چهارمحال و بختیاری" },
  { key: "bandar_lengeh", label: "بندر لنگه", value: "بندر لنگه", province: "هرمزگان" },
  { key: "minab", label: "میناب", value: "میناب", province: "هرمزگان" },
  { key: "chabahar", label: "چابهار", value: "چابهار", province: "سیستان و بلوچستان" },
  { key: "iranshahr", label: "ایرانشهر", value: "ایرانشهر", province: "سیستان و بلوچستان" },
  { key: "tonekabon", label: "تنکابن", value: "تنکابن", province: "مازندران" },
  { key: "ramsar", label: "رامسر", value: "رامسر", province: "مازندران" },
  { key: "chalus", label: "چالوس", value: "چالوس", province: "مازندران" },
  { key: "noshahr", label: "نوشهر", value: "نوشهر", province: "مازندران" },
  { key: "damghan", label: "دامغان", value: "دامغان", province: "سمنان" },
  { key: "garmsar", label: "گرمسار", value: "گرمسار", province: "سمنان" },
  { key: "khalkhal", label: "خلخال", value: "خلخال", province: "اردبیل" },
  { key: "meshginshahr", label: "مشگین‌شهر", value: "مشگین‌شهر", province: "اردبیل" },
  { key: "baneh", label: "بانه", value: "بانه", province: "کردستان" },
  { key: "marivan", label: "مریوان", value: "مریوان", province: "کردستان" },
  { key: "qorveh", label: "قروه", value: "قروه", province: "کردستان" },
  { key: "bijar", label: "بیجار", value: "بیجار", province: "کردستان" },
  { key: "sarpol_zahab", label: "سرپل ذهاب", value: "سرپل ذهاب", province: "کرمانشاه" },
  { key: "esfarayen", label: "اسفراین", value: "اسفراین", province: "خراسان شمالی" },
  { key: "shirvan", label: "شیروان", value: "شیروان", province: "خراسان شمالی" },
  { key: "tabas", label: "طبس", value: "طبس", province: "خراسان جنوبی" },
  { key: "ferdows", label: "فردوس", value: "فردوس", province: "خراسان جنوبی" },
  { key: "qayen", label: "قائن", value: "قائن", province: "خراسان جنوبی" },
];

export const MASTER_MEDICAL_SPECIALTIES: SpecialtyOption[] = [
  { key: "general_practitioner", label: "پزشک عمومی", value: "پزشک عمومی", popular: true },
  { key: "internal_medicine", label: "بیماری‌های داخلی", value: "بیماری‌های داخلی", popular: true },
  { key: "cardiology", label: "قلب و عروق", value: "قلب و عروق", popular: true },
  { key: "neurology", label: "مغز و اعصاب (نورولوژی)", value: "مغز و اعصاب", popular: true },
  { key: "neurosurgery", label: "جراحی مغز و اعصاب", value: "جراحی مغز و اعصاب" },
  { key: "dermatology", label: "پوست، مو و زیبایی", value: "پوست و مو", popular: true },
  { key: "obstetrics_gynecology", label: "زنان، زایمان و نازایی", value: "زنان و زایمان", popular: true },
  { key: "pediatrics", label: "کودکان و نوزادان (اطفال)", value: "کودکان و نوزادان", popular: true },
  { key: "orthopedics", label: "ارتوپدی و جراحی مفاصل", value: "ارتوپدی", popular: true },
  { key: "ent", label: "گوش، حلق و بینی (ENT)", value: "گوش، حلق و بینی", popular: true },
  { key: "ophthalmology", label: "چشم‌پزشکی", value: "چشم‌پزشکی", popular: true },
  { key: "gastroenterology", label: "گوارش و کبد", value: "گوارش و کبد", popular: true },
  { key: "endocrinology", label: "غدد درون‌ریز و متابولیسم", value: "غدد و متابولیسم", popular: true },
  { key: "psychiatry", label: "روان‌پزشکی (اعصاب و روان)", value: "روان‌پزشکی", popular: true },
  { key: "psychology", label: "روان‌شناسی و مشاوره", value: "روان‌شناسی", popular: true },
  { key: "urology", label: "اورولوژی (کلیه و مجاری ادراری)", value: "اورولوژی", popular: true },
  { key: "nephrology", label: "نفرولوژی (بیماری‌های کلیه)", value: "نفرولوژی" },
  { key: "pulmonology", label: "ریه و دستگاه تنفسی", value: "ریه", popular: true },
  { key: "rheumatology", label: "روماتولوژی (مفاصل و استخوان)", value: "روماتولوژی" },
  { key: "hematology_oncology", label: "خون و انکولوژی (سرطان‌شناسی)", value: "خون و انکولوژی" },
  { key: "infectious_diseases", label: "عفونی و گرمسیری", value: "بیماری‌های عفونی" },
  { key: "immunology_allergy", label: "ایمونولوژی، آسم و آلرژی", value: "آلرژی و ایمونولوژی" },
  { key: "general_surgery", label: "جراحی عمومی", value: "جراحی عمومی" },
  { key: "plastic_surgery", label: "جراحی پلاستیک و زیبایی", value: "جراحی پلاستیک" },
  { key: "cardiovascular_surgery", label: "جراحی قلب و عروق", value: "جراحی قلب" },
  { key: "maxillofacial_surgery", label: "جراحی دهان، فک و صورت", value: "جراحی فک و صورت" },
  { key: "anesthesiology", label: "بیهوشی و مراقبت‌های ویژه", value: "بیهوشی" },
  { key: "physical_medicine", label: "طب فیزیکی و توانبخشی", value: "طب فیزیکی" },
  { key: "pathology", label: "پاتولوژی و آسیب‌شناسی", value: "پاتولوژی" },
  { key: "radiology", label: "رادیولوژی و تصویربرداری پزشکی", value: "رادیولوژی" },
  { key: "nutrition", label: "تغذیه و رژیم‌درمانی", value: "تغذیه و رژیم‌درمانی", popular: true },
  { key: "dentistry", label: "دندانپزشکی", value: "دندانپزشکی", popular: true },
  { key: "traditional_medicine", label: "طب سنتی ایرانی", value: "طب سنتی" },
  { key: "emergency_medicine", label: "طب اورژانس", value: "طب اورژانس" },
  { key: "medical_genetics", label: "ژنتیک پزشکی", value: "ژنتیک پزشکی" },
  { key: "occupational_medicine", label: "طب کار و بیماری‌های شغلی", value: "طب کار" },
  { key: "geriatrics", label: "طب سالمندی", value: "طب سالمندی" },
  { key: "nuclear_medicine", label: "پزشکی هسته‌ای", value: "پزشکی هسته‌ای" },
  { key: "sports_medicine", label: "پزشکی ورزشی", value: "پزشکی ورزشی" },
  { key: "pain_management", label: "فلوشیپ فوق تخصصی درد", value: "فلوشیپ درد" },
];

export function filterCities(searchQuery: string): LocationOption[] {
  const q = searchQuery.trim().toLowerCase();
  if (!q) return ALL_IRAN_CITIES;
  return ALL_IRAN_CITIES.filter(
    (c) =>
      c.label.toLowerCase().includes(q) ||
      c.value.toLowerCase().includes(q) ||
      (c.province && c.province.toLowerCase().includes(q)),
  );
}

export function filterSpecialties(searchQuery: string): SpecialtyOption[] {
  const q = searchQuery.trim().toLowerCase();
  if (!q) return MASTER_MEDICAL_SPECIALTIES;
  return MASTER_MEDICAL_SPECIALTIES.filter(
    (s) =>
      s.label.toLowerCase().includes(q) ||
      s.value.toLowerCase().includes(q),
  );
}
