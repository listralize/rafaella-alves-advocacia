(function () {
  var WA = '556284773038';
  var QUIZ = 'quiz';
  var f = document.getElementById('f');
  if (!f) return;

  var steps = [].slice.call(f.querySelectorAll('.step'));
  var bar = document.getElementById('bar');
  var back = document.getElementById('back');
  var next = document.getElementById('next');
  var err = document.getElementById('err');
  var i = 0;
  var ans = {};
  var vals = {};
  var submitting = false;

  function visible() {
    return steps.filter(function (s) {
      var k = s.dataset.k;
      if (k === 'operadora' && vals.plano === 'nao') return false;
      if (vals.area === 'outro' && (k === 'caso' || k === 'cirurgia' || k === 'laudo' || k === 'psicologo')) return false;
      return true;
    });
  }

  function fireStep(index) {
    var s = visible()[index];
    if (!s || !window.RATrack) return;
    RATrack.quizStep(QUIZ, index + 1, s.dataset.k);
  }

  function show(n) {
    var v = visible();
    i = Math.max(0, Math.min(n, v.length - 1));
    steps.forEach(function (s) { s.classList.remove('on'); });
    var s = v[i];
    s.classList.add('on');
    bar.style.width = Math.round((i + 1) / v.length * 100) + '%';
    back.style.visibility = i ? 'visible' : 'hidden';
    next.style.display = s.hasAttribute('data-input') ? '' : 'none';
    err.textContent = '';
    var inp = s.querySelector('input[type=text],input[type=tel]');
    if (inp && i) setTimeout(function () { inp.focus(); }, 50);
  }

  function digits(v) { return String(v || '').replace(/\D/g, ''); }

  function normalizePhone(v) {
    var d = digits(v);
    if (d.length === 10 || d.length === 11) d = '55' + d;
    return d;
  }

  function formatPhone(d) {
    if (d.length === 13) return '(' + d.slice(2, 4) + ') ' + d.slice(4, 9) + '-' + d.slice(9);
    if (d.length === 12) return '(' + d.slice(2, 4) + ') ' + d.slice(4, 8) + '-' + d.slice(8);
    return d;
  }

  steps.forEach(function (s) {
    [].forEach.call(s.querySelectorAll('.opt'), function (b) {
      b.addEventListener('click', function () {
        [].forEach.call(s.querySelectorAll('.opt'), function (x) { x.classList.remove('sel'); });
        b.classList.add('sel');
        ans[s.dataset.k] = b.textContent.trim();
        vals[s.dataset.k] = b.getAttribute('data-v') || '';
        setTimeout(function () {
          show(i + 1);
          fireStep(i);
        }, 180);
      });
    });
  });

  next.addEventListener('click', function () {
    var s = visible()[i];
    var inp = s.querySelector('input');
    var v = inp.value.trim();
    if (!v) { err.textContent = 'Preencha para continuar.'; return; }
    ans[s.dataset.k] = v;
    show(i + 1);
    fireStep(i);
  });

  back.addEventListener('click', function () { show(i - 1); });

  f.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && e.target.tagName === 'INPUT' && !visible()[i].hasAttribute('data-final')) {
      e.preventDefault();
      next.click();
    }
  });

  f.addEventListener('submit', function (e) {
    e.preventDefault();
    var nome = document.getElementById('nome').value.trim();
    var cid = document.getElementById('cidade').value.trim();
    var fone = normalizePhone(document.getElementById('fone').value);
    if (nome.length < 2) { err.textContent = 'Informe seu nome.'; return; }
    if (!(fone.length === 12 || fone.length === 13)) {
      err.textContent = 'Informe um WhatsApp válido, com DDD.';
      return;
    }
    if (!document.getElementById('lgpd').checked) {
      err.textContent = 'Marque a autorização para enviar suas informações.';
      return;
    }
    if (submitting) return;
    submitting = true;

    var L = [
      'Olá! Meu nome é ' + nome + '.',
      'Quero entender meu direito à cirurgia reparadora.',
      '',
      'Resumo das minhas respostas no quiz:',
      '• Situação: ' + (ans.area || '-'),
      '• Plano de saúde: ' + (ans.plano || '-') + (ans.operadora && vals.plano === 'sim' ? ' (' + ans.operadora + ')' : '')
    ];
    if (vals.area !== 'outro') {
      L.push('• Perda de peso: ' + (ans.caso || '-'));
      L.push('• Cirurgia indicada: ' + (ans.cirurgia || '-'));
    }
    L.push('• Resposta do plano: ' + (ans.negativa || '-'));
    L.push('• Urgência: ' + (ans.urgencia || '-'));
    if (vals.area !== 'outro') {
      L.push('• Laudo do cirurgião: ' + (ans.laudo || '-'));
      L.push('• Acompanhamento psicológico: ' + (ans.psicologo || '-'));
    }
    if (cid) L.push('• Cidade/UF: ' + cid);
    L.push('• WhatsApp: ' + formatPhone(fone));
    var leadParams = {
      content_name: 'quiz',
      content_category: 'lead_cirurgia_reparadora',
      area: vals.area || '',
      plano: vals.plano || '',
      caso: ans.caso || '',
      cirurgia: ans.cirurgia || '',
      negativa: ans.negativa || '',
      urgencia: ans.urgencia || '',
      laudo: ans.laudo || '',
      psicologo: ans.psicologo || '',
      has_city: cid ? 1 : 0
    };
    if (window.RATrack) {
      RATrack.attributionLines().forEach(function (line) { L.push(line); });
    }
    var href = 'https://wa.me/' + WA + '?text=' + encodeURIComponent(L.join('\n'));
    if (window.RATrack && typeof RATrack.leadAndGo === 'function') {
      RATrack.leadAndGo(leadParams, href);
    } else {
      if (window.RATrack && RATrack.lead) RATrack.lead(leadParams);
      else if (window.fbq) {
        try { fbq('track', 'Lead'); } catch (x) {}
      }
      setTimeout(function () { location.href = href; }, 300);
    }
  });

  if (window.RATrack) RATrack.quizStart(QUIZ);
  show(0);
})();
