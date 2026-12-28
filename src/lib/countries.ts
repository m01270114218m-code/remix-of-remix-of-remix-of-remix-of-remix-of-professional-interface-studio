export interface Country {
  code: string;
  name: string;
  /** English name, shown small under the Arabic one and matched by the search. */
  en: string;
}

/** Countries offered to a new user, in Arabic alphabetical order. */
export const COUNTRIES: Country[] = [
  { code: "AE", name: "الإمارات", en: "United Arab Emirates" },
  { code: "JO", name: "الأردن", en: "Jordan" },
  { code: "BH", name: "البحرين", en: "Bahrain" },
  { code: "DZ", name: "الجزائر", en: "Algeria" },
  { code: "SA", name: "السعودية", en: "Saudi Arabia" },
  { code: "SD", name: "السودان", en: "Sudan" },
  { code: "SO", name: "الصومال", en: "Somalia" },
  { code: "IQ", name: "العراق", en: "Iraq" },
  { code: "KW", name: "الكويت", en: "Kuwait" },
  { code: "MA", name: "المغرب", en: "Morocco" },
  { code: "YE", name: "اليمن", en: "Yemen" },
  { code: "TR", name: "تركيا", en: "Türkiye" },
  { code: "TN", name: "تونس", en: "Tunisia" },
  { code: "KM", name: "جزر القمر", en: "Comoros" },
  { code: "DJ", name: "جيبوتي", en: "Djibouti" },
  { code: "SY", name: "سوريا", en: "Syria" },
  { code: "OM", name: "عمان", en: "Oman" },
  { code: "PS", name: "فلسطين", en: "Palestine" },
  { code: "QA", name: "قطر", en: "Qatar" },
  { code: "LB", name: "لبنان", en: "Lebanon" },
  { code: "LY", name: "ليبيا", en: "Libya" },
  { code: "EG", name: "مصر", en: "Egypt" },
  { code: "MR", name: "موريتانيا", en: "Mauritania" },
];

/** Typing "الامارات" must find "الإمارات": hamza forms of alef count as plain alef. */
const fold = (text: string) => text.trim().toLowerCase().replace(/[أإآ]/g, "ا");

export function searchCountries(query: string): Country[] {
  const q = fold(query);
  if (!q) return COUNTRIES;
  return COUNTRIES.filter((c) => fold(c.name).includes(q) || fold(c.en).includes(q));
}
