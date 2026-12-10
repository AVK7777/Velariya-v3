/* VELARIYA — скрипты сайта: меню, анимация появления, форма заявки */
(function () {
  // Мобильное меню
  var burger = document.querySelector('.burger');
  var nav = document.querySelector('.nav');
  if (burger && nav) {
    burger.addEventListener('click', function () {
      var open = nav.classList.toggle('open');
      burger.classList.toggle('open', open);
      burger.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    nav.addEventListener('click', function (e) {
      if (e.target.tagName === 'A') { nav.classList.remove('open'); burger.classList.remove('open'); }
    });
  }

  // Плавное появление блоков
  var items = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
      });
    }, { threshold: 0.12 });
    items.forEach(function (el) { io.observe(el); });
  } else {
    items.forEach(function (el) { el.classList.add('in'); });
  }

  // Форма заявки. Сервера нет: форма собирает сообщение и открывает
  // WhatsApp (если указан номер) или Telegram, куда клиент его отправляет сам.
  var form = document.getElementById('request-form');
  if (!form) return;
  var ok = document.getElementById('form-ok');

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (!form.reportValidity()) return;
    var d = new FormData(form);
    var lines = [
      'Здравствуйте! Хочу записаться на консультацию VELARIYA.',
      'Имя: ' + (d.get('name') || ''),
      'Тема: ' + (d.get('topic') || ''),
      'Как со мной связаться: ' + (d.get('contact') || ''),
      '',
      'Коротко о ситуации:',
      (d.get('story') || '')
    ];
    var text = lines.join('\n');
    var via = (e.submitter && e.submitter.value) || 'telegram';
    var wa = form.dataset.whatsapp;
    var tg = form.dataset.telegram;

    if (via === 'whatsapp' && wa) {
      window.open('https://wa.me/' + wa + '?text=' + encodeURIComponent(text), '_blank');
      ok.textContent = 'Открываем WhatsApp: сообщение уже набрано, осталось нажать «Отправить».';
    } else {
      // Telegram не умеет подставлять текст в личный чат, поэтому копируем его.
      var copy = navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject();
      copy.catch(function () {}).then(function () {
        window.open('https://t.me/' + tg, '_blank');
      });
      ok.textContent = 'Текст заявки скопирован. Открываем Telegram: вставьте сообщение в чат и отправьте.';
    }
    ok.classList.add('show');
  });
})();
