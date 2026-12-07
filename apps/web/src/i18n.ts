import { format, type Lang, type Msg } from '@scope/engine';
import { useSettings } from './settings';

const az = {
  appName: 'Scope söhbəti',
  navHome: 'Ana səhifə', navSandbox: 'Simulyator', navSettings: 'Ayarlar',
  homeIntro: 'You Don’t Know JS: Scope & Closures (fəsil 1–2) üçün məşq saytı. Hələlik simulyator hazırdır.',
  openSandbox: 'Simulyatoru aç',
  intro: 'Solda kod yaz. Compiler, Engine və Scope Manager həmin kod haqqında addım-addım danışacaq, sağda isə qutuların necə dolduğunu görəcəksən.',
  castCompiler: 'kompilyasiya', castEngine: 'icra', castSM: 'qutular',
  run: '▶ Simulyasiyanı başlat', edit: '✎ Kodu redaktə et',
  prev: '◀ Geri', next: 'İrəli ▶', play: '⏵ Oynat', pause: '⏸ Dayandır',
  first: 'Başa qayıt', last: 'Sona keç',
  slow: 'Yavaş', medium: 'Orta', fast: 'Sürətli',
  bucketsTitle: 'Qutular (scope-lar)',
  legend1: 'Qırıq xətt: plan, kompilyasiya. Hələ heç bir dəyər yoxdur.',
  legend2: 'Bərk xətt: real qutu, icra. #1, #2 hər yeni çağırışı göstərir.',
  legend3: '🔒 kilidli (TDZ). Parıldayan qutu closure sayəsində silinməyib.',
  conversation: 'Söhbət',
  modeLabel: 'Göstərmə rejimi', modeGroup: 'Hissə-hissə', modeSub: 'Kiçik hissələr', subWord: 'Kiçik hissə', modeStep: 'Addım-addım',
  groupWord: 'Hissə', passShort1: 'Kompilyasiya', passShort2: 'İcra',
  secIntro: 'Başlanğıc: kod oxunur', secInit: 'İcra başlayır', secTimer: 'Taymer callback-i',
  lineWord: 'sətir', linesWord: 'sətir', stepsWord: 'addım',
  phase1: 'Kompilyasiya: Compiler ↔ Scope Manager', phase2: 'İcra: Engine ↔ Scope Manager',
  emptyStartTitle: 'Söhbət hələ başlamayıb',
  emptyStart: 'Nümunə seç və ya öz kodunu yaz, sonra “Simulyasiyanı başlat” düyməsinə bas.',
  emptyEditTitle: 'Kodu dəyiş',
  emptyEdit: 'Hazır olanda “Simulyasiyanı başlat” düyməsinə bas (və ya Ctrl+Enter).',
  bucketsLater: 'Qutular simulyasiya başlayanda görünəcək.', noBuckets: 'Hələ heç bir qutu yoxdur.',
  plan: 'plan', kept: 'closure saxlayır', empty: 'boşdur', custom: 'Öz kodum',
  console: 'Konsol', timeout: 'Simulyasiya çox uzun çəkdi və dayandırıldı.',
  exampleLabel: 'Nümunə seç', codeLabel: 'JavaScript kodu', speed: 'Sürət', language: 'Dil', theme: 'Tema',
  themeSystem: 'Sistem', themeLight: 'Açıq', themeDark: 'Tünd',
};
type Key = keyof typeof az;

const en: Record<Key, string> = {
  appName: 'Scope conversation',
  navHome: 'Home', navSandbox: 'Simulator', navSettings: 'Settings',
  homeIntro: 'A practice site for You Don’t Know JS: Scope & Closures (chapters 1–2). The simulator is ready so far.',
  openSandbox: 'Open the simulator',
  intro: 'Write code on the left. Compiler, Engine and Scope Manager will talk it through step by step, and on the right you will watch the buckets fill up.',
  castCompiler: 'compilation', castEngine: 'execution', castSM: 'buckets',
  run: '▶ Run simulation', edit: '✎ Edit code',
  prev: '◀ Back', next: 'Next ▶', play: '⏵ Play', pause: '⏸ Pause',
  first: 'Back to start', last: 'Jump to end',
  slow: 'Slow', medium: 'Medium', fast: 'Fast',
  bucketsTitle: 'Buckets (scopes)',
  legend1: 'Dashed: the plan, compilation. No values yet.',
  legend2: 'Solid: a real bucket, execution. #1, #2 mark each new call.',
  legend3: '🔒 locked (TDZ). A glowing bucket was kept alive by a closure.',
  conversation: 'Conversation',
  modeLabel: 'View mode', modeGroup: 'By part', modeSub: 'Small parts', subWord: 'Small part', modeStep: 'Step by step',
  groupWord: 'Part', passShort1: 'Compilation', passShort2: 'Execution',
  secIntro: 'Start: reading the code', secInit: 'Execution begins', secTimer: 'Timer callback',
  lineWord: 'line', linesWord: 'lines', stepsWord: 'steps',
  phase1: 'Compilation: Compiler ↔ Scope Manager', phase2: 'Execution: Engine ↔ Scope Manager',
  emptyStartTitle: 'The conversation has not started',
  emptyStart: 'Pick an example or write your own code, then press “Run simulation”.',
  emptyEditTitle: 'Edit your code',
  emptyEdit: 'When you are ready, press “Run simulation” (or Ctrl+Enter).',
  bucketsLater: 'Buckets appear once the simulation starts.', noBuckets: 'No buckets yet.',
  plan: 'plan', kept: 'kept by closure', empty: 'empty', custom: 'My own code',
  console: 'Console', timeout: 'The simulation took too long and was stopped.',
  exampleLabel: 'Choose an example', codeLabel: 'JavaScript code', speed: 'Speed', language: 'Language', theme: 'Theme',
  themeSystem: 'System', themeLight: 'Light', themeDark: 'Dark',
};

const UI: Record<Lang, Record<Key, string>> = { az, en };

export function useT() {
  const lang = useSettings((s) => s.lang);
  return { lang, t: (k: Key) => UI[lang][k], m: (msg: Msg) => format(msg, lang) };
}
