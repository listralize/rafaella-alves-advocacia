(function (window, document) {
  var ATTR_KEY = 'ra_attr';
  var ATTR_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'fbclid', 'gclid'];
  var started = {};

  function uuid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
      var r = (Math.random() * 16) | 0;
      return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
    });
  }

  function readCookie(name) {
    var m = document.cookie.match(new RegExp('(?:^|; )' + name.replace(/[.$?*|{}()[\]\\/+^]/g, '\\$&') + '=([^;]*)'));
    return m ? decodeURIComponent(m[1]) : '';
  }

  function writeCookie(name, value, days) {
    var maxAge = (days || 90) * 24 * 60 * 60;
    document.cookie = name + '=' + encodeURIComponent(value) + '; path=/; max-age=' + maxAge + '; SameSite=Lax';
  }

  function loadAttr() {
    var stored = {};
    try { stored = JSON.parse(sessionStorage.getItem(ATTR_KEY) || '{}'); } catch (e) {}
    return stored && typeof stored === 'object' ? stored : {};
  }

  function persistAttribution() {
    var qs = new URLSearchParams(location.search);
    var stored = loadAttr();
    ATTR_KEYS.forEach(function (k) {
      var v = qs.get(k);
      if (v) stored[k] = v;
    });
    try { sessionStorage.setItem(ATTR_KEY, JSON.stringify(stored)); } catch (e) {}
    // Create _fbc from fbclid when missing; never overwrite an existing _fbc/_fbp cookie
    if (stored.fbclid && !readCookie('_fbc')) {
      writeCookie('_fbc', 'fb.1.' + Date.now() + '.' + stored.fbclid, 90);
    }
    return stored;
  }

  function track(event, params, isCustom) {
    var eventID = uuid();
    var payload = params || {};
    try {
      if (window.fbq) {
        if (isCustom) fbq('trackCustom', event, payload, { eventID: eventID });
        else fbq('track', event, payload, { eventID: eventID });
      }
    } catch (e) {}
    return eventID;
  }

  function waHref(href) {
    try {
      var h = new URL(href, location.href).hostname;
      return h === 'wa.me' || h === 'api.whatsapp.com' || h === 'web.whatsapp.com' || h === 'whatsapp.com';
    } catch (e) {
      return /wa\.me|whatsapp\.com/i.test(href || '');
    }
  }

  function contentName(el, fallback) {
    return el.getAttribute('data-event-name') || el.getAttribute('aria-label') || fallback;
  }

  function openAfterTrack(href) {
    window.setTimeout(function () { location.href = href; }, 250);
  }

  var CUSTOM_EVENT_PARAMS = {
    WhatsAppFloatClick: { content_name: 'botao_flutuante_whatsapp', content_category: 'whatsapp_intencao', destino: 'formulario' }
  };

  function bindCustomEvents() {
    var lastFired = {};
    document.addEventListener('click', function (e) {
      var el = e.target.closest && e.target.closest('[data-track-event]');
      if (!el) return;
      var name = el.getAttribute('data-track-event');
      if (!name) return;
      var now = Date.now();
      if (lastFired[name] && now - lastFired[name] < 2000) return;
      lastFired[name] = now;
      var params = CUSTOM_EVENT_PARAMS[name] || { content_name: contentName(el, name) };
      track(name, params, true);
    });
  }

  function bindClicks() {
    document.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a[href]');
      if (!a || e.defaultPrevented) return;
      var href = a.getAttribute('href') || '';
      var isWa = waHref(href);
      var isTel = /^tel:/i.test(href);
      if (!isWa && !isTel) return;
      var evName = isWa ? 'whatsapp' : 'telefone';
      var category = evName;
      track('Contact', { content_name: contentName(a, evName), content_category: category });
      // New tab: fire and let the browser open it (setTimeout+window.open is often blocked)
      var newTab = a.target === '_blank' || e.metaKey || e.ctrlKey || e.shiftKey || e.button === 1;
      if (newTab) return;
      e.preventDefault();
      openAfterTrack(a.href);
    });
  }

  function observeViewContent() {
    var nodes = document.querySelectorAll('[data-view-content]');
    if (!nodes.length) {
      var fired = false;
      window.addEventListener('scroll', function () {
        if (fired) return;
        var doc = document.documentElement;
        var total = doc.scrollHeight - doc.clientHeight;
        if (total > 200 && (doc.scrollTop || document.body.scrollTop) / total >= 0.5) {
          fired = true;
          track('ViewContent', { content_name: 'scroll_50', content_category: 'pagina' });
        }
      }, { passive: true });
      return;
    }
    if (!('IntersectionObserver' in window)) return;
    var seen = {};
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        var name = entry.target.getAttribute('data-view-content');
        if (!name || seen[name]) return;
        seen[name] = true;
        track('ViewContent', { content_name: name, content_category: 'secao' });
        io.unobserve(entry.target);
      });
    }, { threshold: 0.4 });
    nodes.forEach(function (n) { io.observe(n); });
  }

  function attributionLines() {
    var a = loadAttr();
    var parts = [];
    var origem = [];
    ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'].forEach(function (k) {
      if (a[k]) origem.push(a[k]);
    });
    if (origem.length) parts.push('(origem: ' + origem.join(' / ') + ')');
    if (a.fbclid) parts.push('(fbclid: ' + a.fbclid + ')');
    if (a.gclid) parts.push('(gclid: ' + a.gclid + ')');
    return parts;
  }

  function quizStart(name) {
    if (started[name]) return;
    started[name] = true;
    track('QuizStart', { content_name: name, step: 1 }, true);
  }

  function quizStep(name, step, stepName) {
    track('QuizStep', { content_name: name, step: step, step_name: stepName || '' }, true);
  }

  persistAttribution();
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () {
      bindClicks();
      bindCustomEvents();
      observeViewContent();
    });
  } else {
    bindClicks();
    bindCustomEvents();
    observeViewContent();
  }

  window.RATrack = {
    uuid: uuid,
    track: track,
    quizStart: quizStart,
    quizStep: quizStep,
    lead: function (params) { return track('Lead', params || { content_name: 'lead' }); },
    attributionLines: attributionLines,
    persistAttribution: persistAttribution,
    loadAttr: loadAttr
  };
})(window, document);
