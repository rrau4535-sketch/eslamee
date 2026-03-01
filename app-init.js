/* ══════════════════════════════════════════════════
   app-init.js — الموسوعة الإسلامية
   يُضاف في كل صفحة — يتحكم في:
   • Dark mode موحد
   • شاشة الأذونات أول مرة
   • PWA install prompt
══════════════════════════════════════════════════ */

/* ══ THEME — موحد على كل الصفحات ══ */
(function(){
  const t = localStorage.getItem('appTheme') || 'dark';
  if(t === 'light') document.documentElement.classList.add('light');
  document.documentElement.setAttribute('data-theme', t);
})();

window.AppTheme = {
  get(){ return localStorage.getItem('appTheme') || 'dark'; },
  set(t){
    localStorage.setItem('appTheme', t);
    document.documentElement.classList.toggle('light', t === 'light');
    document.documentElement.setAttribute('data-theme', t);
    document.body?.classList.toggle('light', t === 'light');
    /* بلّغ كل الصفحات المفتوحة */
    window.dispatchEvent(new CustomEvent('themeChange', { detail: t }));
  },
  toggle(){
    this.set(this.get() === 'dark' ? 'light' : 'dark');
  }
};

window.addEventListener('themeChange', e => {
  document.body?.classList.toggle('light', e.detail === 'light');
});

/* ══ PERMISSIONS SCREEN ══ */
window.AppPermissions = {
  KEY: 'permissionsGranted_v1',

  needed(){
    return !localStorage.getItem(this.KEY);
  },

  async requestAll(){
    const results = { location: false, notifications: false };

    /* 1. الموقع */
    try {
      await new Promise((res, rej) => {
        navigator.geolocation.getCurrentPosition(
          p  => { results.location = true; res(p); },
          e  => { res(null); },
          { timeout: 8000 }
        );
      });
    } catch(e) {}

    /* 2. الإشعارات */
    if('Notification' in window){
      try {
        const perm = await Notification.requestPermission();
        results.notifications = perm === 'granted';
      } catch(e) {}
    }

    localStorage.setItem(this.KEY, JSON.stringify(results));
    return results;
  },

  show(onDone){
    /* ابني شاشة الأذونات */
    const overlay = document.createElement('div');
    overlay.id = 'permOverlay';
    overlay.style.cssText = `
      position:fixed;inset:0;z-index:9999;
      background:#060d0a;
      display:flex;flex-direction:column;align-items:center;justify-content:center;
      padding:30px 24px;text-align:center;
      font-family:'Noto Naskh Arabic',serif;
      animation:fadeIn .5s ease;
    `;

    overlay.innerHTML = `
      <style>
        @keyframes fadeIn{from{opacity:0}to{opacity:1}}
        @keyframes iconFloat{0%,100%{transform:translateY(0)}50%{transform:translateY(-8px)}}
        #permOverlay .perm-icon{font-size:4rem;animation:iconFloat 3s ease-in-out infinite;margin-bottom:16px;}
        #permOverlay .perm-title{font-family:'Amiri',serif;font-size:1.8rem;color:#e0bc5a;margin-bottom:8px;}
        #permOverlay .perm-sub{font-size:.9rem;color:#6a6248;line-height:1.8;margin-bottom:28px;max-width:320px;}
        #permOverlay .perm-items{display:flex;flex-direction:column;gap:10px;width:100%;max-width:320px;margin-bottom:28px;}
        #permOverlay .perm-item{
          display:flex;align-items:center;gap:12px;
          background:rgba(255,255,255,.04);border:1px solid rgba(196,160,60,.15);
          border-radius:12px;padding:12px 16px;text-align:right;
        }
        #permOverlay .perm-item-icon{font-size:1.4rem;flex-shrink:0;}
        #permOverlay .perm-item-text{flex:1;}
        #permOverlay .perm-item-name{font-size:.9rem;color:#eee8d8;font-weight:600;}
        #permOverlay .perm-item-desc{font-size:.72rem;color:#6a6248;margin-top:2px;}
        #permOverlay .perm-item-status{font-size:.7rem;padding:2px 8px;border-radius:8px;flex-shrink:0;}
        #permOverlay .perm-item-status.pending{background:rgba(196,160,60,.1);color:#c4a03c;}
        #permOverlay .perm-item-status.granted{background:rgba(74,222,128,.1);color:#4ade80;}
        #permOverlay .perm-item-status.denied{background:rgba(248,113,113,.1);color:#f87171;}
        #permOverlay .perm-btn{
          width:100%;max-width:320px;padding:14px;border-radius:14px;border:none;cursor:pointer;
          background:linear-gradient(135deg,#8a6e26,#c4a03c);
          color:#0c1008;font-family:'Noto Naskh Arabic',serif;font-weight:700;font-size:1rem;
          transition:all .2s;box-shadow:0 4px 20px rgba(196,160,60,.3);
        }
        #permOverlay .perm-btn:hover{transform:translateY(-2px);}
        #permOverlay .perm-skip{
          margin-top:12px;font-size:.78rem;color:#3a3228;cursor:pointer;
          background:none;border:none;font-family:'Noto Naskh Arabic',serif;
        }
        #permOverlay .perm-skip:hover{color:#6a6248;}
      </style>

      <div class="perm-icon">🕌</div>
      <div class="perm-title">أهلاً بك في الموسوعة الإسلامية</div>
      <div class="perm-sub">نحتاج بعض الأذونات لنقدم لك تجربة كاملة</div>

      <div class="perm-items">
        <div class="perm-item">
          <div class="perm-item-icon">📍</div>
          <div class="perm-item-text">
            <div class="perm-item-name">الموقع الجغرافي</div>
            <div class="perm-item-desc">لمواقيت الصلاة الدقيقة واتجاه القبلة</div>
          </div>
          <div class="perm-item-status pending" id="ps-loc">مطلوب</div>
        </div>
        <div class="perm-item">
          <div class="perm-item-icon">🔔</div>
          <div class="perm-item-text">
            <div class="perm-item-name">الإشعارات</div>
            <div class="perm-item-desc">لتنبيهك بأذان كل صلاة</div>
          </div>
          <div class="perm-item-status pending" id="ps-notif">مطلوب</div>
        </div>
      </div>

      <button class="perm-btn" id="permStartBtn">السماح بالأذونات ←</button>
      <button class="perm-skip" id="permSkipBtn">تخطي — سأفعل ذلك لاحقاً</button>
    `;

    document.body.appendChild(overlay);

    document.getElementById('permStartBtn').addEventListener('click', async () => {
      const btn = document.getElementById('permStartBtn');
      btn.textContent = '⏳ جاري طلب الأذونات...';
      btn.disabled = true;

      const results = await AppPermissions.requestAll();

      /* حدّث الحالة */
      const locEl = document.getElementById('ps-loc');
      const notifEl = document.getElementById('ps-notif');
      if(locEl){
        locEl.textContent   = results.location      ? '✓ تم' : '✗ مرفوض';
        locEl.className     = 'perm-item-status ' + (results.location ? 'granted' : 'denied');
      }
      if(notifEl){
        notifEl.textContent = results.notifications ? '✓ تم' : '✗ مرفوض';
        notifEl.className   = 'perm-item-status ' + (results.notifications ? 'granted' : 'denied');
      }

      await new Promise(r => setTimeout(r, 800));
      overlay.style.opacity = '0';
      overlay.style.transition = 'opacity .4s';
      setTimeout(() => { overlay.remove(); if(onDone) onDone(results); }, 400);
    });

    document.getElementById('permSkipBtn').addEventListener('click', () => {
      localStorage.setItem(AppPermissions.KEY, JSON.stringify({ skipped: true }));
      overlay.style.opacity = '0';
      overlay.style.transition = 'opacity .4s';
      setTimeout(() => { overlay.remove(); if(onDone) onDone({}); }, 400);
    });
  },

  init(onDone){
    if(this.needed()){
      /* انتظر تحميل الصفحة */
      if(document.readyState === 'loading'){
        document.addEventListener('DOMContentLoaded', () => this.show(onDone));
      } else {
        setTimeout(() => this.show(onDone), 300);
      }
    } else {
      if(onDone) onDone({});
    }
  }
};

/* ══ PWA INSTALL PROMPT ══ */
window.AppInstall = {
  deferredPrompt: null,
  shown: false,

  init(){
    window.addEventListener('beforeinstallprompt', e => {
      e.preventDefault();
      this.deferredPrompt = e;
      if(!localStorage.getItem('pwaInstalled') && !this.shown){
        setTimeout(() => this.showBanner(), 3000);
      }
    });
    window.addEventListener('appinstalled', () => {
      localStorage.setItem('pwaInstalled', '1');
      this.hideBanner();
    });
  },

  showBanner(){
    if(this.shown) return;
    this.shown = true;
    const b = document.createElement('div');
    b.id = 'installBanner';
    b.style.cssText = `
      position:fixed;bottom:20px;left:50%;transform:translateX(-50%) translateY(80px);
      background:var(--surf3,#162a1a);border:1px solid rgba(196,160,60,.3);
      border-radius:16px;padding:14px 18px;z-index:400;
      display:flex;align-items:center;gap:12px;
      box-shadow:0 8px 30px rgba(0,0,0,.5);max-width:360px;width:90%;
      font-family:'Noto Naskh Arabic',serif;
      transition:transform .4s cubic-bezier(.34,1.56,.64,1);
    `;
    b.innerHTML = `
      <span style="font-size:1.5rem">📲</span>
      <div style="flex:1">
        <div style="font-size:.88rem;color:#eee8d8;font-weight:600;">ثبّت التطبيق</div>
        <div style="font-size:.72rem;color:#6a6248;">أضفه للشاشة الرئيسية كتطبيق</div>
      </div>
      <button id="installNowBtn" style="padding:7px 14px;border-radius:9px;border:none;cursor:pointer;background:linear-gradient(135deg,#8a6e26,#c4a03c);color:#0c1008;font-family:'Noto Naskh Arabic',serif;font-weight:700;font-size:.8rem;">تثبيت</button>
      <button id="installCloseBtn" style="background:none;border:none;color:#6a6248;cursor:pointer;font-size:1rem;padding:4px;">✕</button>
    `;
    document.body.appendChild(b);
    requestAnimationFrame(() => {
      b.style.transform = 'translateX(-50%) translateY(0)';
    });

    document.getElementById('installNowBtn').onclick = async () => {
      if(!this.deferredPrompt) return;
      this.deferredPrompt.prompt();
      const { outcome } = await this.deferredPrompt.userChoice;
      if(outcome === 'accepted') localStorage.setItem('pwaInstalled','1');
      this.deferredPrompt = null;
      this.hideBanner();
    };
    document.getElementById('installCloseBtn').onclick = () => this.hideBanner();
  },

  hideBanner(){
    const b = document.getElementById('installBanner');
    if(b){ b.style.transform = 'translateX(-50%) translateY(80px)'; setTimeout(() => b.remove(), 400); }
  }
};

/* ══ AUTO INIT ══ */
document.addEventListener('DOMContentLoaded', () => {
  /* Apply saved theme */
  document.body?.classList.toggle('light', AppTheme.get() === 'light');
  /* PWA install */
  AppInstall.init();
  /* Permissions — أول دخول فقط */
  AppPermissions.init();
});
