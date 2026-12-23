/* Ana ekrana ekleme: service worker kaydı, Android düğmesi, iOS yönlendirme kartı */
(() => {
  'use strict';
  const KEY = 'kampus-pwa-kapatildi';
  const WAIT_DAYS = 7;       // kart kapatılınca kaç gün gösterilmesin
  const IOS_DELAY = 2500;    // iOS kartı sayfa açıldıktan ne kadar sonra çıksın (ms)

  // Başka bir sayfanın içine gömülüyse (örneğin claude.ai önizlemesi) hiçbir şey yapma
  if (window.top !== window.self) return;

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' })
        .catch((err) => console.warn('Service worker kaydedilemedi:', err));
    });
  }

  // Ana ekrandan açıldıysa kartı hiç gösterme
  const standalone = () => navigator.standalone === true
    || ['standalone', 'fullscreen', 'minimal-ui'].some((m) => matchMedia(`(display-mode: ${m})`).matches);
  if (standalone()) return;

  const ua = navigator.userAgent;
  // iPadOS kendini Mac olarak tanıtır, dokunmatik ekrandan ayırt edilir
  const isIOS = /iphone|ipad|ipod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isAndroid = /android/i.test(ua);
  // Uygulama içi tarayıcılarda ana ekrana ekleme bulunmaz
  const isInApp = /instagram|fban|fbav|line\/|tiktok|musical_ly|twitter|snapchat|linkedinapp/i.test(ua);

  const dismissed = () => {
    try { return Date.now() - Number(localStorage.getItem(KEY) || 0) < WAIT_DAYS * 864e5; } catch { return false; }
  };
  const remember = () => { try { localStorage.setItem(KEY, String(Date.now())); } catch { /* özel sekme */ } };

  let card = null;
  let installEvent = null;
  const close = () => { card?.remove(); card = null; };

  const CSS = `
  .pwa{position:fixed;z-index:50;left:12px;right:12px;bottom:calc(92px + env(safe-area-inset-bottom));max-width:440px;margin:auto;padding:16px;border-radius:22px;background:light-dark(#fff,#1a1d24);color:light-dark(#16181d,#f1f2f5);box-shadow:0 0 0 1px light-dark(#1418241a,#ffffff1f),0 20px 44px -12px #0009;font:16px/1.4 Onest,system-ui,sans-serif;animation:pwa .3s ease-out}
  @keyframes pwa{from{transform:translateY(24px);opacity:0}}
  .pwa header{display:flex;gap:12px;align-items:center;padding-right:40px}
  .pwa header img{width:52px;height:52px;border-radius:13px;flex:none}
  .pwa b{display:block;font-weight:600}.pwa p{margin:2px 0 0;font-size:14px;color:light-dark(#5a606c,#a7adb9)}
  .pwa .x{position:absolute;top:6px;right:6px;width:44px;height:44px;border-radius:50%;text-align:center;font-size:24px;line-height:1}
  .pwa .go{width:100%;min-height:48px;margin-top:14px;border-radius:14px;text-align:center;font-weight:600;background:#34488f;color:#fff}
  .pwa ol{list-style:none;margin:14px 0 0;padding:0;display:grid;gap:10px;font-size:15px}
  .pwa li{display:grid;grid-template-columns:34px 1fr;gap:10px;align-items:center}
  .pwa li svg{width:34px;height:34px;padding:7px;border-radius:10px;background:light-dark(#eceff8,#2a3044);color:light-dark(#34488f,#b7c3ee)}`;

  const svg = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const SHARE = svg('<path d="M12 15V3M8 7l4-4 4 4M7 11H5v10h14V11h-2"/>');
  const PLUS = svg('<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M12 8v8M8 12h8"/>');
  const CHECK = svg('<path d="M5 12.500l4.500 4.500L19 7.500"/>');

  function show(title, text, body) {
    if (card || dismissed() || standalone()) return;
    if (!document.getElementById('pwa-css')) {
      const style = document.createElement('style');
      style.id = 'pwa-css';
      style.textContent = CSS;
      document.head.append(style);
    }
    card = document.createElement('section');
    card.className = 'pwa';
    card.setAttribute('aria-label', title);
    card.innerHTML = `<button class="x" type="button" aria-label="Kapat">×</button>
      <header><img src="icon-192.png" alt=""><div><b>${title}</b><p>${text}</p></div></header>${body}`;
    card.querySelector('.x').addEventListener('click', () => { remember(); close(); });
    document.body.append(card);
  }

  // Android / Chrome: tarayıcının kurulum olayını yakala, kendi düğmemizle aç
  window.addEventListener('beforeinstallprompt', (event) => {
    if (!isAndroid) return; // bilgisayarda tarayıcının kendi kurulum simgesi kalsın
    event.preventDefault();
    installEvent = event;
    show('Uygulama gibi kullan', 'Telefonunun ana ekranından tek dokunuşla aç.',
      '<button class="go" type="button">Ana Ekrana Ekle</button>');
    card?.querySelector('.go')?.addEventListener('click', async () => {
      const prompt = installEvent;
      installEvent = null;     // olay yalnızca bir kez kullanılabilir
      close();
      if (!prompt) return;
      await prompt.prompt();
      const { outcome } = await prompt.userChoice;
      if (outcome === 'dismissed') remember();
    });
  });
  window.addEventListener('appinstalled', close);

  // iOS: kurulum API'si yok, adımları göster
  if (isIOS) {
    setTimeout(() => {
      if (isInApp) {
        show('Önce Safari ile aç', 'Bu sayfa başka bir uygulamanın içinde açıldı. Ana ekrana eklemek için bağlantıyı Safari ile aç.', '');
        return;
      }
      show('Ana ekranına ekle', 'Uygulama gibi tam ekran açılsın.', `<ol>
        <li>${SHARE}<span><strong>Paylaş</strong> simgesine dokun. Görünmüyorsa önce <strong>•••</strong> menüsünü aç.</span></li>
        <li>${PLUS}<span><strong>Ana Ekrana Ekle</strong> seçeneğini bul.</span></li>
        <li>${CHECK}<span>Sağ üstteki <strong>Ekle</strong> düğmesine dokun.</span></li></ol>`);
    }, IOS_DELAY);
  }
})();
