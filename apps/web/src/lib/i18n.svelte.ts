import ru from '@content/ru/ui.json';
import uk from '@content/uk/ui.json';
import pl from '@content/pl/ui.json';
import en from '@content/en/ui.json';

export type Lang = 'en' | 'pl' | 'uk' | 'ru';
/** Switcher order. */
export const LANGS: readonly Lang[] = ['en', 'pl', 'uk', 'ru'];
export const LANG_NAMES: Record<Lang, string> = { en: 'English', pl: 'Polski', uk: 'Українська', ru: 'Русский' };
export const SPEECH_LANG: Record<Lang, string> = { en: 'en-GB', pl: 'pl-PL', uk: 'uk-UA', ru: 'ru' };

export type UiStrings = typeof ru;
const UI: Record<Lang, UiStrings> = { ru, uk, pl, en: en as UiStrings };
const KEY = 'algo-games:lang';

function detect(): Lang {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved && (LANGS as string[]).includes(saved)) return saved as Lang;
  } catch {
    /* storage blocked */
  }
  for (const l of navigator.languages ?? [navigator.language]) {
    const p = l.toLowerCase().slice(0, 2);
    if ((LANGS as string[]).includes(p)) return p as Lang;
  }
  return 'en';
}

export const i18n = $state<{ lang: Lang }>({ lang: detect() });
document.documentElement.lang = i18n.lang;

/** Current interface strings (reactive: read inside templates or $derived). */
export const ui = (): UiStrings => UI[i18n.lang];

export function setLang(l: Lang) {
  i18n.lang = l;
  document.documentElement.lang = l;
  try {
    localStorage.setItem(KEY, l);
  } catch {
    /* ignore */
  }
}

/** Replaces {name} placeholders. */
export function fmt(s: string, vars: Record<string, string | number>): string {
  return s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? `{${k}}`));
}

export type PluralForms = Partial<Record<Intl.LDMLPluralRule, string>>;
const rules = new Map<Lang, Intl.PluralRules>();

/** Plural form for the current language (CLDR rules: one / few / many / other). */
export function plural(n: number, forms: PluralForms): string {
  let r = rules.get(i18n.lang);
  if (!r) rules.set(i18n.lang, (r = new Intl.PluralRules(i18n.lang)));
  return forms[r.select(n)] ?? forms.other ?? forms.many ?? '';
}
