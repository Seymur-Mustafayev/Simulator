import { useEffect } from 'react';
import { createBrowserRouter, Link, NavLink, Outlet, RouterProvider } from 'react-router';
import { useT } from './i18n';
import { useSettings, type Theme } from './settings';
import { questions } from './content/bank';
import { dueQuestions, liveStreak } from './progress/model';
import { today, useProgress } from './progress/store';

function Layout() {
  const { t, lang } = useT();
  const { theme, set } = useSettings();
  useEffect(() => {
    document.documentElement.lang = lang;
    if (theme === 'system') document.documentElement.removeAttribute('data-theme');
    else document.documentElement.setAttribute('data-theme', theme);
  }, [lang, theme]);

  const nav = 'rounded-md px-2.5 py-1 text-sm font-semibold text-muted hover:text-ink aria-[current=page]:bg-ink aria-[current=page]:text-panel';
  return (
    <div className="flex h-full flex-col">
      <nav className="flex flex-wrap items-center gap-2 border-b border-line bg-panel px-4 py-2" aria-label="Main">
        <Link to="/" className="mr-2 font-bold text-ink no-underline">📒 {t('appName')}</Link>
        <NavLink to="/" end className={nav}>{t('navHome')}</NavLink>
        <NavLink to="/practice" className={nav}>{t('navPractice')}</NavLink>
        <NavLink to="/review" className={nav}>{t('navReview')}</NavLink>
        <NavLink to="/bank" className={nav}>{t('navBank')}</NavLink>
        <NavLink to="/sandbox" className={nav}>{t('navSandbox')}</NavLink>
        <NavLink to="/settings" className={nav}>{t('navSettings')}</NavLink>
        <span className="flex-1" />
        <div className="seg" role="group" aria-label={t('language')}>
          {(['az', 'en'] as const).map((l) => (
            <button key={l} type="button" aria-pressed={lang === l} onClick={() => set({ lang: l })}>{l.toUpperCase()}</button>
          ))}
        </div>
      </nav>
      <div className="min-h-0 flex-1"><Outlet /></div>
    </div>
  );
}

function Home() {
  const { t } = useT();
  const progress = useProgress((p) => p.state);
  const due = dueQuestions(progress, questions, today()).length;
  return (
    <div className="mx-auto max-w-2xl p-6">
      <h1 className="text-2xl font-bold">{t('appName')}</h1>
      <p className="text-muted">{t('homeIntro')}</p>
      <p className="flex flex-wrap gap-4 text-lg">
        <span>🔥 {t('streak')}: <b>{liveStreak(progress, today())}</b></span>
        <span>📚 {t('dueToday')}: <b>{due}</b></span>
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Link to="/practice" className="btn primary no-underline">{t('startPractice')}</Link>
        <Link to="/review" className="btn no-underline">{t('navReview')}</Link>
        <Link to="/sandbox" className="btn no-underline">{t('openSandbox')}</Link>
      </div>
    </div>
  );
}

function Settings() {
  const { t, lang } = useT();
  const { theme, tutor, set } = useSettings();
  return (
    <div className="mx-auto max-w-2xl space-y-4 p-6">
      <h1 className="text-2xl font-bold">{t('navSettings')}</h1>
      <label className="flex items-center gap-3">
        <span className="w-24">{t('language')}</span>
        <select className="field" value={lang} onChange={(e) => set({ lang: e.target.value as 'az' | 'en' })}>
          <option value="az">Azərbaycanca</option>
          <option value="en">English</option>
        </select>
      </label>
      <label className="flex items-center gap-3">
        <span className="w-24">{t('theme')}</span>
        <select className="field" value={theme} onChange={(e) => set({ theme: e.target.value as Theme })}>
          <option value="system">{t('themeSystem')}</option>
          <option value="light">{t('themeLight')}</option>
          <option value="dark">{t('themeDark')}</option>
        </select>
      </label>
      <label className="flex items-start gap-3">
        <input type="checkbox" className="mt-1" checked={tutor} onChange={(e) => set({ tutor: e.target.checked })} />
        <span><b>{t('tutorSetting')}</b><br /><span className="text-sm text-muted">{t('tutorSettingNote')}</span></span>
      </label>
    </div>
  );
}

const router = createBrowserRouter([
  { element: <Layout />, children: [
    { path: '/', element: <Home /> },
    // Route-level code splitting: CodeMirror and the question views load only on the pages that use them.
    { path: '/practice', lazy: async () => ({ Component: (await import('./features/practice/PracticePage')).PracticePage }) },
    { path: '/review', lazy: async () => ({ Component: (await import('./features/review/ReviewPage')).ReviewPage }) },
    { path: '/bank', lazy: async () => ({ Component: (await import('./features/bank/BankPage')).BankPage }) },
    { path: '/sandbox', lazy: async () => ({ Component: (await import('./features/sandbox/SandboxPage')).SandboxPage }) },
    { path: '/settings', element: <Settings /> },
  ] },
]);

export function App() {
  return <RouterProvider router={router} />;
}
