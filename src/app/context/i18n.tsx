import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { deadlinesEn, deadlinesJa, deadlinesZh, type DeadlineTranslations } from './deadlines-i18n';
import { fitnessEn, fitnessJa, fitnessZh, type FitnessTranslations } from './fitness-i18n';
import { LOCALE_HTML_LANG } from '../lib/localized';

export { LOCALE_HTML_LANG };

export type Locale = 'en' | 'zh' | 'ja';

const LOCALE_STORAGE_KEY = 'locale';

function localeFromTag(tag: string): Locale | null {
  const value = tag.toLowerCase();
  if (value.startsWith('zh')) return 'zh';
  if (value.startsWith('ja')) return 'ja';
  if (value.startsWith('en')) return 'en';
  return null;
}

/** First visit follows the browser language list. Later visits use the saved choice. */
function getInitialLocale(): Locale {
  if (typeof window === 'undefined') return 'zh';
  const stored = window.localStorage.getItem(LOCALE_STORAGE_KEY);
  if (stored === 'en' || stored === 'zh' || stored === 'ja') return stored;
  const tags = window.navigator.languages?.length
    ? window.navigator.languages
    : [window.navigator.language];
  for (const tag of tags) {
    const match = localeFromTag(tag);
    if (match) return match;
  }
  return 'zh';
}

export interface Translations {
  nav: { home: string; articles: string; life: string; about: string; contact: string; search: string; searchPlaceholder: string; settings: string; backToTop: string; skip: string; main: string; menu: string; language: string; notifications: string };
  hero: { badge: string; title: string; subtitle: string };
  home: { featured: string; latest: string; viewAll: string; recentLife: string };
  articles: { title: string; subtitle: (count: number) => string; category: string; all: string; empty: string };
  postDetail: { back: string; notFound: string; toc: string; nearby: string; prev: string; next: string; chineseOnlyNotice: string; switchToChinese: string };
  comments: { title: string; loading: string; failed: string; open: string };
  code: { label: string };
  tasks: { done: string; open: string };
  about: { role: string; bio1: string; bio2: string; bio3: string; recentWriting: string; viewAll: string };
  contact: { title: string; subtitle: string; email: string; responseTime: string; responseTimeValue: string; openTo: string; openToValue: string; send: string; newsletterTitle: string; newsletterDesc: string; emailPlaceholder: string; subscribe: string; subscribed: string; newsletterMaintenance: string; invalidEmail: string };
  footer: { tagline: string; navigation: string; follow: string; rss: string; copyright: string };
  notFound: { title: string; desc: string; goHome: string };
  pageError: { title: string; desc: string; reload: string };
  loadError: { desc: string; retry: string };
  imageError: string;
  search: { noResults: string; articles: string; life: string; hint: string; loading: string; failed: string; count: (n: number) => string };
  life: { title: string; subtitle: string; view: string; views: { impact: string; normal: string }; entryCount: (n: number) => string; expand: string; collapse: string; heatmap: (entries: number, month: string, inMonth: number) => string; less: string; more: string };
  diary: { empty: string };
  deadlines: DeadlineTranslations;
  fitness: FitnessTranslations;
  close: string;
  readMore: string;
  minRead: (n: number) => string;
  updates: { updated: (date: string) => string; count: (n: number) => string; history: string };
  theme: { toggle: string; label: string; light: string; dark: string; system: string };
  accent: {
    label: string;
    auto: string;
    preset: string;
    custom: string;
    systemDetected: string;
    systemFallback: string;
    hueSlider: string;
  };
  excerpt: {
    quote: string;
    quoted: string;
    copy: string;
    copied: string;
    toastQuoted: string;
  };
}

const en: Translations = {
  nav: { home: 'Home', articles: 'Articles', life: 'Life', about: 'About', contact: 'Contact', search: 'Search', searchPlaceholder: 'Search articles and diary…', settings: 'Settings', backToTop: 'Back to top', skip: 'Skip to content', main: 'Main', menu: 'Menu', language: 'Language', notifications: 'Notifications' },
  hero: { badge: 'Personal Blog', title: 'Ideas Worth Sharing', subtitle: 'Notes on engineering and everyday life — written in Notion, published automatically.' },
  home: { featured: 'Featured', latest: 'Latest Articles', viewAll: 'View All Articles', recentLife: 'Recent life' },
  articles: { title: 'All Articles', subtitle: (n) => `${n} articles on engineering, thoughts, and everyday life.`, category: 'Category', all: 'All', empty: 'No articles in this category yet.' },
  postDetail: { back: '← Back to Articles', notFound: 'Post not found', toc: 'On this page', nearby: 'Newer and older articles', prev: 'Newer', next: 'Older', chineseOnlyNotice: 'This article is currently only available in Chinese.', switchToChinese: 'Switch to Chinese (中文)' },
  comments: { title: 'Comments', loading: 'Loading comments…', failed: 'The comments could not be loaded.', open: 'Open them on GitHub' },
  code: { label: 'Code' },
  tasks: { done: 'Done', open: 'To do' },
  about: { role: 'Software engineer', bio1: 'I\'m Tongyu, a software engineer. This is where I keep engineering notes, things I\'m learning, and some of my life.', bio2: 'This site runs on a Notion workflow. Everything is written in Notion, then deployed here automatically.', bio3: 'I left research after graduation, and I now work in Japan. In my spare time I build small projects (including this site) or go outside. I like 🚶‍♂️, 🧗, 🚲, and ⛺️, so I 🏋️‍♀️ five times a week to keep enjoying them. I also like exploring the city for ☕️, 🍸, 🍨, and 🎶.', recentWriting: 'My Recent Writing', viewAll: 'View All Articles →' },
  contact: { title: 'Get in Touch', subtitle: 'Have a question, or just want to say hello? I\'d love to hear from you.', email: 'Email', responseTime: 'Response Time', responseTimeValue: 'Usually within 2–3 business days', openTo: 'What I\'m open to', openToValue: 'Engineering questions, notes, and a hello.', send: 'Send an Email', newsletterTitle: 'Subscribe via RSS', newsletterDesc: 'New writing shows up in your reader. No account and no mailing list.', emailPlaceholder: 'you@example.com', subscribe: 'Open the feed', subscribed: 'Thanks for subscribing!', newsletterMaintenance: 'Newsletter service is currently under maintenance — coming soon! In the meantime, feel free to follow via RSS.', invalidEmail: 'Please enter a valid email address.' },
  footer: { tagline: 'Notes on engineering and everyday life.', navigation: 'Navigation', follow: 'Follow Along', rss: 'RSS Feed', copyright: '© 2026 Wang Tongyu. All rights reserved.' },
  notFound: { title: 'Page not found', desc: 'The page you\'re looking for doesn\'t exist or has been moved.', goHome: 'Go Home' },
  pageError: { title: 'Something went wrong', desc: 'This page could not be loaded. Reloading usually helps.', reload: 'Reload' },
  loadError: { desc: 'The data could not be loaded. Check your connection and try again.', retry: 'Try again' },
  imageError: 'Image could not be loaded',
  search: { noResults: 'No results found.', articles: 'Articles', life: 'Life', hint: 'Type at least two characters.', loading: 'Loading…', failed: 'Search could not be loaded. Reloading usually helps.', count: (n) => `${n} ${n === 1 ? 'result' : 'results'}` },
  life: { title: 'My Life', subtitle: 'A timeline of moments, milestones, and memories.', view: 'View', views: { impact: 'Large', normal: 'Timeline' }, entryCount: (n) => `${n} ${n === 1 ? 'entry' : 'entries'}`, expand: 'Read more', collapse: 'Show less', heatmap: (n, month, inMonth) => (n === 1 ? `1 entry in the past year, in ${month}.` : `${n} entries in the past year, most of them in ${month} (${inMonth}).`), less: 'Less', more: 'More' },
  diary: { empty: 'No entries yet.' },
  deadlines: deadlinesEn,
  fitness: fitnessEn,
  close: 'Close',
  readMore: 'Read Article →',
  minRead: (n) => `${n} min read`,
  updates: { updated: (date) => `Updated ${date}`, count: (n) => `${n} ${n === 1 ? 'update' : 'updates'}`, history: 'Update history' },
  theme: { toggle: 'Toggle theme', label: 'Theme', light: 'Light', dark: 'Dark', system: 'System' },
  accent: {
    label: 'Accent color',
    auto: 'System',
    preset: 'Default',
    custom: 'Custom',
    systemDetected: 'Using your OS system highlight color',
    systemFallback: 'No OS highlight detected — using curated default',
    hueSlider: 'Adjust accent hue',
  },
  excerpt: {
    quote: 'Excerpt',
    quoted: 'Quoted',
    copy: 'Copy',
    copied: 'Copied',
    toastQuoted: 'Excerpt copied with citation',
  },
};

const zh: Translations = {
  nav: { home: '首页', articles: '文章', life: '生活', about: '关于', contact: '联系', search: '搜索', searchPlaceholder: '搜索文章和日记…', settings: '设置', backToTop: '回到顶部', skip: '跳到正文', main: '主导航', menu: '菜单', language: '语言', notifications: '通知' },
  hero: { badge: '个人博客', title: '值得分享的想法', subtitle: '关于工程与生活的记录——在 Notion 中写作，自动发布。' },
  home: { featured: '精选', latest: '最新文章', viewAll: '查看全部文章', recentLife: '最近的生活' },
  articles: { title: '全部文章', subtitle: (n) => `共 ${n} 篇关于技术、思考与生活的文章。`, category: '分类', all: '全部', empty: '该分类暂无文章。' },
  postDetail: { back: '← 返回文章列表', notFound: '文章未找到', toc: '目录', nearby: '前后文章', prev: '较新', next: '较旧', chineseOnlyNotice: '本文目前仅提供中文版本。', switchToChinese: '切换至中文界面' },
  comments: { title: '评论', loading: '正在加载评论…', failed: '评论没能加载出来。', open: '在 GitHub 上查看' },
  code: { label: '代码' },
  tasks: { done: '已完成', open: '未完成' },
  about: { role: '软件工程师', bio1: '我是Tongyu，一名软件工程师。这里记录工程笔记、正在学的东西，以及一部分我的生活。', bio2: '这个网站用的是notion工作流，所有的创作都是在notion上完成之后自动部署到网站上。', bio3: '毕业之后就不做研究了，现在在日本工作。空下来会做些自己的小项目（包括这个），或者出去走走（我喜欢🚶‍♂️，🧗,🚲和⛺️这类户外活动，为了享受这些活动所以一周去五次🏋️‍♀️。也喜欢在城市里探索☕️，🍸，🍨和🎶）。', recentWriting: '我的近期文章', viewAll: '查看全部文章 →' },
  contact: { title: '联系我', subtitle: '有问题，或者只是想打个招呼？我很乐意收到你的消息。', email: '邮件', responseTime: '回复时间', responseTimeValue: '通常在 2–3 个工作日内', openTo: '想聊的事', openToValue: '工程上的问题、笔记，或者只是打个招呼。', send: '发送邮件', newsletterTitle: '通过 RSS 订阅', newsletterDesc: '新文章会出现在你的阅读器里，不需要邮箱。', emailPlaceholder: 'you@example.com', subscribe: '打开订阅源', subscribed: '感谢订阅！', newsletterMaintenance: '邮件订阅功能正在维护建设中，敬请期待！目前欢迎通过页脚的 RSS 订阅更新。', invalidEmail: '请输入有效的邮箱地址。' },
  footer: { tagline: '记录工程与日常生活。', navigation: '导航', follow: '关注我', rss: 'RSS 订阅', copyright: '© 2026 Wang Tongyu 版权所有。' },
  notFound: { title: '页面未找到', desc: '您访问的页面不存在或已被移动。', goHome: '返回首页' },
  pageError: { title: '出了点问题', desc: '页面没能加载出来，重新加载通常就能解决。', reload: '重新加载' },
  loadError: { desc: '数据没能加载出来。请检查网络连接后重试。', retry: '重试' },
  imageError: '图片没能加载出来',
  search: { noResults: '未找到相关结果。', articles: '文章', life: '生活', hint: '请输入至少两个字。', loading: '正在加载…', failed: '搜索没能加载出来，重新加载通常就能解决。', count: (n) => `${n} 条结果` },
  life: { title: '我的生活', subtitle: '记录时光里的每一个片刻与里程碑。', view: '显示方式', views: { impact: '大图', normal: '时间轴' }, entryCount: (n) => `${n} 篇`, expand: '展开全文', collapse: '收起', heatmap: (n, month, inMonth) => (n === 1 ? `过去一年写了 1 篇，在${month}。` : `过去一年写了 ${n} 篇，${month}最多（${inMonth} 篇）。`), less: '少', more: '多' },
  diary: { empty: '暂无日记条目。' },
  deadlines: deadlinesZh,
  fitness: fitnessZh,
  close: '关闭',
  readMore: '阅读全文 →',
  minRead: (n) => `${n} 分钟阅读`,
  updates: { updated: (date) => `更新于 ${date}`, count: (n) => `${n} 次更新`, history: '更新记录' },
  theme: { toggle: '切换主题', label: '外观', light: '浅色', dark: '深色', system: '跟随系统' },
  accent: {
    label: '主题高亮色',
    auto: '跟随系统',
    preset: '默认配色',
    custom: '自定义',
    systemDetected: '已自动适配当前系统高亮色',
    systemFallback: '未检测到系统高亮色，已使用默认配色',
    hueSlider: '拖动滑块调整主题颜色',
  },
  excerpt: {
    quote: '摘录',
    quoted: '已摘录',
    copy: '复制',
    copied: '已复制',
    toastQuoted: '已复制摘录与出处版权',
  },
};

const ja: Translations = {
  nav: { home: 'ホーム', articles: '記事', life: '人生', about: 'について', contact: 'お問い合わせ', search: '検索', searchPlaceholder: '記事と日記を検索…', settings: '設定', backToTop: '先頭へ戻る', skip: '本文へ移動', main: 'メイン', menu: 'メニュー', language: '言語', notifications: '通知' },
  hero: { badge: 'パーソナルブログ', title: '共有する価値のあるアイデア', subtitle: 'エンジニアリングと生活についての記録。Notion で執筆し、自動的に公開されます。' },
  home: { featured: '注目', latest: '最新の記事', viewAll: 'すべての記事を見る', recentLife: '最近の生活' },
  articles: { title: 'すべての記事', subtitle: (n) => `技術、思考、日々の生活についての ${n} 本の記事。`, category: 'カテゴリ', all: 'すべて', empty: 'このカテゴリにはまだ記事がありません。' },
  postDetail: { back: '← 記事一覧に戻る', notFound: '記事が見つかりません', toc: '目次', nearby: '前後の記事', prev: '新しい記事', next: '古い記事', chineseOnlyNotice: 'この記事は現在中国語版のみ公開されています。', switchToChinese: '中国語表示に切り替える（中文）' },
  comments: { title: 'コメント', loading: 'コメントを読み込み中…', failed: 'コメントを読み込めませんでした。', open: 'GitHub で見る' },
  code: { label: 'コード' },
  tasks: { done: '完了', open: '未完了' },
  about: { role: 'ソフトウェアエンジニア', bio1: 'Tongyu です。ソフトウェアエンジニアとして、エンジニアリングのメモ、今学んでいること、そして生活の一部をここに残しています。', bio2: 'このサイトは Notion のワークフローで動いています。文章はすべて Notion で書いてから、自動でサイトにデプロイされます。', bio3: '卒業してからは研究をしておらず、今は日本で働いています。時間が空くと、このサイトを含む小さなプロジェクトを作るか、外に出かけます（🚶‍♂️、🧗、🚲、⛺️が好きで、これらを楽しむために週5回🏋️‍♀️しています。街で☕️、🍸、🍨、🎶を探すのも好きです）。', recentWriting: '最近の記事', viewAll: 'すべての記事を見る →' },
  contact: { title: 'お問い合わせ', subtitle: '質問でも、ただのご挨拶でも、ぜひご連絡ください。', email: 'メール', responseTime: '返信時間', responseTimeValue: '通常 2〜3 営業日以内', openTo: '受け付けていること', openToValue: 'エンジニアリングの質問、ノート、あるいは挨拶。', send: 'メールを送る', newsletterTitle: 'RSS で購読', newsletterDesc: '新しい文章はリーダーに届きます。メールアドレスは要りません。', emailPlaceholder: 'you@example.com', subscribe: 'フィードを開く', subscribed: 'ご購読ありがとうございます！', newsletterMaintenance: 'ニュースレター機能は現在メンテナンス中です。公開までもうしばらくお待ちください（RSS 購読はご利用いただけます）。', invalidEmail: '有効なメールアドレスを入力してください。' },
  footer: { tagline: 'エンジニアリングと日々の生活についての記録。', navigation: 'ナビゲーション', follow: 'フォロー', rss: 'RSS フィード', copyright: '© 2026 Wang Tongyu. All rights reserved.' },
  notFound: { title: 'ページが見つかりません', desc: 'お探しのページは存在しないか、移動されました。', goHome: 'ホームへ戻る' },
  pageError: { title: '問題が発生しました', desc: 'ページを読み込めませんでした。再読み込みすると直ることがあります。', reload: '再読み込み' },
  loadError: { desc: 'データを読み込めませんでした。接続を確認して、もう一度お試しください。', retry: 'もう一度試す' },
  imageError: '画像を読み込めませんでした',
  search: { noResults: '結果が見つかりませんでした。', articles: '記事', life: '日記', hint: '2 文字以上で検索できます。', loading: '読み込み中…', failed: '検索を読み込めませんでした。再読み込みすると直ることがあります。', count: (n) => `${n} 件` },
  life: { title: '私の人生', subtitle: '瞬間、マイルストーン、思い出のタイムライン。', view: '表示', views: { impact: '大きく', normal: 'タイムライン' }, entryCount: (n) => `${n} 件`, expand: '続きを読む', collapse: '閉じる', heatmap: (n, month, inMonth) => (n === 1 ? `この一年で 1 件（${month}）。` : `この一年で ${n} 件。最も多い月は${month}（${inMonth} 件）。`), less: '少', more: '多' },
  diary: { empty: 'まだエントリがありません。' },
  deadlines: deadlinesJa,
  fitness: fitnessJa,
  close: '閉じる',
  readMore: '記事を読む →',
  minRead: (n) => `${n} 分で読めます`,
  updates: { updated: (date) => `${date} 更新`, count: (n) => `更新 ${n} 回`, history: '更新履歴' },
  theme: { toggle: 'テーマを切り替え', label: 'テーマ', light: 'ライト', dark: 'ダーク', system: 'システム' },
  accent: {
    label: 'アクセントカラー',
    auto: 'システム',
    preset: 'デフォルト',
    custom: 'カスタム',
    systemDetected: 'OS のシステムハイライトカラーを使用中',
    systemFallback: 'システム色未検出のためデフォルト色を使用中',
    hueSlider: '色相スライダーでテーマカラーを調整',
  },
  excerpt: {
    quote: '抜粋',
    quoted: '抜粋済み',
    copy: 'コピー',
    copied: 'コピー済み',
    toastQuoted: '出典付きで抜粋をコピーしました',
  },
};

export const localeTranslations: Record<Locale, Translations> = { en, zh, ja };

export const localeFontFamily: Record<Locale, string> = {
  en: 'system-ui, sans-serif',
  zh: '"Noto Sans SC", system-ui, sans-serif',
  ja: '"Noto Sans JP", system-ui, sans-serif',
};

/** Reading typeface for long-form content (see <MarkdownContent>): Source Serif 4 (Latin) paired
 * with Source Han Serif's SC/JP cuts — Google Fonts hosts the exact same Source Han Serif glyphs
 * under the "Noto Serif SC/JP" name (Adobe and Google co-developed and dual-published this CJK
 * family), so this is the real Source Han Serif, not a reskin. Source Serif 4 is loaded eagerly in
 * index.html; the SC/JP cuts are lazy-loaded per-locale so we don't ship CJK glyph tables to
 * readers who never see CJK content. */
export const localeSerifFontFamily: Record<Locale, string> = {
  en: '"Source Serif 4", Georgia, "Times New Roman", serif',
  zh: '"Noto Serif SC", "Source Serif 4", serif',
  ja: '"Noto Serif JP", "Source Serif 4", serif',
};

/** Extra tracking for CJK reading copy. CJK glyphs sit in a fixed-width em-box, so unlike Latin
 * text, "cramped" CJK body copy is a spacing problem you fix by hand — this isn't an official
 * Apple HIG value (their published tracking specs are for Latin SF Pro and are actually negative),
 * it matches the small positive tracking (~0.05em) commonly used on Apple's own zh/ja marketing
 * pages and in Chinese web-typography conventions for a more open, less crowded feel. */
export const localeReadingLetterSpacing: Record<Locale, string> = {
  en: 'normal',
  zh: '0.05em',
  ja: '0.05em',
};

/** One file holds all weights, so a range (400..700) costs no more than one weight and keeps the lists short. */
const CJK_FONT_HREF = {
  zh: 'https://fonts.googleapis.com/css2?family=Noto+Sans+SC:wght@400..700&family=Noto+Serif+SC:wght@400..700&display=swap',
  ja: 'https://fonts.googleapis.com/css2?family=Noto+Sans+JP:wght@400..700&family=Noto+Serif+JP:wght@400..700&display=swap',
};

/** Google Fonts serves Noto CJK by unicode-range, so this only downloads glyphs that are used. */
export function ensureCjkFont(locale: 'zh' | 'ja') {
  if (typeof document === 'undefined') return;
  const id = `cjk-font-${locale}`;
  if (document.getElementById(id)) return;
  const link = document.createElement('link');
  link.id = id;
  link.rel = 'stylesheet';
  // Until the list is here, it only counts for print, so that no browser waits for it (as in index.html).
  link.media = 'print';
  link.onload = () => { link.media = 'all'; };
  link.href = CJK_FONT_HREF[locale];
  document.head.appendChild(link);
}

interface I18nContextValue {
  locale: Locale;
  setLocale: (l: Locale) => void;
  t: Translations;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({ initialLocale, children }: { initialLocale?: Locale; children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(initialLocale ?? getInitialLocale);

  const setLocale = (l: Locale) => {
    setLocaleState(l);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(LOCALE_STORAGE_KEY, l);
    }
  };

  // Keep <html lang> in sync for a11y / SEO / correct CJK line-breaking
  useEffect(() => {
    document.documentElement.lang = LOCALE_HTML_LANG[locale];
  }, [locale]);

  useEffect(() => {
    if (locale === 'zh' || locale === 'ja') ensureCjkFont(locale);
  }, [locale]);

  return (
    <I18nContext.Provider value={{ locale, setLocale, t: localeTranslations[locale] }}>
      {children}
    </I18nContext.Provider>
  );
}

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n must be used inside I18nProvider');
  return ctx;
}
