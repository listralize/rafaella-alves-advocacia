(function () {
  var WA = '556284773038';
  var QUIZ = 'quiz';
  var TEMAS = {
    reparadora: 1,
    medicamento: 1,
    tratamento: 1,
    descredenciamento: 1,
    prazo: 1,
    reajuste: 1
  };
  var TEMA_STEP = {
    cirurgia: 'reparadora',
    medicamento: 'medicamento',
    rol: 'tratamento',
    continuo: 'descredenciamento',
    espera: 'prazo',
    justificativa: 'reajuste'
  };
  var TEMA_LABEL = {
    cirurgia: 'Cirurgia indicada',
    medicamento: 'Tipo de medicamento',
    rol: 'Fora do rol da ANS',
    continuo: 'Tratamento contínuo com o prestador',
    espera: 'Tempo de espera',
    justificativa: 'Justificativa do reajuste'
  };
  var MSG = {
    reparadora: 'Quero entender meu direito à cirurgia reparadora.',
    medicamento: 'Quero entender meu direito sobre a negativa de medicamento do meu plano.',
    tratamento: 'Quero entender meu direito sobre a negativa de tratamento, exame ou cirurgia do meu plano.',
    descredenciamento: 'Quero entender meu direito sobre a continuidade do tratamento após o descredenciamento do prestador.',
    prazo: 'Quero entender meu direito sobre a demora do plano para autorizar o atendimento.',
    reajuste: 'Quero entender meu direito sobre o reajuste do meu plano coletivo por adesão.'
  };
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
      if (TEMA_STEP[k] && vals.area !== TEMA_STEP[k]) return false;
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

  function temaStepKey(area) {
    for (var k in TEMA_STEP) {
      if (Object.prototype.hasOwnProperty.call(TEMA_STEP, k) && TEMA_STEP[k] === area) return k;
    }
    return '';
  }

  function clearThemeAnswers() {
    Object.keys(TEMA_STEP).forEach(function (k) {
      delete ans[k];
      delete vals[k];
    });
  }

  steps.forEach(function (s) {
    [].forEach.call(s.querySelectorAll('.opt'), function (b) {
      b.addEventListener('click', function () {
        [].forEach.call(s.querySelectorAll('.opt'), function (x) { x.classList.remove('sel'); });
        b.classList.add('sel');
        ans[s.dataset.k] = b.textContent.trim();
        vals[s.dataset.k] = b.getAttribute('data-v') || '';
        if (s.dataset.k === 'area') clearThemeAnswers();
        if (s.dataset.k === 'plano' && vals.plano === 'nao') {
          delete ans.operadora;
          delete vals.operadora;
        }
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

    var tema = vals.area && TEMAS[vals.area] ? vals.area : '';
    var temaKey = temaStepKey(tema);
    var L = [
      'Olá! Meu nome é ' + nome + '.',
      MSG[tema] || 'Quero entender meu direito à saúde diante do meu plano.',
      '',
      'Resumo das minhas respostas no quiz:',
      '• Situação: ' + (ans.area || '-'),
      '• Plano de saúde: ' + (ans.plano || '-') + (ans.operadora && vals.plano === 'sim' ? ' (' + ans.operadora + ')' : '')
    ];
    if (temaKey) L.push('• ' + TEMA_LABEL[temaKey] + ': ' + (ans[temaKey] || '-'));
    L.push('• Resposta do plano: ' + (ans.negativa || '-'));
    if (cid) L.push('• Cidade/UF: ' + cid);
    L.push('• WhatsApp: ' + formatPhone(fone));
    var leadParams = { content_name: 'quiz', content_category: tema ? 'lead_' + tema : 'lead_saude' };
    var lead = { form: 'quiz', nome: nome, fone: fone, cidade: cid, respostas: ans };
    var href = 'https://wa.me/' + WA + '?text=' + encodeURIComponent(L.join('\n'));
    if (window.RATrack && typeof RATrack.leadAndGo === 'function') {
      RATrack.leadAndGo(leadParams, href, lead);
    } else {
      if (window.fbq) { try { fbq('track', 'Lead'); } catch (x) {} }
      setTimeout(function () { location.href = href; }, 300);
    }
  });

  var temaQs = '';
  try { temaQs = new URLSearchParams(location.search).get('tema') || ''; } catch (e) {}
  if (TEMAS[temaQs]) {
    var areaStep = f.querySelector('.step[data-k="area"]');
    var preset = areaStep && areaStep.querySelector('.opt[data-v="' + temaQs + '"]');
    if (preset) {
      preset.classList.add('sel');
      ans.area = preset.textContent.trim();
      vals.area = temaQs;
    }
  }

  if (window.RATrack) RATrack.quizStart(QUIZ);
  show(vals.area ? 1 : 0);
})();
