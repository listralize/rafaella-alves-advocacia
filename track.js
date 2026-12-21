(function (window, document) {
  var ATTR_KEY = 'ra_attr';
  var ATTR_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'fbclid', 'gclid', 'test_event_code'];
  var started = {};
  var PIXEL_WAIT_MS = 1200;
  var SERVER_URL = 'https://qvdjknkfljiubmyofkcj.supabase.co/functions/v1/site-lead';
  var SITE_KEY = 'rafaella';
  var TEST_KEY = 'ra_test_event_code';
  var FALLBACK_WAIT_MS = 300;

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

  // Envia o mesmo evento (mesmo event_id) para o servidor: guarda a atribuição
  // e repassa para a API de Conversões da Meta (deduplicação com o Pixel).
  function serverSend(event, eventID, params, extra) {
    try {
      var a = loadAttr();
      var body = {
        site: SITE_KEY,
        event_name: event,
        event_id: eventID,
        event_source_url: location.href.split('#')[0],
        content_name: (params && params.content_name) || '',
        content_category: (params && params.content_category) || '',
        fbp: readCookie('_fbp'),
        fbc: readCookie('_fbc'),
        attr: a,
        test_event_code: a.test_event_code || ''
      };
      if (extra) for (var k in extra) if (Object.prototype.hasOwnProperty.call(extra, k)) body[k] = extra[k];
      var payload = JSON.stringify(body);
      if (window.fetch) {
        fetch(SERVER_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=UTF-8' }, body: payload, keepalive: true, mode: 'cors' }).catch(function () {});
      } else if (navigator.sendBeacon) {
        navigator.sendBeacon(SERVER_URL, payload);
      }
    } catch (e) {}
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

  function escapeRegExp(value) {
    return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function nowMs() {
    return window.performance && window.performance.now ? window.performance.now() : Date.now();
  }

  function trackSpec(spec) {
    spec.eventID = track(spec.event, spec.params, spec.isCustom);
    if (spec.server) serverSend(spec.event, spec.eventID, spec.params, spec.server === true ? null : spec.server);
    return spec.eventID;
  }

  function trackAndGo(specs, href) {
    if (!specs.length) {
      location.href = href;
      return [];
    }

    var startMark = nowMs();
    var pending = {};
    var remaining = 0;
    var done = false;
    var observer = null;
    var poll = null;
    var timeout = null;

    specs.forEach(function (spec, index) {
      spec.key = spec.event + ':' + index;
      pending[spec.key] = true;
      remaining++;
    });

    function cleanup() {
      if (observer) {
        try { observer.disconnect(); } catch (e) {}
      }
      if (poll) window.clearInterval(poll);
      if (timeout) window.clearTimeout(timeout);
    }

    function go() {
      if (done) return;
      done = true;
      cleanup();
      location.href = href;
    }

    function matchesEvent(entry, spec) {
      var name = entry && entry.name || '';
      if (name.indexOf('facebook.com/tr') === -1) return false;
      if (spec.eventID && name.indexOf(spec.eventID) !== -1) return true;
      if (entry.startTime < startMark - 20) return false;
      return new RegExp('[?&]ev=' + escapeRegExp(spec.event) + '(?:[&#]|$)').test(name);
    }

    function scan(entries) {
      if (done || !entries) return;
      specs.forEach(function (spec) {
        if (!pending[spec.key]) return;
        for (var j = 0; j < entries.length; j++) {
          if (matchesEvent(entries[j], spec)) {
            delete pending[spec.key];
            remaining--;
            break;
          }
        }
      });
      if (!remaining) go();
    }

    if (window.performance && window.performance.getEntriesByType) {
      if ('PerformanceObserver' in window) {
        try {
          observer = new PerformanceObserver(function (list) {
            scan(list.getEntries());
          });
          observer.observe({ entryTypes: ['resource'] });
        } catch (e) {
          observer = null;
        }
      }
      poll = window.setInterval(function () {
        scan(window.performance.getEntriesByType('resource'));
      }, 100);
    }

    timeout = window.setTimeout(go, window.fbq ? PIXEL_WAIT_MS : FALLBACK_WAIT_MS);
    specs.forEach(trackSpec);
    if (window.performance && window.performance.getEntriesByType) {
      scan(window.performance.getEntriesByType('resource'));
    }

    return specs.map(function (spec) { return spec.eventID; });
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
    // O botão flutuante só leva ao questionário (quiz/): não é abertura de WhatsApp.
    BotaoFlutuanteClick: { content_name: 'botao_flutuante_questionario', content_category: 'cta_questionario' }
  };

  var customLastFired = {};

  function shouldFireCustom(name) {
    var now = Date.now();
    if (customLastFired[name] !== undefined && now - customLastFired[name] < 2000) return false;
    customLastFired[name] = now;
    return true;
  }

  function trackCustomThrottled(name, params) {
    if (!shouldFireCustom(name)) return null;
    return track(name, params, true);
  }

  function bindCustomEvents() {
    document.addEventListener('click', function (e) {
      var el = e.target.closest && e.target.closest('[data-track-event]');
      if (!el) return;
      var name = el.getAttribute('data-track-event');
      if (!name) return;
      var base = CUSTOM_EVENT_PARAMS[name] || { content_name: contentName(el, name) };
      var params = {};
      for (var k in base) {
        if (Object.prototype.hasOwnProperty.call(base, k)) params[k] = base[k];
      }
      var position = el.getAttribute('data-track-position');
      if (position) params.position = position;
      trackCustomThrottled(name, params);
    });
  }

  var waNavInFlight = false;

  function bindClicks() {
    document.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a[href]');
      if (!a || e.defaultPrevented) return;
      var href = a.getAttribute('href') || '';
      var isWa = waHref(href);
      var isTel = /^tel:/i.test(href);
      if (!isWa && !isTel) return;
      var evName = isWa ? 'whatsapp' : 'telefone';
      var contactParams = { content_name: contentName(a, evName), content_category: evName };
      // New tab: fire and let the browser open it (setTimeout+window.open is often blocked)
      var newTab = a.target === '_blank' || e.metaKey || e.ctrlKey || e.shiftKey || e.button === 1;

      if (!isWa) {
        track('Contact', contactParams);
        if (newTab) return;
        e.preventDefault();
        openAfterTrack(a.href);
        return;
      }

      if (!newTab) {
        e.preventDefault();
        if (waNavInFlight) return;
        waNavInFlight = true;
      }

      var specs = [];
      // Anchors with their own data-track-event fire WhatsAppClick via bindCustomEvents instead
      if (!a.hasAttribute('data-track-event') && shouldFireCustom('WhatsAppClick')) {
        var waEventName = a.getAttribute('data-event-name') || '';
        specs.push({
          event: 'WhatsAppClick',
          params: {
            content_name: contentName(a, evName),
            content_category: 'whatsapp_intencao',
            position: waEventName.indexOf('rodape') !== -1 ? 'footer' : 'link'
          },
          isCustom: true,
          server: true
        });
      }
      specs.push({ event: 'Contact', params: contactParams, isCustom: false, server: true });

      if (newTab) {
        specs.forEach(trackSpec);
        return;
      }
      trackAndGo(specs, a.href);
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

  // A origem (UTM/fbclid/gclid) NÃO vai mais no texto do WhatsApp: fica salva no
  // servidor (serverSend). Mantido por compatibilidade, sempre vazio.
  function attributionLines() {
    return [];
  }

  function quizStart(name) {
    if (started[name]) return;
    started[name] = true;
    track('QuizStart', { content_name: name, step: 1 }, true);
  }

  function quizStep(name, step, stepName) {
    track('QuizStep', { content_name: name, step: step, step_name: stepName || '' }, true);
  }

  var leadNavInFlight = false;

  // params: só content_name/content_category vão para o Pixel (sem dado de saúde).
  // lead: { form, nome, fone, cidade, respostas } vai só para o servidor.
  function leadAndGo(params, href, lead) {
    if (leadNavInFlight) return false;
    leadNavInFlight = true;
    var p = params || {};
    var pub = { content_name: p.content_name || 'lead', content_category: p.content_category || 'lead' };
    var ids = trackAndGo([
      { event: 'Lead', params: pub, isCustom: false, server: lead || true },
      { event: 'WhatsAppClick', params: { content_name: pub.content_name, content_category: 'whatsapp_envio_formulario', position: 'form' }, isCustom: true, server: true }
    ], href);
    return ids[0] || false;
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
    leadAndGo: leadAndGo,
    attributionLines: attributionLines,
    persistAttribution: persistAttribution,
    loadAttr: loadAttr
  };
})(window, document);
