import type { Msg, Param } from '../types';

export type Fmt = (p: Param) => string;
type Ref = Msg;

const COLOR: Record<string, string> = {
  red: 'qırmızı', blue: 'mavi', green: 'yaşıl', orange: 'narıncı', purple: 'bənövşəyi', brown: 'qəhvəyi',
};
const KIND_TEXT: Record<string, string> = {
  var: 'var', let: 'let', const: 'const', function: 'funksiya', param: 'parametr', class: 'class',
};

const hoistTail = (items: Msg[], f: Fmt) => items.map(f).join(', ');

/** Azerbaijani catalog. The source of truth for message keys and their params. */
export const az = {
  raw: (p: { text: string }) => p.text,

  // labels and bucket references
  'label.global': () => 'global',
  'label.fn': (p: { name: string }) => p.name + ' funksiyası',
  'label.arrowFn': () => 'arrow funksiya',
  'label.anonFn': () => 'anonim funksiya',
  'label.block': () => 'blok',
  'label.loopBody': () => 'döngü gövdəsi',
  'label.forLoop': () => 'for döngüsü',
  'label.forOf': () => 'for...of döngüsü',
  'label.forIn': () => 'for...in döngüsü',
  'label.ifBlock': () => 'if bloku',
  'label.elseBlock': () => 'else bloku',
  'ref.bucket': (p: { id: string; emoji: string; label: Msg; n: number | null }, f: Fmt) =>
    p.emoji + ' ' + f(p.label) + (p.n !== null ? ' #' + p.n : ''),
  'ref.name': (p: { label: Msg; n: number | null }, f: Fmt) => f(p.label) + (p.n !== null ? ' #' + p.n : ''),
  'chain.found': (p: { path: Ref[]; found: Ref }, f: Fmt) =>
    p.path.length === 1
      ? f(p.found) + ' qutusunda tapdım'
      : p.path.slice(0, -1).map((r) => f(r) + ' qutusunda yoxdur').join(' → ') + ' → ' + f(p.found) + ' qutusunda tapdım',
  'chain.miss': (p: { path: Ref[] }, f: Fmt) => p.path.map((r) => f(r) + ' qutusunda yoxdur').join(' → '),
  'hoist.var': (p: { name: string }) => '`' + p.name + '` = undefined',
  'hoist.fn': (p: { name: string }) => '`' + p.name + '` = ƒ',
  'hoist.locked': (p: { name: string }) => '`' + p.name + '` 🔒',

  // syntax hints
  'syntax.redeclared': (p: { name: string }) =>
    '`' + p.name + '` bu qutuda artıq elan olunub. let/const eyni qutuda təkrar elana icazə vermir.',
  'syntax.argClash': () => 'təkrar parametr adı. Strict mode-da buna icazə yoxdur.',
  'syntax.unexpectedToken': () => 'bu yerdə belə simvol gözlənilmirdi.',
  'syntax.unterminatedString': () => 'string bağlanmayıb, dırnaq işarəsi unudulub.',
  'syntax.unexpectedChar': () => 'tanınmayan simvol.',
  'syntax.rvalue': () => 'bu ifadəyə dəyər yazmaq olmaz.',
  'syntax.withStrict': () => 'strict mode-da with qadağandır.',
  'syntax.reserved': () => 'qorunan söz dəyişən adı kimi işlədilə bilməz.',
  'syntax.unexpectedEnd': () => 'kod yarımçıq bitib, yəqin mötərizə bağlanmayıb.',

  // compilation: Compiler <-> Scope Manager
  'compiler.hello': () =>
    'Salam, Scope Manager! Kodu oxumağa başlayıram: əvvəl tokenləşdirirəm, sonra AST qururam. Bu mərhələdə heç bir sətir icra olunmur.',
  'compiler.syntaxError': (p: { line: number; message: string; hint: Msg | null }, f: Fmt) =>
    'SyntaxError tapdım (sətir ' + p.line + '): ' + p.message + '.' + (p.hint ? ' Yəni ' + f(p.hint) : ''),
  'compiler.syntaxAbort': () =>
    'Kod səhvdir, ona görə Engine-ə təhvil vermirəm. Diqqət: xətadan əvvəlki sətirlər də işləməyəcək, çünki icra mərhələsi ümumiyyətlə başlamır.',
  'compiler.param': (p: { name: string; where: Ref; line: number }, f: Fmt) =>
    f(p.where) + ' qutusu üçün `' + p.name + '` parametrini tapdım (sətir ' + p.line + ').',
  'sm.paramNoted': (_p: { name: string }) => 'Yazdım. Parametrin dəyəri funksiya çağırılanda veriləcək.',
  'compiler.decl': (p: { name: string; declKind: string; where: Ref; line: number }, f: Fmt) =>
    f(p.where) + ' qutusunda `' + p.name + '` üçün ' + KIND_TEXT[p.declKind] + ' elanı tapdım (sətir ' + p.line + '). Belə ad var?',
  'sm.decl.varExists': (p: { name: string }) =>
    'Bəli, `' + p.name + '` artıq var. var təkrar elana icazə verir, yeni dəyişən yaratmıram: ikisi də EYNİ dəyişəndir.',
  'sm.decl.fnOverride': (_p: { name: string }) =>
    'Bəli, bu adda artıq var. Funksiya elanı üstün tutulur, dəyərini funksiya edirəm.',
  'sm.decl.varNew': (_p: { name: string }) => 'Yox. Yaradıram. var olduğu üçün başlanğıc dəyəri `undefined`-dır.',
  'sm.decl.fnNew': (_p: { name: string }) =>
    'Yox. Yaradıram və dəyərini dərhal funksiyanın özü edirəm. Ona görə bu funksiyanı elandan əvvəl də çağırmaq olar (hoisting).',
  'sm.decl.lockedNew': (p: { name: string; declKind: string }) =>
    'Yox. Yaradıram, amma ' + p.declKind + ' olduğu üçün kilidli saxlayıram (TDZ). Dəyəri icra zamanı, bu sətrə çatanda veriləcək.',
  'compiler.newScope': (p: { label: Msg; line: number }, f: Fmt) =>
    'Burada yeni qutu başlayır: ' + f(p.label) + ' (sətir ' + p.line + ').',
  'sm.scopeOpened': (p: { bucket: Ref; emoji: string; color: string; parent: Ref }, f: Fmt) =>
    p.emoji + ' ' + COLOR[p.color] + ' qutunu açdım. Valideyni ' + f(p.parent) + ' qutusudur, çünki kod onun içində yazılıb.',
  'compiler.planReady': (p: { bucket: Ref }, f: Fmt) =>
    f(p.bucket) + ' qutusunun planı hazırdır. Bu qutu hələ real deyil: funksiya hər dəfə çağırılanda yenidən yaradılacaq.',
  'compiler.astReady': () =>
    'Syntax düzgündür, AST hazırdır. İndi qutuları planlaşdırıram: hansı ad hansı qutuya aiddir.',
  'sm.globalReady': (p: { bucket: Ref }, f: Fmt) => f(p.bucket) + ' qutu, yəni global scope, hazırdır. Elan tapdıqca mənə de.',
  'compiler.planDone': () =>
    'Planı bitirdim: bütün qutular və adlar məlumdur. Heç bir dəyər hesablanmayıb. Kodu Engine-ə təhvil verirəm.',

  // execution: Engine <-> Scope Manager
  'divider.execution': () => 'İcra: Engine ↔ Scope Manager',
  'divider.timers': () => 'Event loop: əsas kod bitdi, taymerlər işə düşür',
  'sm.welcome': (p: { items: Msg[] }, f: Fmt) =>
    'Engine, xoş gəldin! 🔴 global qutunu plana əsasən hazırladım' + (p.items.length ? ': ' + hoistTail(p.items, f) + '.' : '. İçi boşdur.'),
  'engine.strictOn': () => 'Strict mode aktivdir: elan olunmamış dəyişənə yazmaq xəta verəcək.',
  'console.out': (p: { text: string; method: string }) => p.text,
  'engine.setTimeout': (p: { ms: number }) =>
    'setTimeout: callback-i ' + p.ms + ' ms-lik taymerə verirəm. O, indi yox, bütün kod bitəndən sonra işləyəcək.',
  'engine.source.ask': (p: { name: string }) => '`' + p.name + '` lazımdır. SOURCE axtarıram: dəyərini oxuyacam.',
  'sm.source.tdz': (p: { name: string; chain: Msg }, f: Fmt) =>
    f(p.chain) + ', amma kilidlidir (TDZ): elan sətri hələ icra olunmayıb.',
  'sm.source.found': (p: { name: string; chain: Msg; value: string }, f: Fmt) => f(p.chain) + '. Dəyəri: ' + p.value,
  'sm.source.builtin': (p: { name: string }) =>
    'Qutularda yoxdur, amma `' + p.name + '` JavaScript-in daxili (global) obyektidir. Buyur.',
  'sm.source.miss': (p: { name: string; chain: Msg }, f: Fmt) => f(p.chain) + '. Belə ad tanımıram.',
  'engine.target.ask': (p: { name: string }) => '`' + p.name + '`-ə dəyər yazacam. TARGET axtarıram.',
  'sm.target.found': (p: { name: string; chain: Msg }, f: Fmt) => f(p.chain) + '.',
  'sm.target.strictMiss': (p: { name: string; chain: Msg }, f: Fmt) =>
    f(p.chain) + '. Strict mode-dayıq, yeni dəyişən yaratmıram.',
  'sm.target.accidentalGlobal': (p: { name: string; chain: Msg }, f: Fmt) =>
    f(p.chain) +
    '. Adi rejim olduğu üçün 🔴 global qutuda YENİ dəyişən yaradıram. Bu, təsadüfi global dəyişəndir, çox vaxt hərf səhvindən yaranır.',
  'sm.constAssign': (p: { name: string }) => '`' + p.name + '` const-dur, ona yenidən dəyər yazmaq olmaz.',
  'engine.assigned': (p: { name: string; value: string; unlocked: boolean }) =>
    (p.unlocked ? 'Kilid açıldı: ' : '') + '`' + p.name + '` = ' + p.value + (p.unlocked ? '' : ' yazdım.'),
  'sm.retained': (p: { bucket: Ref }, f: Fmt) =>
    f(p.bucket) + ' qutusunu SİLMİRƏM: hələ də ona bağlı funksiya var (closure). Qutudakı dəyişənlər yaşamağa davam edir.',
  'sm.released': (p: { bucket: Ref }, f: Fmt) => f(p.bucket) + ' qutusu artıq lazım deyil, silirəm.',
  'engine.makeClosure': (p: { name: string; bucket: Ref }, f: Fmt) =>
    'Yeni funksiya dəyəri yaradıram' + (p.name ? ' (`' + p.name + '`)' : '') + '. O, yarandığı ' + f(p.bucket) +
    ' qutusunu yadda saxlayır: sonra haradan çağırılsa da, dəyişənləri ORADAN axtaracaq.',
  'engine.call': (p: { name: string }) => '`' + p.name + '` funksiyasını çağırıram.',
  'sm.callBucket': (p: { bucket: Ref; parent: Ref; caller: Ref | null }, f: Fmt) =>
    'Onun üçün yeni qutu açıram: ' + f(p.bucket) + '. Valideyni funksiyanın YAZILDIĞI ' + f(p.parent) + ' qutusudur' +
    (p.caller ? ', çağırıldığı ' + f(p.caller) + ' qutusu yox (lexical scope)' : '') + '.',
  'sm.hoisted': (p: { items: Msg[] }, f: Fmt) => 'Plana əsasən qutuya əvvəlcədən yazdım (hoisting): ' + hoistTail(p.items, f) + '.',
  'engine.returns': (p: { name: string; value: string }) => '`' + p.name + '` bitdi, ' + p.value + ' qaytarır.',
  'engine.typeof.ask': (p: { name: string }) => 'typeof `' + p.name + '`: SOURCE axtarıram.',
  'sm.typeof.undeclared': (p: { name: string; chain: Msg }, f: Fmt) =>
    f(p.chain) + '. Belə ad yoxdur (undeclared). Amma typeof xüsusidir: xəta atmır, "undefined" qaytarır.',
  'engine.update': (p: { name: string; value: string; inc: boolean }) =>
    '`' + p.name + '`-in cari dəyərini oxuyuram (' + p.value + ') və ' + (p.inc ? '1 artırıb' : '1 azaldıb') +
    ' geri yazıram. Burada `' + p.name + '` həm SOURCE, həm TARGET-dir.',
  'engine.propUpdate': (p: { target: string; value: string }) =>
    p.target + ' = ' + p.value + ' yazdım (obyektin xassəsi, qutudakı dəyişən deyil).',
  'engine.compound': (p: { name: string; value: string }) =>
    '`' + p.name + '`-in cari dəyərini də oxuyuram: ' + p.value + '. Burada `' + p.name + '` həm SOURCE, həm TARGET-dir.',
  'engine.propAssign': (p: { target: string; value: string }) =>
    p.target + ' = ' + p.value + ' yazdım. Bu, obyektin xassəsidir, qutudakı dəyişən deyil, ona görə Scope Manager-ə müraciət etmirəm.',
  'engine.param': (p: { name: string; value: string }) =>
    'Parametr `' + p.name + '` = ' + p.value + ' yazdım (gizli mənimsətmə, TARGET).',
  'sm.blockStart': (p: { bucket: Ref; items: Msg[] }, f: Fmt) =>
    'Blok başladı: yeni qutu açıram, ' + f(p.bucket) + '.' + (p.items.length ? ' İçinə əvvəlcədən yazdım: ' + hoistTail(p.items, f) + '.' : ''),
  'engine.varNoInit': (p: { names: string }) =>
    '`' + p.names + '` üçün dəyər verilməyib. var hoisting ilə artıq undefined-dır, heç nə etmirəm.',
  'sm.loopStart': (p: { bucket: Ref }, f: Fmt) => 'Döngü başlayır: let dəyişəni üçün yeni qutu açıram, ' + f(p.bucket) + '.',
  'sm.loopNext': (p: { bucket: Ref }, f: Fmt) =>
    'Növbəti təkrar üçün yeni qutu: ' + f(p.bucket) + '. let hər təkrarda yeni dəyişən yaradır, cari dəyərlər ora köçürülür.',
  'sm.iteration': (p: { i: number; bucket: Ref }, f: Fmt) => 'Təkrar ' + p.i + ': yeni qutu açıram, ' + f(p.bucket) + '.',
  'engine.fnDecl': (p: { name: string }) =>
    '`' + p.name + '` funksiya elanıdır. Kompilyasiya zamanı artıq hazırlanıb, burada heç nə etmirəm.',
  'engine.directive': (p: { directive: string }) => '"' + p.directive + '" direktividir, keçirəm.',
  'engine.condition': (p: { value: boolean; hasElse: boolean }) =>
    'Şərt ' + (p.value ? 'doğrudur.' : 'yalandır' + (p.hasElse ? ', else hissəsinə keçirəm.' : ', bloku keçirəm.')),
  'engine.timerFired': (p: { ms: number }) => p.ms + ' ms keçdi, taymer işə düşdü. Callback-i çağırıram.',
  'engine.done': () => 'Kod bitdi, xəta yoxdur.',
  'engine.tooManySteps': (p: { max: number }) =>
    'Çox addım oldu (' + p.max + '+), bəlkə sonsuz döngü var. Simulyasiya burada dayandırıldı.',
  'engine.stopped': (p: { errorKind: string; message: Msg }, f: Fmt) => f(p.message) + '. Simulyasiya burada dayandı.',
  'engine.uncaught': (p: { errorKind: string; message: Msg }, f: Fmt) =>
    'Uncaught ' + p.errorKind + ': ' + f(p.message).replace(/\.$/, '') + '. Proqram burada dayandı.',
  'engine.misplacedJump': () => 'return/break/continue düzgün yerdə deyil.',
  'engine.internalError': (p: { message: string }) => 'Simulyatorda gözlənilməz xəta: ' + p.message,

  // error messages carried by SimError
  'err.setTimeoutFn': () => 'setTimeout-a funksiya ötürülməlidir',
  'err.unsupportedOp': (p: { op: string }) => 'Simulyator bu operatoru dəstəkləmir: ' + p.op,
  'err.unsupportedExpr': () => 'Simulyator bu ifadəni dəstəkləmir',
  'err.unsupportedPattern': (p: { type: string }) => 'Simulyator bu yazılışı dəstəkləmir: ' + p.type,
  'err.newBuiltinOnly': () => 'Simulyator yalnız daxili konstruktorlarla new dəstəkləyir',
  'err.unsupportedSyntax': (p: { type: string }) => 'Simulyator bu sintaksisi hələ dəstəkləmir: ' + p.type,
  'err.loopLimit': (p: { max: number }) => 'Döngü ' + p.max + ' təkrardan çox davam etdi',
};
