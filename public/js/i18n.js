/* فاصل — bilingual string table. Arabic is the default; English is switchable and remembered per device. */
(function (g) {
  'use strict';

  var AR = {
    dir: 'rtl',
    t: {
      tagline: 'خمس ألعاب في الفاصل',
      modeParty: 'خمس ألعاب',
      nameLabel: 'اسمك',
      namePlaceholder: 'اكتب اسمك',
      codeLabel: 'كود الروم (٤ حروف أو أرقام إنجليزي، مكتوب على شاشة العرض)',
      codePlaceholder: '----',
      playBtn: 'يلا نلعب',
      howToPlay: 'طريقة اللعب',
      errCodeShort: 'الكود ناقص',
      errNameNeeded: 'اكتب اسمك الأول',
      errWrongRoom: 'الكود غلط — الروم الحالي {code}',
      roomCode: 'كود الروم',
      tellFriends: 'قول الكود لصحابك',
      modeLabel: 'الوضع',
      ready: 'جاهز؟',
      notReady: 'مش جاهز',
      start: 'ابدأ',
      startCount: 'ابدأ ({n})',
      emptySlot: 'مكان فاضي',
      readyPill: 'جاهز',
      roundLabel: 'جولة {a}/{b}',
      actBomb: 'قنبلة',
      actShoot: 'اطلق',
      actShove: 'دفع',
      actTask: 'مهمة',
      actReport: 'بلّغ',
      actCheat: 'غشّ',
      objImposter: 'مندس',
      objTasks: 'مهام {a}/{b}',
      objCaught: 'مسكت {n}',
      objPaper: 'ورقتك {a}/{b}',
      objAmmo: 'معاك طلقة',
      objNoAmmo: 'مفيش رصاص',
      roundEndTitle: 'انتهت الجولة',
      wonBy: 'كسب: {names}',
      nobodyWon: 'محدش كسب',
      matchEndTitle: 'انتهت اللعبة',
      matchWinner: '{name} كسب بـ {score} نقطة',
      voteTitle: 'تصويت · {n}',
      voteQuestion: 'مين المندس في رأيك؟',
      skip: 'تخطي',
      voteResultTitle: 'النتيجة',
      nobodyEjected: 'محدش اتطرد',
      wasImposter: '{name} — كان المندس!',
      notImposter: '{name} — مش مندس',
      youAreImposter: 'انت المندس! امسك حد لوحدك',
      youAreCrew: 'انت طالب — خلّص المهام',
      youAreInvigilator: 'انت المراقب — امسك الغشاشين',
      youAreStudent: 'انت طالب — خد إجابات من صحابك',
      disconnected: 'انقطع الاتصال… بحاول أرجع',
      youDied: 'خرجت! استنى الجولة الجاية',
      helpTitle: 'طريقة اللعب',
      back: 'رجوع',
      controlsTitle: 'التحكم',
      joystickLine: 'الجويستيك (تحت على الشمال): حرّك شخصيتك في أي اتجاه.',
      buttonLine: 'الزر الكبير (تحت على اليمين): الفعل الوحيد في اللعبة، وبيتغير حسب الوضع — كل وضع مكتوب تحته الزر بيعمل إيه.',
      laptopLine: 'على اللابتوب: الأسهم أو W A S D للحركة، ومسافة للزر.',
      beforeTitle: 'قبل ما تبدأ',
      beforeLine1: 'المضيف بيختار الوضع ويضغط ابدأ. لازم يكون في الروم لاعبين على الأقل.',
      beforeLine2: 'لو فيه بروجيكتور أو شاشة كبيرة، افتحوا شاشة العرض عشان الكل يشوف الملعب، والموبايلات تبقى أزرار تحكم.',
      modesTitle: 'الأوضاع الخمسة',
      language: 'اللغة',
      sound: 'الصوت',
      phaseLobby: 'في الانتظار',
      phaseCountdown: 'الاستعداد',
      phasePlaying: 'اللعب شغال',
      phaseRoundEnd: 'انتهت الجولة',
      phaseMatchEnd: 'انتهت اللعبة',
      openOnPhone: 'افتح اللينك على موبايلك واكتب الكود',
      waitingPlayers: 'مستنيين باقي الشلة… ({n})',
      scanOrType: 'امسح الكود أو اكتب',
      scoreTitle: 'النتيجة',
      modeTitle: 'الوضع',
      hintJoin: 'الطلبة يفتحوا اللينك، يكتبوا الكود واسمهم، وبعدين اضغط ابدأ.',
      hintMode: 'الوضع: {label}',
      hintSeconds: 'الوضع: {label} — {n} ثانية',
      hintTasks: 'الوضع: {label} — {n} ثانية · المهام {a}/{b}',
      hintCaught: 'الوضع: {label} — {n} ثانية · مسك {a}',
      hintTeams: 'الوضع: {label} — {n} ثانية · {a} - {b}',
      newRoundSoon: 'جولة جديدة بعد شوية…',
      meetingTitle: 'تصويت',
      meetingCount: '{n} صوتوا · باقي {t} ثانية',
      voteFromPhones: 'صوّتوا من موبايلاتكم',
      tallyTitle: 'النتيجة',
      tallyNone: 'محدش',
      tallyNoOne: 'التصويت اتفشكل',
      points: '{n} نقطة',
      nobodyIn: 'لسه محدش دخل.',
      noOne: 'محدش'
    },
    modes: [
      { name: 'قنابل', goal: 'متاهة فيها صناديق. حط قنابل، فجّرها، وخد بالك من نفسك. آخر واحد واقف يكسب.', act: 'الزر: تحط قنبلة' },
      { name: 'طلقة واحدة', goal: 'مع كل واحد طلقة واحدة بس. اضرب بيها، وبعدين ارجع خدها من الأرض. أول واحد يضرب صح يكسب.', act: 'الزر: تطلق' },
      { name: 'العلم', goal: 'فريقين. اسرق علم التاني وارجع بيه لقاعدتك. اللي يوصل ٣ مرات يكسب.', act: 'الزر: تدفع اللي قدامك وتوقّعه' },
      { name: 'المندس', goal: 'واحد فيكم مندس ومخفي. الباقي بيعملوا مهام. لو لقيت جثة، قراها وابدأ تصويت.', act: 'الزر: مهمة، أو تبليغ عن جثة' },
      { name: 'المراقب', goal: 'امتحان. واحد مراقب والباقي بياخدوا إجابات من بعض. اللي يخلّص ورقته يكسب، والمراقب بيمسك الغشاشين.', act: 'الزر: الطالب يغشّ، والمراقب يبلّغ' }
    ]
  };

  var EN = {
    dir: 'ltr',
    t: {
      tagline: 'Five games in one break',
      modeParty: 'Five games',
      nameLabel: 'Your name',
      namePlaceholder: 'Type your name',
      codeLabel: 'Room code (4 letters or digits, shown on the big screen)',
      codePlaceholder: '----',
      playBtn: "Let's play",
      howToPlay: 'How to play',
      errCodeShort: 'The code is too short',
      errNameNeeded: 'Type your name first',
      errWrongRoom: 'Wrong code — the current room is {code}',
      roomCode: 'Room code',
      tellFriends: 'Share the code with your friends',
      modeLabel: 'Mode',
      ready: 'Ready?',
      notReady: 'Not ready',
      start: 'Start',
      startCount: 'Start ({n})',
      emptySlot: 'Empty slot',
      readyPill: 'Ready',
      roundLabel: 'Round {a}/{b}',
      actBomb: 'Bomb',
      actShoot: 'Shoot',
      actShove: 'Shove',
      actTask: 'Task',
      actReport: 'Report',
      actCheat: 'Cheat',
      objImposter: 'Imposter',
      objTasks: 'Tasks {a}/{b}',
      objCaught: 'Caught {n}',
      objPaper: 'Paper {a}/{b}',
      objAmmo: 'One bullet',
      objNoAmmo: 'No bullet',
      roundEndTitle: 'Round over',
      wonBy: 'Winner: {names}',
      nobodyWon: 'No winner',
      matchEndTitle: 'Game over',
      matchWinner: '{name} wins with {score} points',
      voteTitle: 'Vote · {n}',
      voteQuestion: 'Who is the imposter?',
      skip: 'Skip',
      voteResultTitle: 'Result',
      nobodyEjected: 'Nobody was ejected',
      wasImposter: '{name} — was the imposter!',
      notImposter: '{name} — not the imposter',
      youAreImposter: 'You are the imposter! Take someone alone',
      youAreCrew: 'You are crew — finish the tasks',
      youAreInvigilator: 'You are the invigilator — catch the cheaters',
      youAreStudent: 'You are a student — get answers from classmates',
      disconnected: 'Connection lost… reconnecting',
      youDied: 'You are out! Wait for the next round',
      helpTitle: 'How to play',
      back: 'Back',
      controlsTitle: 'Controls',
      joystickLine: 'The joystick (bottom left): move your character in any direction.',
      buttonLine: 'The big button (bottom right): the only action in the game, and it changes with the mode — every mode below says what it does.',
      laptopLine: 'On a laptop: arrow keys or W A S D to move, space for the button.',
      beforeTitle: 'Before you start',
      beforeLine1: 'The host picks the mode and presses Start. The room needs at least two players.',
      beforeLine2: 'If there is a projector or a big screen, open the display page so everyone sees the arena and the phones stay as controllers.',
      modesTitle: 'The five modes',
      language: 'Language',
      sound: 'Sound',
      phaseLobby: 'Waiting',
      phaseCountdown: 'Getting ready',
      phasePlaying: 'Playing',
      phaseRoundEnd: 'Round over',
      phaseMatchEnd: 'Game over',
      openOnPhone: 'Open the link on your phone and type the code',
      waitingPlayers: 'Waiting for the rest of the group… ({n})',
      scanOrType: 'Scan the code or type it',
      scoreTitle: 'Score',
      modeTitle: 'Mode',
      hintJoin: 'Students open the link, type the code and their name, then press Start.',
      hintMode: 'Mode: {label}',
      hintSeconds: 'Mode: {label} — {n}s',
      hintTasks: 'Mode: {label} — {n}s · Tasks {a}/{b}',
      hintCaught: 'Mode: {label} — {n}s · Caught {a}',
      hintTeams: 'Mode: {label} — {n}s · {a} - {b}',
      newRoundSoon: 'A new round starts shortly…',
      meetingTitle: 'Vote',
      meetingCount: '{n} voted · {t}s left',
      voteFromPhones: 'Vote from your phones',
      tallyTitle: 'Result',
      tallyNone: 'Nobody',
      tallyNoOne: 'The vote was tied',
      points: '{n} points',
      nobodyIn: 'Nobody has joined yet.',
      noOne: 'Nobody'
    },
    modes: [
      { name: 'Bombs', goal: 'A maze full of crates. Plant bombs, blow them up and mind yourself. Last player standing wins.', act: 'Button: plant a bomb' },
      { name: 'One bullet', goal: 'Everyone has a single bullet. Shoot it, then walk back and pick it up. First clean hit wins.', act: 'Button: shoot' },
      { name: 'Capture the flag', goal: 'Two teams. Steal the other flag and carry it home. First to three captures wins.', act: 'Button: shove the player in front of you' },
      { name: 'The imposter', goal: 'One of you is a hidden imposter. Everyone else does tasks. Find a body, report it and start a vote.', act: 'Button: do a task, or report a body' },
      { name: 'The invigilator', goal: 'An exam. One invigilator, everyone else passes answers around. Finish your paper to win; the invigilator catches cheaters.', act: 'Button: cheat as a student, report as the invigilator' }
    ]
  };

  var S = { ar: AR, en: EN };
  var lang = 'ar';
  try { lang = localStorage.getItem('fasel_lang') || 'ar'; } catch (e) {}
  if (!S[lang]) lang = 'ar';

  function T(key, vars) {
    var table = S[lang].t;
    var s = table[key];
    if (s == null) s = AR.t[key];
    if (s == null) return key;
    if (vars) for (var k in vars) s = s.split('{' + k + '}').join(vars[k]);
    return s;
  }

  function apply() {
    var root = document.documentElement;
    root.lang = lang;
    root.dir = S[lang].dir;
    document.body.classList.toggle('en', lang === 'en');
    var nodes = document.querySelectorAll('[data-i18n]');
    for (var i = 0; i < nodes.length; i++) nodes[i].textContent = T(nodes[i].getAttribute('data-i18n'));
    var ph = document.querySelectorAll('[data-i18n-ph]');
    for (var j = 0; j < ph.length; j++) ph[j].setAttribute('placeholder', T(ph[j].getAttribute('data-i18n-ph')));
    var ar = document.querySelectorAll('[data-i18n-aria]');
    for (var k = 0; k < ar.length; k++) ar[k].setAttribute('aria-label', T(ar[k].getAttribute('data-i18n-aria')));
    var toggles = document.querySelectorAll('[data-lang-toggle]');
    for (var m = 0; m < toggles.length; m++) toggles[m].textContent = lang === 'ar' ? 'EN' : 'عربي';
  }

  function set(l) {
    if (!S[l] || l === lang) return;
    lang = l;
    try { localStorage.setItem('fasel_lang', l); } catch (e) {}
    apply();
    if (typeof g.onLangChange === 'function') g.onLangChange();
  }

  g.I18N = {
    T: T,
    set: set,
    apply: apply,
    modes: function () { return S[lang].modes; },
    get lang() { return lang; },
    dir: function () { return S[lang].dir; }
  };
  g.T = T;
})(window);
