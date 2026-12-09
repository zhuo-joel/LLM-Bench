// 轻量 i18n：零依赖，Context + 字典 + useT hook。
// 字典为扁平 key（'area.key'），t() 支持 {var} 插值；key 缺失时回退中文并 console 告警。

import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import { zh, type Dict } from './zh';
import { en } from './en';

export type Lang = 'zh' | 'en';

const DICTS: Record<Lang, Dict> = { zh, en };
const STORAGE_KEY = 'llm-bench-lang';

function detectInitialLang(): Lang {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'zh' || saved === 'en') return saved;
  } catch {
    // 忽略存储读取失败
  }
  // 默认中文（项目定位）
  return 'zh';
}

/** 插值：把 {name} 替换为 vars.name */
function interpolate(template: string, vars?: Record<string, string | number>): string {
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (m, k: string) =>
    vars[k] !== undefined ? String(vars[k]) : m,
  );
}

// 模块级当前语言：供非 React 层（engine / scoring / exportReport）使用全局 t()
let currentLang: Lang = detectInitialLang();

/** 全局翻译（非 React 环境可用）；key 缺失回退中文并告警 */
export function t(key: string, vars?: Record<string, string | number>): string {
  const dict = DICTS[currentLang];
  let template = dict[key];
  if (template === undefined) {
    if (currentLang !== 'zh') console.warn(`[i18n] missing key: ${key}`);
    template = zh[key] ?? key;
  }
  return interpolate(template, vars);
}

export function getLang(): Lang {
  return currentLang;
}

export interface I18n {
  lang: Lang;
  setLang: (l: Lang) => void;
  /** 取文案；key 缺失回退中文并告警 */
  t: (key: string, vars?: Record<string, string | number>) => string;
}

const I18nContext = createContext<I18n>({
  lang: 'zh',
  setLang: () => {},
  t: (k) => k,
});

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(detectInitialLang);
  const value = useMemo<I18n>(() => {
    const setLang = (l: Lang) => {
      currentLang = l; // 同步模块级，供全局 t()（engine/报告层）使用
      setLangState(l);
      try {
        localStorage.setItem(STORAGE_KEY, l);
      } catch {
        // 忽略存储写入失败
      }
    };
    return { lang, setLang, t };
  }, [lang]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useT(): I18n {
  return useContext(I18nContext);
}
