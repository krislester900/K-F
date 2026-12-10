const express = require('express');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';

const BASE_DIR = path.resolve(__dirname, 'stitch_refonte_baroque_moderne_minimaliste');

const SCREEN_ROUTES = {
  '/': 'kris_her_web_portail_de_connexion/code.html',
  '/connexion': 'kris_her_web_portail_de_connexion/code.html',
  '/login': 'kris_her_web_portail_de_connexion/code.html',
  '/chargement': 'kris_her_web_page_de_chargement/code.html',
  '/loading': 'kris_her_web_page_de_chargement/code.html',
  '/salon': 'kris_her_web_salon_de_discussion/code.html',
  '/salons': 'kris_her_web_salon_de_discussion/code.html',
  '/contacts': 'kris_her_web_nouveau_salon_contacts/code.html',
  '/nouveau-salon': 'kris_her_web_nouveau_salon_contacts/code.html',
  '/new-salon': 'kris_her_web_nouveau_salon_contacts/code.html',
  '/dump': 'kris_her_web_dump_statuts/code.html',
  '/statuts': 'kris_her_web_dump_statuts/code.html',
  '/profil': 'kris_her_web_profil_identit/code.html',
  '/profile': 'kris_her_web_profil_identit/code.html',
  '/stickers': 'kris_her_web_studio_de_stickers/code.html',
  '/studio': 'kris_her_web_studio_de_stickers/code.html',
  '/parametres': 'kris_her_web_param_tres/code.html',
  '/settings': 'kris_her_web_param_tres/code.html',
};

// Build an allowlisted lookup map of available local Stitch image assets
const UPLOAD_MAP = new Map();
if (fs.existsSync(BASE_DIR)) {
  for (const entry of fs.readdirSync(BASE_DIR, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const jpegPath = path.join(BASE_DIR, entry.name, 'screen.jpeg');
    if (fs.existsSync(jpegPath)) {
      UPLOAD_MAP.set(entry.name.toLowerCase(), jpegPath);
      UPLOAD_MAP.set(entry.name.replace(/_/g, '-').toLowerCase(), jpegPath);
    }
  }
}

const CLIENT_ENHANCEMENT_SCRIPT = `
<script>
(function () {
  var THEME_KEY = 'kris_her_theme';
  var SALONS_KEY = 'kris_her_salons';
  var ACTIVE_SALON_KEY = 'kris_her_active_salon';
  var CONTACTS_KEY = 'kris_her_contacts';
  var DUMPS_KEY = 'kris_her_dumps';
  var STICKERS_KEY = 'kris_her_stickers';
  var PROFILE_KEY = 'kris_her_profile';
  var SETTINGS_KEY = 'kris_her_settings';

  var BUILTIN_ARTWORKS = [
    { tag: 'VICTOR', img: '/uploads/9774a25474053d6bd67379e12230762c-21a2c3.jpg' },
    { tag: 'MOCHI', img: '/uploads/bff088c2fff93de445667dc5e2afb39e-dd07f9.jpg' },
    { tag: 'SACHA', img: '/uploads/a847686717ef695cb437a679a5223ad5-c50340.jpg' },
    { tag: 'MAYA', img: '/uploads/9c41fdc5ae338a3ee2ec473c0f0a0fa7-d17a3d.jpg' },
    { tag: 'KRIS', img: '/uploads/0626100d8a92415dd8ba267de809d041-b639f0.jpg' },
    { tag: 'CREW', img: '/uploads/aef3dc55e1dac011debb56428b9e812e-fda096.jpg' }
  ];

  function readJSON(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
      return fallback;
    }
  }

  function writeJSON(key, val) {
    try {
      localStorage.setItem(key, JSON.stringify(val));
    } catch (e) {}
  }

  function getSettings() {
    var def = { sounds: true, dumpNotifs: true, readReceipts: true };
    var saved = readJSON(SETTINGS_KEY, null);
    if (!saved || typeof saved !== 'object') return def;
    return {
      sounds: saved.sounds !== false,
      dumpNotifs: saved.dumpNotifs !== false,
      readReceipts: saved.readReceipts !== false
    };
  }

  function playPopSound() {
    try {
      if (!getSettings().sounds) return;
      var Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      var ctx = new Ctx();
      var osc = ctx.createOscillator();
      var gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(520, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(780, ctx.currentTime + 0.08);
      gain.gain.setValueAtTime(0.06, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.11);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.12);
    } catch (e) {}
  }

  function showToast(msg) {
    var existing = document.getElementById('krisWebToast');
    if (existing) existing.remove();
    var el = document.createElement('div');
    el.id = 'krisWebToast';
    el.className = 'fixed top-4 right-4 z-50 px-4 py-2 rounded-full bg-pop-yellow text-light-on-background border-2 border-light-on-background font-label text-label-sm uppercase shadow-sm';
    el.textContent = msg;
    document.body.appendChild(el);
    setTimeout(function () {
      if (el.parentNode) el.parentNode.removeChild(el);
    }, 2400);
  }

  function syncThemeCards(isDark) {
    var btnLight = document.getElementById('btnLightMode');
    var btnDark = document.getElementById('btnDarkMode');
    if (btnLight && btnDark) {
      btnLight.classList.toggle('ring-2', !isDark);
      btnLight.classList.toggle('ring-light-primary', !isDark);
      btnDark.classList.toggle('ring-2', isDark);
      btnDark.classList.toggle('ring-dark-primary', isDark);
    }
  }

  function syncThemeUI(isDark) {
    var root = document.documentElement;
    if (isDark) root.classList.add('dark');
    else root.classList.remove('dark');
    var icon = document.getElementById('themeIcon');
    if (icon) icon.textContent = isDark ? 'light_mode' : 'dark_mode';
    var badge = document.getElementById('modeBadge');
    if (badge) badge.textContent = isDark ? 'Mode nocturne' : 'Mode diurne';
    var sub = document.getElementById('modeSubtitle');
    if (sub && sub.textContent) {
      sub.textContent = isDark
        ? sub.textContent.replace(/Diurne/g, 'Nocturne')
        : sub.textContent.replace(/Nocturne/g, 'Diurne');
    }
    syncThemeCards(isDark);
  }

  try {
    var savedTheme = localStorage.getItem(THEME_KEY);
    if (savedTheme === 'dark') syncThemeUI(true);
    else if (savedTheme === 'light') syncThemeUI(false);
    else syncThemeCards(document.documentElement.classList.contains('dark'));
  } catch (e) {}

  ['toggleTheme', 'setLightMode', 'setDarkMode'].forEach(function (fnName) {
    if (typeof window[fnName] === 'function') {
      var orig = window[fnName];
      window[fnName] = function () {
        var res = orig.apply(this, arguments);
        var isDark = document.documentElement.classList.contains('dark');
        try {
          localStorage.setItem(THEME_KEY, isDark ? 'dark' : 'light');
        } catch (e) {}
        syncThemeCards(isDark);
        return res;
      };
    }
  });

  // Left-rail navigation across all 6 authenticated web screens
  var navRoutes = {
    'Salons de discussion': '/salon',
    'Nouveau salon et contacts': '/contacts',
    'Stickers et créations': '/stickers',
    'Statuts et Dump': '/dump',
    'Profil et identité': '/profil',
    'Paramètres': '/parametres'
  };

  Object.keys(navRoutes).forEach(function (label) {
    var btn = document.querySelector('[aria-label="' + label + '"]');
    if (btn && !btn.getAttribute('onclick')) {
      btn.addEventListener('click', function () {
        window.location.href = navRoutes[label];
      });
    }
  });

  // Responsive Web Navigation Bar for narrow viewports (< lg) on authenticated web views
  var mainNav = document.querySelector('nav[aria-label="Navigation principale"]');
  var mainEl = document.querySelector('main');
  if (mainNav && mainEl && !document.getElementById('mobileWebNav')) {
    mainEl.classList.add('pb-20', 'lg:pb-0');
    var p = window.location.pathname;
    var mobileItems = [
      { href: '/salon', icon: 'forum', label: 'Salons', match: ['/salon', '/salons'] },
      { href: '/contacts', icon: 'group_add', label: 'Contacts', match: ['/contacts', '/nouveau-salon', '/new-salon'] },
      { href: '/stickers', icon: 'palette', label: 'Stickers', match: ['/stickers', '/studio'] },
      { href: '/dump', icon: 'auto_awesome', label: 'Dump', match: ['/dump', '/statuts'] },
      { href: '/profil', icon: 'person', label: 'Profil', match: ['/profil', '/profile'] },
      { href: '/parametres', icon: 'settings', label: 'Options', match: ['/parametres', '/settings'] }
    ];
    var mobileBar = document.createElement('nav');
    mobileBar.id = 'mobileWebNav';
    mobileBar.setAttribute('aria-label', 'Navigation mobile web');
    mobileBar.className = 'lg:hidden fixed bottom-0 inset-x-0 z-40 px-2 py-2 border-t-2 border-light-on-background dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest flex items-center justify-around gap-1';
    mobileItems.forEach(function (it) {
      var active = it.match.indexOf(p) !== -1;
      var a = document.createElement('a');
      a.href = it.href;
      a.setAttribute('aria-label', it.label);
      a.className = 'flex flex-col items-center justify-center px-2.5 py-1 rounded-md border-2 text-center ' +
        (active
          ? 'bg-light-secondary text-light-on-secondary dark:bg-dark-secondary dark:text-dark-on-secondary border-light-on-background dark:border-dark-outline'
          : 'bg-transparent text-light-on-surface dark:text-dark-on-surface border-transparent hover:bg-light-surface-container dark:hover:bg-dark-surface-container');
      a.innerHTML = '<span class="material-symbols-outlined text-[18px]" aria-hidden="true">' + it.icon + '</span><span class="font-label text-[10px] uppercase leading-tight mt-0.5">' + it.label + '</span>';
      mobileBar.appendChild(a);
    });
    document.body.appendChild(mobileBar);
  }

  // Sync left-rail profile avatar/initial from saved profile
  var railAvatar = document.querySelector('[data-rail-avatar="true"]');
  if (railAvatar) {
    var profData = readJSON(PROFILE_KEY, {});
    var railImg = railAvatar.querySelector('img');
    if (profData.avatar && railImg) {
      railImg.src = profData.avatar;
    } else if (profData.avatar && !railImg) {
      railAvatar.innerHTML = '';
      var avImg = document.createElement('img');
      avImg.src = profData.avatar;
      avImg.alt = profData.name || 'Mon profil';
      avImg.className = 'w-10 h-10 rounded-full object-cover';
      railAvatar.appendChild(avImg);
    } else if (profData.name && !railImg) {
      railAvatar.textContent = profData.name.trim().slice(0, 1).toUpperCase() || 'K';
    }
  }

  // Auth & Logout buttons
  document.querySelectorAll('button').forEach(function (btn) {
    if (btn.getAttribute('onclick')) return;
    var text = (btn.textContent || '').trim();
    if (text.indexOf('Continuer avec Google') !== -1) {
      btn.addEventListener('click', function () {
        window.location.href = '/salon';
      });
    } else if (text.indexOf('Se déconnecter') !== -1) {
      btn.addEventListener('click', function () {
        window.location.href = '/connexion';
      });
    }
  });

  // Loading screen animation (0% -> 100%)
  var progressFill = document.getElementById('progressFill');
  var percentLabel = document.getElementById('percentLabel');
  var stepStatus = document.getElementById('stepStatus');
  if (progressFill && window.location.pathname.indexOf('/chargement') === 0) {
    var pct = 0;
    var timer = setInterval(function () {
      pct = Math.min(100, pct + 5);
      progressFill.style.width = pct + '%';
      if (percentLabel) percentLabel.textContent = pct + '%';
      if (pct >= 100) {
        clearInterval(timer);
        if (stepStatus) stepStatus.textContent = 'Prêt · Redirection...';
        setTimeout(function () {
          window.location.href = '/connexion';
        }, 300);
      }
    }, 60);
  }

  // Settings persistence (/parametres)
  var settingSounds = document.getElementById('settingSounds');
  var settingDumpNotifs = document.getElementById('settingDumpNotifs');
  var settingReadReceipts = document.getElementById('settingReadReceipts');
  if (settingSounds || settingDumpNotifs || settingReadReceipts) {
    var curSettings = getSettings();
    if (settingSounds) settingSounds.checked = curSettings.sounds;
    if (settingDumpNotifs) settingDumpNotifs.checked = curSettings.dumpNotifs;
    if (settingReadReceipts) settingReadReceipts.checked = curSettings.readReceipts;
    [settingSounds, settingDumpNotifs, settingReadReceipts].forEach(function (cb) {
      if (!cb) return;
      cb.addEventListener('change', function () {
        writeJSON(SETTINGS_KEY, {
          sounds: settingSounds ? settingSounds.checked : true,
          dumpNotifs: settingDumpNotifs ? settingDumpNotifs.checked : true,
          readReceipts: settingReadReceipts ? settingReadReceipts.checked : true
        });
        showToast('Préférences Web enregistrées');
      });
    });
  }

  // Nouveau salon & Contacts (/contacts, /nouveau-salon)
  var contactsList = document.getElementById('contactsList');
  if (contactsList) {
    var contacts = readJSON(CONTACTS_KEY, null);
    if (!Array.isArray(contacts) || !contacts.length) {
      contacts = [];
      contactsList.querySelectorAll('.contact-card').forEach(function (card) {
        var spans = card.querySelectorAll('span');
        var nameEl = card.querySelector('[data-design-text-token="title-md"]');
        var phoneEl = spans[spans.length - 1];
        var avatarBox = card.querySelector('.w-12.h-12');
        var colorClass = 'bg-pop-yellow text-light-on-background';
        if (avatarBox) {
          if (avatarBox.className.indexOf('bg-light-primary') !== -1) colorClass = 'bg-light-primary text-light-on-primary';
          if (avatarBox.className.indexOf('bg-pop-pink') !== -1) colorClass = 'bg-pop-pink text-light-on-background';
          if (avatarBox.className.indexOf('bg-light-tertiary') !== -1) colorClass = 'bg-light-tertiary text-light-on-tertiary';
          if (avatarBox.className.indexOf('bg-light-secondary') !== -1) colorClass = 'bg-light-secondary text-light-on-secondary';
        }
        contacts.push({
          id: 'c_' + contacts.length,
          name: nameEl ? nameEl.textContent.trim() : 'Contact',
          phone: phoneEl ? phoneEl.textContent.trim() : '',
          online: !!card.querySelector('.bg-light-secondary.ring-2'),
          colorClass: colorClass
        });
      });
      writeJSON(CONTACTS_KEY, contacts);
    }

    function openOrCreateDirectSalon(contactName, phone) {
      var salons = readJSON(SALONS_KEY, []);
      var existing = salons.find(function (s) {
        return s.name && s.name.toLowerCase() === contactName.toLowerCase();
      });
      if (!existing) {
        existing = {
          id: 's_' + Date.now(),
          name: contactName,
          status: phone ? ('En ligne · ' + phone) : 'Salon actif · Web',
          category: 'direct',
          phone: phone || '',
          messages: []
        };
        salons.unshift(existing);
        writeJSON(SALONS_KEY, salons);
      }
      try { localStorage.setItem(ACTIVE_SALON_KEY, existing.id); } catch (e) {}
      window.location.href = '/salon';
    }

    function renderContacts() {
      var badge = document.getElementById('contactsCountBadge');
      if (badge) {
        badge.textContent = contacts.length + (contacts.length > 1 ? ' amis sur kris&her' : ' ami sur kris&her');
      }
      var q = ((document.getElementById('contactSearch') && document.getElementById('contactSearch').value) || '').trim().toLowerCase();
      contactsList.innerHTML = '';
      var filtered = contacts.filter(function (c) {
        if (!q) return true;
        return (c.name || '').toLowerCase().indexOf(q) !== -1 || (c.phone || '').toLowerCase().indexOf(q) !== -1;
      });
      if (!filtered.length) {
        var empty = document.createElement('div');
        empty.className = 'col-span-full p-6 rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-low border-2 border-dashed border-light-on-background dark:border-dark-outline-variant text-center';
        empty.innerHTML = '<p class="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">Aucun contact trouvé.</p>';
        contactsList.appendChild(empty);
        return;
      }
      filtered.forEach(function (c) {
        var card = document.createElement('div');
        card.className = 'contact-card p-4 rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-low border-2 border-light-on-background dark:border-dark-outline-variant flex items-center justify-between gap-3';
        var left = document.createElement('div');
        left.className = 'flex items-center gap-3 min-w-0';
        var avWrap = document.createElement('div');
        avWrap.className = 'relative shrink-0';
        if (c.img) {
          var img = document.createElement('img');
          img.src = c.img;
          img.alt = c.name;
          img.className = 'w-12 h-12 rounded-full object-cover border-2 border-light-on-background';
          avWrap.appendChild(img);
        } else {
          var av = document.createElement('div');
          av.className = 'w-12 h-12 rounded-full ' + (c.colorClass || 'bg-pop-yellow text-light-on-background') + ' border-2 border-light-on-background flex items-center justify-center font-headline text-title-md';
          av.textContent = (c.name || '?').trim().slice(0, 2).toUpperCase();
          avWrap.appendChild(av);
        }
        if (c.online) {
          var dot = document.createElement('span');
          dot.className = 'absolute bottom-0 right-0 w-3 h-3 rounded-full bg-light-secondary ring-2 ring-light-surface-container-lowest';
          avWrap.appendChild(dot);
        }
        var info = document.createElement('div');
        info.className = 'flex flex-col min-w-0';
        var nameSpan = document.createElement('span');
        nameSpan.setAttribute('data-design-text-token', 'title-md');
        nameSpan.className = 'font-body text-title-md truncate';
        nameSpan.textContent = c.name;
        var phoneSpan = document.createElement('span');
        phoneSpan.setAttribute('data-design-text-token', 'label-sm');
        phoneSpan.className = 'font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant';
        phoneSpan.textContent = c.phone || '';
        info.appendChild(nameSpan);
        info.appendChild(phoneSpan);
        left.appendChild(avWrap);
        left.appendChild(info);

        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'px-3.5 py-1.5 rounded-full bg-light-secondary-container text-light-on-secondary-container border-2 border-light-on-background font-label text-label-sm uppercase shrink-0 hover:opacity-90';
        btn.textContent = 'Discuter';
        btn.addEventListener('click', function () {
          openOrCreateDirectSalon(c.name, c.phone);
        });

        card.appendChild(left);
        card.appendChild(btn);
        contactsList.appendChild(card);
      });
    }

    window.filterContacts = function () {
      renderContacts();
    };

    window.addContactByPhone = function () {
      var input = document.getElementById('newPhoneInput');
      var phone = (input && input.value ? input.value : '').trim();
      if (!phone) {
        if (input) input.focus();
        return;
      }
      var newContact = {
        id: 'c_' + Date.now(),
        name: 'Nouvel ami (' + phone.slice(-4) + ')',
        phone: phone,
        online: true,
        img: '/uploads/0626100d8a92415dd8ba267de809d041-b639f0.jpg'
      };
      contacts.unshift(newContact);
      writeJSON(CONTACTS_KEY, contacts);
      input.value = '';
      renderContacts();
      showToast('Contact ajouté');
    };

    window.startChat = function (btn) {
      var card = btn && btn.closest('.contact-card');
      var nameEl = card && card.querySelector('[data-design-text-token="title-md"]');
      var phoneEl = card && card.querySelector('[data-design-text-token="label-sm"]');
      openOrCreateDirectSalon(nameEl ? nameEl.textContent.trim() : 'Nouveau salon', phoneEl ? phoneEl.textContent.trim() : '');
    };

    window.createGroup = function () {
      var groupInput = document.getElementById('groupNameInput');
      var groupName = (groupInput && groupInput.value ? groupInput.value : '').trim() || 'Crew Atelier 2026';
      var asideCard = document.querySelector('aside[aria-label="Créer un salon de groupe"]');
      var members = [];
      if (asideCard) {
        asideCard.querySelectorAll('label').forEach(function (lbl) {
          var cb = lbl.querySelector('input[type="checkbox"]');
          var sp = lbl.querySelector('span');
          if (cb && cb.checked && sp) members.push(sp.textContent.trim());
        });
      }
      var salons = readJSON(SALONS_KEY, []);
      var groupSalon = {
        id: 's_' + Date.now(),
        name: groupName,
        status: members.length ? ('Groupe · ' + members.join(', ')) : 'Salon de groupe · Web',
        category: 'group',
        members: members,
        messages: []
      };
      salons.unshift(groupSalon);
      writeJSON(SALONS_KEY, salons);
      try { localStorage.setItem(ACTIVE_SALON_KEY, groupSalon.id); } catch (e) {}
      var st = document.getElementById('groupStatus');
      if (st) {
        st.textContent = 'Salon "' + groupName + '" créé ! Ouverture...';
        st.classList.remove('hidden');
      }
      setTimeout(function () {
        window.location.href = '/salon';
      }, 450);
    };

    renderContacts();
  }

  // Salon de discussion: persisted threads, active selection, sticker drawer & web call bar
  var threadList = document.getElementById('threadList');
  var messageStream = document.getElementById('messageStream');
  if (threadList && messageStream) {
    var salons = readJSON(SALONS_KEY, []);
    var storedActive = null;
    try { storedActive = localStorage.getItem(ACTIVE_SALON_KEY); } catch (e) {}
    var activeSalonId = (storedActive && salons.some(function (s) { return s.id === storedActive; }))
      ? storedActive
      : (salons.length ? salons[0].id : null);
    var activeFilterCategory = 'all';
    var newSalonBtn = document.querySelector('[aria-label="Nouvelle discussion"]');

    function ensureNewSalonBar() {
      var existing = document.getElementById('newSalonBar');
      if (existing) return existing;
      var bar = document.createElement('div');
      bar.id = 'newSalonBar';
      bar.className = 'hidden px-5 pb-3 flex flex-col gap-2';
      bar.innerHTML = '<div class="flex items-center gap-2"><input id="newSalonInput" type="text" placeholder="Nom du salon ou contact..." class="flex-1 px-3 py-2 rounded-md bg-light-surface-container-lowest text-light-on-surface dark:bg-dark-surface-container-low dark:text-dark-on-surface border-2 border-light-on-background dark:border-dark-outline-variant text-body-sm focus:border-light-primary focus:ring-0"><button id="createSalonBtn" type="button" class="px-3.5 py-2 rounded-md bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary border-2 border-light-on-background font-label text-label-sm uppercase">Créer</button></div><a href="/contacts" class="text-center px-3 py-1.5 rounded-full bg-pop-yellow text-light-on-background border border-light-on-background font-label text-label-sm uppercase hover:opacity-90">Ouvrir Contacts &amp; Groupes →</a>';
      var searchWrap = document.getElementById('chatSearchInput') && document.getElementById('chatSearchInput').closest('.px-5');
      if (searchWrap && searchWrap.parentNode) {
        searchWrap.parentNode.insertBefore(bar, searchWrap.nextSibling);
      }
      var input = bar.querySelector('#newSalonInput');
      var createBtn = bar.querySelector('#createSalonBtn');
      function handleCreate() {
        var name = (input.value || '').trim();
        if (!name) { input.focus(); return; }
        var salon = {
          id: 's_' + Date.now(),
          name: name,
          status: 'Salon actif · Web',
          category: 'direct',
          messages: []
        };
        salons.unshift(salon);
        activeSalonId = salon.id;
        try { localStorage.setItem(ACTIVE_SALON_KEY, activeSalonId); } catch (e) {}
        writeJSON(SALONS_KEY, salons);
        input.value = '';
        bar.classList.add('hidden');
        renderSalons();
      }
      createBtn.addEventListener('click', handleCreate);
      input.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') handleCreate();
      });
      return bar;
    }

    function sendStickerMessage(item) {
      var active = salons.find(function (s) { return s.id === activeSalonId; });
      if (!active) {
        var bar = ensureNewSalonBar();
        bar.classList.remove('hidden');
        var inp = bar.querySelector('#newSalonInput');
        if (inp) inp.focus();
        showToast('Crée un salon d’abord');
        return;
      }
      var now = new Date();
      var hh = String(now.getHours()).padStart(2, '0');
      var mm = String(now.getMinutes()).padStart(2, '0');
      active.messages.push({
        id: 'm_' + Date.now(),
        type: 'sticker',
        img: item.img,
        tag: item.tag || 'POP',
        frameClass: item.frameClass || 'bg-pop-pink',
        text: '[Sticker ' + (item.tag || 'POP') + ']',
        time: hh + ':' + mm
      });
      writeJSON(SALONS_KEY, salons);
      playPopSound();
      var picker = document.getElementById('composerPicker');
      if (picker) picker.classList.add('hidden');
      renderSalons();
    }

    function toggleStickerPicker() {
      var footer = messageStream.parentNode && messageStream.parentNode.querySelector('footer');
      if (!footer) return;
      var picker = document.getElementById('composerPicker');
      if (!picker) {
        picker = document.createElement('div');
        picker.id = 'composerPicker';
        picker.className = 'hidden px-8 py-3 border-t-2 border-light-on-background dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container';
        footer.parentNode.insertBefore(picker, footer);
      }
      if (!picker.classList.contains('hidden')) {
        picker.classList.add('hidden');
        return;
      }
      var userStickers = readJSON(STICKERS_KEY, []);
      var items = userStickers.concat(BUILTIN_ARTWORKS);
      picker.innerHTML = '<div class="max-w-3xl mx-auto flex flex-col gap-2"><div class="flex items-center justify-between"><span class="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">Stickers &amp; Visuels Pop</span><a href="/stickers" class="font-label text-label-sm uppercase text-light-primary dark:text-dark-primary hover:underline">Studio →</a></div><div id="pickerGrid" class="flex items-center gap-2.5 overflow-x-auto pb-1"></div></div>';
      var grid = picker.querySelector('#pickerGrid');
      items.forEach(function (it) {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'shrink-0 w-20 p-1.5 rounded-md ' + (it.frameClass || 'bg-pop-yellow') + ' border-2 border-light-on-background flex flex-col items-center gap-1 hover:scale-105 transition-transform';
        btn.innerHTML = '<img alt="" class="w-full h-14 object-cover rounded-sm border border-light-on-background"><span class="font-label text-[10px] uppercase text-light-on-background truncate w-full text-center"></span>';
        btn.querySelector('img').src = it.img;
        btn.querySelector('img').alt = it.tag || 'Sticker';
        btn.querySelector('span').textContent = it.tag || 'POP';
        btn.addEventListener('click', function () {
          sendStickerMessage(it);
        });
        grid.appendChild(btn);
      });
      picker.classList.remove('hidden');
    }

    function showWebCallBanner(kind) {
      var active = salons.find(function (s) { return s.id === activeSalonId; });
      if (!active) {
        showToast('Sélectionne un salon');
        return;
      }
      var existing = document.getElementById('webCallBanner');
      if (existing) existing.remove();
      var banner = document.createElement('div');
      banner.id = 'webCallBanner';
      banner.className = 'px-8 py-2.5 bg-light-secondary text-light-on-secondary border-b-2 border-light-on-background flex items-center justify-between gap-3';
      banner.innerHTML = '<div class="flex items-center gap-2"><span class="material-symbols-outlined text-[18px]">' + (kind === 'video' ? 'videocam' : 'call') + '</span><span class="font-label text-label-sm uppercase"></span></div><button type="button" class="px-3 py-1 rounded-full bg-light-error text-white border border-light-on-background font-label text-label-sm uppercase">Raccrocher</button>';
      banner.querySelectorAll('span')[1].textContent = (kind === 'video' ? 'Appel vidéo Web avec ' : 'Appel vocal Web avec ') + active.name;
      banner.querySelector('button').addEventListener('click', function () {
        banner.remove();
      });
      var header = messageStream.parentNode && messageStream.parentNode.querySelector('header');
      if (header && header.parentNode) {
        header.parentNode.insertBefore(banner, header.nextSibling);
      }
    }

    // Wire header & composer buttons
    var searchSalonBtn = document.querySelector('[aria-label="Rechercher dans le salon"]');
    if (searchSalonBtn) {
      searchSalonBtn.addEventListener('click', function () {
        var inp = document.getElementById('chatSearchInput');
        if (inp) {
          inp.focus();
          inp.select();
        }
      });
    }
    var callBtn = document.querySelector('[aria-label="Appel vocal"]');
    if (callBtn) callBtn.addEventListener('click', function () { showWebCallBanner('audio'); });
    var videoBtn = document.querySelector('[aria-label="Appel vidéo"]');
    if (videoBtn) videoBtn.addEventListener('click', function () { showWebCallBanner('video'); });
    var attachBtn = document.querySelector('[aria-label="Joindre une image ou un sticker"]');
    if (attachBtn) attachBtn.addEventListener('click', toggleStickerPicker);
    var stickerPickBtn = document.querySelector('[aria-label="Stickers"]');
    if (stickerPickBtn) stickerPickBtn.addEventListener('click', toggleStickerPicker);

    window.selectFilter = function (btn, category) {
      activeFilterCategory = category || 'all';
      document.querySelectorAll('.filter-pill').forEach(function (pill) {
        pill.className = 'filter-pill shrink-0 px-3.5 py-1 rounded-full bg-light-surface-container-lowest text-light-on-surface dark:bg-dark-surface-container-low dark:text-dark-on-surface border-2 border-light-on-background dark:border-dark-outline-variant';
      });
      if (btn) {
        btn.className = 'filter-pill shrink-0 px-3.5 py-1 rounded-full bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary border-2 border-light-on-background dark:border-dark-outline';
      }
      renderSalons();
    };

    window.filterChats = function () {
      renderSalons();
    };

    function renderMessages() {
      messageStream.innerHTML = '';
      var active = salons.find(function (s) { return s.id === activeSalonId; });
      if (!active) {
        document.getElementById('activeName').textContent = 'Aucune discussion';
        document.getElementById('activeStatus').textContent = 'Crée ou sélectionne un salon';
        var av = document.getElementById('activeAvatar');
        if (av) av.classList.add('hidden');
        var empty = document.createElement('div');
        empty.id = 'emptyMessagesState';
        empty.className = 'my-auto mx-auto p-6 rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-low border-2 border-dashed border-light-on-background dark:border-dark-outline-variant text-center flex flex-col items-center gap-3';
        empty.innerHTML = '<p class="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">Aucun message pour le moment.</p><a href="/contacts" class="px-4 py-2 rounded-full bg-light-secondary text-light-on-secondary border-2 border-light-on-background font-label text-label-sm uppercase hover:opacity-90">Nouveau salon &amp; Contacts</a>';
        messageStream.appendChild(empty);
        return;
      }
      document.getElementById('activeName').textContent = active.name;
      document.getElementById('activeStatus').textContent = active.status || 'En ligne';
      if (!active.messages.length) {
        var emptyMsgs = document.createElement('div');
        emptyMsgs.id = 'emptyMessagesState';
        emptyMsgs.className = 'my-auto mx-auto p-6 rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-low border-2 border-dashed border-light-on-background dark:border-dark-outline-variant text-center';
        emptyMsgs.innerHTML = '<p class="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">Aucun message dans ce salon. Envoie un message ou un sticker !</p>';
        messageStream.appendChild(emptyMsgs);
        return;
      }
      var showReceipts = getSettings().readReceipts;
      active.messages.forEach(function (m) {
        var wrap = document.createElement('div');
        wrap.className = 'flex flex-col items-end gap-1.5 self-end max-w-[68%]';
        if (m.type === 'sticker' && m.img) {
          wrap.innerHTML = '<div class="p-2.5 rounded-lg rounded-tr-none ' + (m.frameClass || 'bg-pop-pink') + ' border-2 border-light-on-background flex flex-col items-center gap-1.5"><img alt="Sticker" class="w-40 h-40 object-cover rounded-md border-2 border-light-on-background"><span class="font-label text-label-sm uppercase text-light-on-background"></span></div><div class="flex items-center gap-1"><span data-design-text-token="label-sm" class="msg-time font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums"></span></div>';
          wrap.querySelector('img').src = m.img;
          wrap.querySelector('div > span').textContent = m.tag || 'POP';
          wrap.querySelector('.msg-time').textContent = m.time || "À l'instant";
        } else {
          wrap.innerHTML = '<div class="px-5 py-3.5 rounded-lg rounded-tr-none bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary border-2 border-light-on-background dark:border-dark-outline"><p data-design-text-token="body-lg" class="font-body text-body-lg text-pretty"></p></div><div class="flex items-center gap-1"><span data-design-text-token="label-sm" class="msg-time font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums"></span></div>';
          wrap.querySelector('p').textContent = m.text;
          wrap.querySelector('.msg-time').textContent = m.time || "À l'instant";
        }
        if (showReceipts) {
          var chk = document.createElement('span');
          chk.className = 'material-symbols-outlined text-[14px] text-light-tertiary dark:text-dark-tertiary';
          chk.textContent = 'done_all';
          wrap.lastElementChild.appendChild(chk);
        }
        messageStream.appendChild(wrap);
      });
      messageStream.scrollTop = messageStream.scrollHeight;
    }

    function renderSalons() {
      threadList.innerHTML = '';
      var q = ((document.getElementById('chatSearchInput') && document.getElementById('chatSearchInput').value) || '').trim().toLowerCase();
      var visible = salons.filter(function (s) {
        var cat = s.category || 'direct';
        var catOk = activeFilterCategory === 'all' || cat === activeFilterCategory || (s.status || '').toLowerCase().indexOf(activeFilterCategory) !== -1;
        var qOk = !q || (s.name || '').toLowerCase().indexOf(q) !== -1;
        return catOk && qOk;
      });
      if (!salons.length || !visible.length) {
        var empty = document.createElement('div');
        empty.id = 'emptyThreadsState';
        empty.className = 'p-6 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-low border-2 border-dashed border-light-on-background dark:border-dark-outline-variant text-center flex flex-col items-center gap-2.5';
        empty.innerHTML = '<p class="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">' + (!salons.length ? 'Aucune discussion pour le moment.' : 'Aucun salon correspondant.') + '</p><a href="/contacts" class="px-3.5 py-1.5 rounded-full bg-pop-yellow text-light-on-background border-2 border-light-on-background font-label text-label-sm uppercase">Trouver un contact</a>';
        threadList.appendChild(empty);
        renderMessages();
        return;
      }
      visible.forEach(function (s) {
        var isActive = s.id === activeSalonId;
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.setAttribute('data-category', 'all ' + (s.category || 'direct'));
        btn.className = 'chat-row w-full text-left p-3.5 rounded-md border-2 flex items-center gap-3 transition-colors duration-state-change ' +
          (isActive
            ? 'bg-light-secondary-container text-light-on-surface dark:bg-dark-surface-container dark:text-dark-on-surface border-light-on-background dark:border-dark-secondary'
            : 'bg-light-surface-container-lowest text-light-on-surface dark:bg-dark-surface-container-low dark:text-dark-on-surface border-light-on-background dark:border-dark-outline-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container');
        var lastMsg = s.messages.length ? s.messages[s.messages.length - 1].text : 'Nouveau salon';
        var lastTime = s.messages.length ? s.messages[s.messages.length - 1].time : '';
        btn.innerHTML = '<div class="w-10 h-10 rounded-full bg-pop-yellow text-light-on-background border-2 border-light-on-background flex items-center justify-center font-headline text-title-md shrink-0"></div><div class="flex-1 min-w-0 flex flex-col gap-0.5"><div class="flex items-baseline justify-between gap-2"><span class="salon-title font-body text-title-md truncate"></span><span class="salon-time font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums shrink-0"></span></div><p class="salon-preview font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate"></p></div>';
        btn.querySelector('.w-10').textContent = (s.name || '?').slice(0, 1).toUpperCase();
        btn.querySelector('.salon-title').textContent = s.name;
        btn.querySelector('.salon-time').textContent = lastTime;
        btn.querySelector('.salon-preview').textContent = lastMsg;
        btn.addEventListener('click', function () {
          activeSalonId = s.id;
          try { localStorage.setItem(ACTIVE_SALON_KEY, activeSalonId); } catch (e) {}
          renderSalons();
        });
        threadList.appendChild(btn);
      });
      renderMessages();
    }

    if (newSalonBtn) {
      newSalonBtn.addEventListener('click', function () {
        var bar = ensureNewSalonBar();
        bar.classList.toggle('hidden');
        if (!bar.classList.contains('hidden')) {
          var inp = bar.querySelector('#newSalonInput');
          if (inp) inp.focus();
        }
      });
    }

    window.sendDraft = function () {
      var input = document.getElementById('msgInput');
      var sendIcon = document.getElementById('sendIcon');
      var text = input ? input.value.trim() : '';
      if (!text) return;
      var active = salons.find(function (s) { return s.id === activeSalonId; });
      if (!active) {
        var bar = ensureNewSalonBar();
        bar.classList.remove('hidden');
        var inp = bar.querySelector('#newSalonInput');
        if (inp) inp.focus();
        return;
      }
      var now = new Date();
      var hh = String(now.getHours()).padStart(2, '0');
      var mm = String(now.getMinutes()).padStart(2, '0');
      active.messages.push({ id: 'm_' + Date.now(), text: text, time: hh + ':' + mm });
      writeJSON(SALONS_KEY, salons);
      playPopSound();
      input.value = '';
      if (sendIcon) sendIcon.textContent = 'mic';
      renderSalons();
    };

    renderSalons();
  }

  // Dump & Statuts: empty by default, persist published dumps & category filtering
  var dumpGrid = document.getElementById('dumpGrid');
  if (dumpGrid) {
    var dumps = readJSON(DUMPS_KEY, []);
    var profile = readJSON(PROFILE_KEY, {});
    var countEl = document.getElementById('activeStatusCount');
    var activeDumpFilter = 'all';

    window.filterDumps = function (btn, kind) {
      activeDumpFilter = kind || 'all';
      document.querySelectorAll('.dump-filter').forEach(function (b) {
        b.className = 'dump-filter shrink-0 px-3.5 py-1.5 rounded-full bg-light-surface-container-lowest text-light-on-surface dark:bg-dark-surface-container-low dark:text-dark-on-surface border-2 border-light-on-background dark:border-dark-outline-variant';
      });
      if (btn) {
        btn.className = 'dump-filter shrink-0 px-3.5 py-1.5 rounded-full bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary border-2 border-light-on-background dark:border-dark-outline';
      }
      renderDumps();
    };

    function renderDumps() {
      dumpGrid.innerHTML = '';
      if (countEl) {
        countEl.textContent = dumps.length + (dumps.length > 1 ? ' dumps actifs' : ' dump actif');
      }
      var visibleDumps = dumps.filter(function (d) {
        return activeDumpFilter === 'all' || (d.kind || 'note') === activeDumpFilter;
      });
      if (!visibleDumps.length) {
        var empty = document.createElement('div');
        empty.id = 'emptyDumpState';
        empty.className = 'col-span-full rounded-lg p-8 bg-light-surface-container-lowest dark:bg-dark-surface-container-low border-2 border-dashed border-light-on-background dark:border-dark-outline-variant text-center';
        empty.innerHTML = '<p class="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">Aucun dump publié pour le moment.</p>';
        dumpGrid.appendChild(empty);
        return;
      }
      visibleDumps.forEach(function (d) {
        var card = document.createElement('article');
        card.setAttribute('data-kind', d.kind || 'note');
        card.className = 'dump-card rounded-lg bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary border-2 border-light-on-background dark:border-dark-outline p-4 flex flex-col justify-between gap-4';
        card.innerHTML = '<div class="flex items-center gap-2.5"><div class="w-9 h-9 rounded-full bg-pop-yellow text-light-on-background border-2 border-light-on-background flex items-center justify-center font-headline text-title-md shrink-0"></div><div class="flex flex-col"><span class="dump-author font-body text-title-md"></span><span class="dump-time font-label text-label-sm opacity-85"></span></div></div><blockquote data-design-text-token="headline-md" class="font-headline text-headline-md text-pretty"></blockquote><div class="pt-2 border-t border-white/25 flex items-center justify-between"><button type="button" class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-light-surface-container-lowest text-light-on-background border border-light-on-background font-label text-label-sm"><span>⚡</span><span class="like-count">0</span></button><span data-design-text-token="label-sm" class="font-label text-label-sm uppercase">Live</span></div>';
        var author = d.author || profile.name || 'Moi';
        card.querySelector('.w-9').textContent = author.slice(0, 1).toUpperCase();
        card.querySelector('.dump-author').textContent = author;
        card.querySelector('.dump-time').textContent = d.time || "À l'instant";
        card.querySelector('blockquote').textContent = d.text;
        card.querySelector('.like-count').textContent = String(d.likes || 0);
        card.querySelector('button').addEventListener('click', function () {
          d.likes = (d.likes || 0) + 1;
          writeJSON(DUMPS_KEY, dumps);
          playPopSound();
          renderDumps();
        });
        dumpGrid.appendChild(card);
      });
    }

    window.publishQuickDump = function () {
      var input = document.getElementById('dumpNoteInput');
      var text = input ? input.value.trim() : '';
      if (!text) {
        if (input) input.focus();
        return;
      }
      var prof = readJSON(PROFILE_KEY, {});
      dumps.unshift({
        id: 'd_' + Date.now(),
        text: text,
        kind: 'note',
        author: prof.name || 'Moi',
        time: "À l'instant",
        likes: 0
      });
      writeJSON(DUMPS_KEY, dumps);
      playPopSound();
      input.value = '';
      renderDumps();
    };

    renderDumps();
  }

  // Studio de Stickers: persist saved stickers with delete action
  var stickerGallery = document.getElementById('stickerGallery');
  if (stickerGallery) {
    var stickers = readJSON(STICKERS_KEY, []);
    var packCount = document.getElementById('packCount');

    function renderStickers() {
      stickerGallery.innerHTML = '';
      if (packCount) {
        packCount.textContent = stickers.length + (stickers.length > 1 ? ' stickers prêts' : ' sticker prêt');
      }
      if (!stickers.length) {
        var empty = document.createElement('div');
        empty.id = 'emptyStickersState';
        empty.className = 'col-span-full rounded-lg p-8 bg-light-surface-container-lowest dark:bg-dark-surface-container-low border-2 border-dashed border-light-on-background dark:border-dark-outline-variant text-center';
        empty.innerHTML = '<p class="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">Aucun sticker enregistré pour le moment.</p>';
        stickerGallery.appendChild(empty);
        return;
      }
      stickers.forEach(function (st, idx) {
        var card = document.createElement('div');
        card.className = 'relative rounded-lg p-3 ' + (st.frameClass || 'bg-pop-pink') + ' border-2 border-light-on-background flex flex-col items-center gap-2';
        card.innerHTML = '<button type="button" aria-label="Supprimer le sticker" class="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-light-surface-container-lowest text-light-on-background border border-light-on-background font-label text-label-sm flex items-center justify-center hover:opacity-80">×</button><img src="" alt="Sticker" class="w-full h-36 object-cover rounded-md border-2 border-light-on-background"><span data-design-text-token="label-sm" class="font-label text-label-sm uppercase text-light-on-background"></span>';
        card.querySelector('img').src = st.img;
        card.querySelector('span').textContent = st.tag;
        card.querySelector('button').addEventListener('click', function () {
          stickers.splice(idx, 1);
          writeJSON(STICKERS_KEY, stickers);
          renderStickers();
        });
        stickerGallery.appendChild(card);
      });
    }

    window.saveSticker = function () {
      var tagInput = document.getElementById('tagInput');
      var tag = ((tagInput && tagInput.value) || 'POP').trim().toUpperCase();
      var previewImg = document.getElementById('previewImg');
      var frameEl = document.getElementById('stickerFrame');
      var frameClass = 'bg-pop-pink';
      if (frameEl) {
        ['bg-pop-pink', 'bg-pop-yellow', 'bg-light-secondary-container', 'bg-light-primary-container', 'bg-light-tertiary-container'].forEach(function (cls) {
          if (frameEl.className.indexOf(cls) !== -1) frameClass = cls;
        });
      }
      stickers.unshift({
        id: 'st_' + Date.now(),
        tag: tag,
        frameClass: frameClass,
        img: previewImg ? previewImg.src : '/uploads/9774a25474053d6bd67379e12230762c-21a2c3.jpg'
      });
      writeJSON(STICKERS_KEY, stickers);
      playPopSound();
      renderStickers();
      showToast('Sticker enregistré dans le pack');
    };

    renderStickers();
  }

  // Profil & Identité: load/save real profile & real counts
  var profileNamePreview = document.getElementById('profileNamePreview');
  if (profileNamePreview) {
    var savedProfile = readJSON(PROFILE_KEY, {});
    var nameInput = document.getElementById('displayNameInput');
    var phoneInput = document.getElementById('phoneInput');
    var bioInput = document.getElementById('bioInput');
    var bioPreview = document.getElementById('profileBioPreview');
    var avatarPreview = document.getElementById('profileAvatarPreview');

    if (savedProfile.name) {
      profileNamePreview.textContent = savedProfile.name;
      if (nameInput) nameInput.value = savedProfile.name;
    }
    if (savedProfile.phone && phoneInput) phoneInput.value = savedProfile.phone;
    if (savedProfile.bio) {
      if (bioPreview) bioPreview.textContent = savedProfile.bio;
      if (bioInput) bioInput.value = savedProfile.bio;
    }
    if (savedProfile.avatar && avatarPreview) avatarPreview.src = savedProfile.avatar;

    var salonsCnt = document.getElementById('statSalonsCount');
    var dumpsCnt = document.getElementById('statDumpsCount');
    var stickersCnt = document.getElementById('statStickersCount');
    if (salonsCnt) salonsCnt.textContent = String(readJSON(SALONS_KEY, []).length);
    if (dumpsCnt) dumpsCnt.textContent = String(readJSON(DUMPS_KEY, []).length);
    if (stickersCnt) stickersCnt.textContent = String(readJSON(STICKERS_KEY, []).length);

    var origSaveProfile = window.saveProfile;
    window.saveProfile = function () {
      var nextAvatar = avatarPreview ? avatarPreview.src : '';
      var nextName = nameInput ? nameInput.value.trim() : '';
      writeJSON(PROFILE_KEY, {
        name: nextName,
        phone: phoneInput ? phoneInput.value.trim() : '',
        bio: bioInput ? bioInput.value.trim() : '',
        avatar: nextAvatar
      });
      if (railAvatar) {
        var rImg = railAvatar.querySelector('img');
        if (rImg && nextAvatar) rImg.src = nextAvatar;
      }
      if (typeof origSaveProfile === 'function') origSaveProfile();
    };
  }
})();
</script>
`;

function serveScreen(relPath, res) {
  const fullPath = path.resolve(BASE_DIR, relPath);
  if (!fullPath.startsWith(BASE_DIR + path.sep) || !fs.existsSync(fullPath)) {
    return res.status(404).send('Screen not found');
  }
  let html = fs.readFileSync(fullPath, 'utf8');
  if (html.includes('</body>')) {
    html = html.replace('</body>', CLIENT_ENHANCEMENT_SCRIPT + '\n</body>');
  } else {
    html += CLIENT_ENHANCEMENT_SCRIPT;
  }
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  return res.send(html);
}

for (const [routePath, relHtml] of Object.entries(SCREEN_ROUTES)) {
  app.get(routePath, (_req, res) => serveScreen(relHtml, res));
}

// Resolve /uploads/<id>.jpg references to the matching Stitch screen.jpeg asset
app.get(/\/uploads\/([a-zA-Z0-9_-]+\.(?:jpg|jpeg))$/i, (req, res) => {
  const rawName = path.basename(req.params[0]).toLowerCase();
  const matchedPath = UPLOAD_MAP.get(rawName);
  if (!matchedPath) {
    return res.status(404).send('Image not found');
  }
  res.setHeader('Content-Type', 'image/jpeg');
  res.setHeader('Cache-Control', 'public, max-age=3600');
  return res.sendFile(matchedPath);
});

app.use(
  '/stitch_refonte_baroque_moderne_minimaliste',
  express.static(BASE_DIR, { index: 'code.html' })
);

app.use((_req, res) => {
  res.redirect('/');
});

app.listen(PORT, HOST, () => {
  console.log(`kris&her Web listening on http://${HOST}:${PORT}`);
});
