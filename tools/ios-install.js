/* فاصل — iOS "add to home screen" hint.
   iPhone and iPad players cannot install an APK, so the only way to get an icon
   is Safari's Add to Home Screen. This shows the steps once, in the page's
   language, only on iOS, only when the game is not already installed, and only
   on the join screen so it never sits over the game or its controls. */
(function () {
  'use strict';

  var KEY = 'fasel_ios_hint_dismissed';
  var STR = {
    ar: {
      title: 'خلّي فاصل على شاشتك الرئيسية',
      sub: 'بتفتح زي التطبيق، من غير متصفح',
      steps: [
        'افتح من <b>Safari</b>',
        'زرار المشاركة',
        '«إضافة إلى الشاشة الرئيسية»',
        'دوس «إضافة»'
      ],
      close: 'إغلاق'
    },
    en: {
      title: 'Keep FASL on your home screen',
      sub: 'It opens like an app, with no browser',
      steps: [
        'Open in <b>Safari</b>',
        'Tap Share',
        '“Add to Home Screen”',
        'Tap “Add”'
      ],
      close: 'Close'
    }
  };

  var ua = navigator.userAgent || '';
  var isIOS = /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (!isIOS) return;

  var installed = (window.navigator.standalone === true) ||
    (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches);
  if (installed) return;

  try {
    if (localStorage.getItem(KEY) === '1') return;
  } catch (e) { }

  var el = null;
  var lang = 'ar';

  function currentLang() {
    if (window.I18N && window.I18N.lang) return window.I18N.lang === 'en' ? 'en' : 'ar';
    var l = (document.documentElement.getAttribute('lang') || 'ar').toLowerCase();
    return l.indexOf('en') === 0 ? 'en' : 'ar';
  }

  function shareIcon() {
    return '<svg viewBox="0 0 24 24" aria-hidden="true">' +
      '<path d="M12 15V3" /><path d="M8 7l4-4 4 4" />' +
      '<path d="M5 12v7a2 2 0 002 2h10a2 2 0 002-2v-7" /></svg>';
  }

  function render() {
    lang = currentLang();
    var t = STR[lang];
    var dir = lang === 'ar' ? 'rtl' : 'ltr';
    var steps = '';
    for (var i = 0; i < t.steps.length; i++) {
      var label = t.steps[i];
      if (i === 1) label = label + ' ' + shareIcon();
      steps += '<li><span class="fh-n">' + (i + 1) + '</span><span>' + label + '</span></li>';
    }
    el.setAttribute('dir', dir);
    el.innerHTML =
      '<div class="fh-card">' +
      '<button class="fh-x" type="button" aria-label="' + t.close + '">' +
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>' +
      '</button>' +
      '<div class="fh-title">' + t.title + '</div>' +
      '<div class="fh-sub">' + t.sub + '</div>' +
      '<ol class="fh-steps">' + steps + '</ol>' +
      '</div>';
    el.querySelector('.fh-x').addEventListener('click', dismiss);
  }

  function dismiss() {
    try { localStorage.setItem(KEY, '1'); } catch (e) { }
    if (el && el.parentNode) el.parentNode.removeChild(el);
    el = null;
  }

  function style() {
    var css =
      '#fasel-ios-hint{display:block;width:100%;z-index:60}' +
      '#fasel-ios-hint.fh-fixed{position:fixed;left:0;right:0;bottom:calc(10px + env(safe-area-inset-bottom));' +
      'padding:0 12px}' +
      '#fasel-ios-hint .fh-card{pointer-events:auto;position:relative;width:100%;' +
      'background:linear-gradient(180deg,#241847,#1a1233);border:1px solid #4a3580;border-radius:16px;' +
      'padding:9px 12px 9px;box-shadow:0 14px 34px rgba(0,0,0,.55);' +
      'font-family:"Cairo","Segoe UI",Tahoma,sans-serif;color:#f7f3ff}' +
      '#fasel-ios-hint .fh-x{position:absolute;top:6px;inset-inline-end:6px;width:30px;height:30px;' +
      'display:flex;align-items:center;justify-content:center;background:transparent;border:0;' +
      'color:#a99bd0;padding:0;cursor:pointer}' +
      '#fasel-ios-hint .fh-x svg{width:15px;height:15px;fill:none;stroke:currentColor;stroke-width:2.4;stroke-linecap:round}' +
      '#fasel-ios-hint .fh-title{font-weight:800;font-size:15px;line-height:1.3;margin:0 26px 3px 0}' +
      '#fasel-ios-hint[dir=ltr] .fh-title{margin:0 0 3px 26px}' +
      '#fasel-ios-hint .fh-sub{font-size:12px;color:#a99bd0;margin:0 26px 6px 0;line-height:1.4}' +
      '#fasel-ios-hint[dir=ltr] .fh-sub{margin:0 0 6px 26px}' +
      '#s-join .join{overflow-y:auto}' +
      '#fasel-ios-hint .fh-steps{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:1fr 1fr;gap:6px}' +
      '#fasel-ios-hint .fh-steps li{display:flex;align-items:center;gap:6px;font-size:11.5px;line-height:1.3;' +
      'background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.07);border-radius:10px;padding:5px 8px}' +
      '#fasel-ios-hint .fh-n{display:inline-flex;align-items:center;justify-content:center;flex:none;' +
      'width:16px;height:16px;border-radius:50%;background:#ff3d7f;color:#fff;font-size:10px;font-weight:800}' +
      '#fasel-ios-hint .fh-steps svg{width:13px;height:13px;fill:none;stroke:#2ee6c5;stroke-width:2.2;' +
      'stroke-linecap:round;stroke-linejoin:round;vertical-align:-2px}' +
      '#fasel-ios-hint b{color:#ffc93c}';
    var s = document.createElement('style');
    s.id = 'fasel-ios-hint-style';
    s.appendChild(document.createTextNode(css));
    document.head.appendChild(s);
  }

  function start() {
    if (!document.body) { setTimeout(start, 200); return; }
    style();
    el = document.createElement('div');
    el.id = 'fasel-ios-hint';
    var join = document.querySelector('#s-join .join');
    if (join) {
      join.insertBefore(el, join.firstChild);
    } else {
      el.className = 'fh-fixed';
      document.body.appendChild(el);
    }
    render();

    // the page's language toggle rewrites <html lang>; follow it without
    // touching the game's own onLangChange hook
    try {
      var obs = new MutationObserver(function () {
        if (currentLang() !== lang) render();
      });
      obs.observe(document.documentElement, { attributes: true, attributeFilter: ['lang', 'dir'] });
    } catch (e) { }

  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
})();
