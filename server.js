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

  function syncThemeUI(isDark) {
    var root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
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
  }

  try {
    var saved = localStorage.getItem(THEME_KEY);
    if (saved === 'dark') syncThemeUI(true);
    else if (saved === 'light') syncThemeUI(false);
  } catch (e) {}

  ['toggleTheme', 'setLightMode', 'setDarkMode'].forEach(function (fnName) {
    if (typeof window[fnName] === 'function') {
      var orig = window[fnName];
      window[fnName] = function () {
        var res = orig.apply(this, arguments);
        try {
          localStorage.setItem(THEME_KEY, document.documentElement.classList.contains('dark') ? 'dark' : 'light');
        } catch (e) {}
        return res;
      };
    }
  });

  var navRoutes = {
    'Salons de discussion': '/salon',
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

  var progressFill = document.getElementById('progressFill');
  var percentLabel = document.getElementById('percentLabel');
  var stepStatus = document.getElementById('stepStatus');
  if (progressFill && window.location.pathname.indexOf('/chargement') === 0) {
    var pct = 74;
    var timer = setInterval(function () {
      pct = Math.min(100, pct + 2);
      progressFill.style.width = pct + '%';
      if (percentLabel) percentLabel.textContent = pct + '%';
      if (pct >= 100) {
        clearInterval(timer);
        if (stepStatus) stepStatus.textContent = 'Prêt · Redirection...';
        setTimeout(function () {
          window.location.href = '/connexion';
        }, 350);
      }
    }, 80);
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

// Resolve ../../uploads/<id>.jpg references to the matching Stitch screen.jpeg asset
app.get(/\/uploads\/([a-zA-Z0-9_-]+\.(?:jpg|jpeg))$/i, (req, res) => {
  const rawName = path.basename(req.params[0]).toLowerCase();
  const matchedPath = UPLOAD_MAP.get(rawName);
  if (!matchedPath) {
    return res.status(404).send('Image not found');
  }
  res.setHeader('Content-Type', 'image/jpeg');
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
