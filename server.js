'use strict';

require('dotenv').config();

const path = require('path');
const express = require('express');
const helmet = require('helmet');
const compression = require('compression');
const cookieParser = require('cookie-parser');
const csrf = require('csurf');
const hpp = require('hpp');
const rateLimit = require('express-rate-limit');
const { body, validationResult } = require('express-validator');
const nodemailer = require('nodemailer');
const fs = require('fs');

const courses = require('./lib/courses');
const admin = require('./lib/admin');

const app = express();

const faqItems = JSON.parse(
  fs.readFileSync(path.join(__dirname, 'data', 'faq.json'), 'utf8')
);
courses.ensureFsLayout();
const PORT = process.env.PORT || 3001;
const isProd = process.env.NODE_ENV === 'production';
const SITE_URL = process.env.SITE_URL || `http://localhost:${PORT}`;
// ID de mesure Google Analytics 4 (ex: G-XXXXXXXXXX). Actif uniquement en prod
// pour ne pas polluer les statistiques avec le trafic de développement.
const GA_ID = isProd ? (process.env.GA_MEASUREMENT_ID || '') : '';
// Téléphone public du studio (affiché dans le footer + JSON-LD). Vide = masqué.
const CONTACT_PHONE = process.env.CONTACT_PHONE || '';

// Offre "portes ouvertes" (-15% sur les packs séances) : bornes horaires en
// Europe/Paris (CEST, UTC+2 en septembre). La bannière et les prix barrés sur
// /tarifs s'activent et se désactivent automatiquement sur cette fenêtre.
// Visible dès maintenant, retirée le 21 septembre à minuit (fin de l'offre).
const PROMO_PORTES_OUVERTES_START = new Date('2026-09-03T00:00:00+02:00');
const PROMO_PORTES_OUVERTES_END = new Date('2026-09-21T00:00:00+02:00');
function isPromoPortesOuvertesActive() {
  const now = Date.now();
  return now >= PROMO_PORTES_OUVERTES_START.getTime() && now < PROMO_PORTES_OUVERTES_END.getTime();
}

app.set('trust proxy', 1);
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.disable('x-powered-by');

app.use(helmet({
  contentSecurityPolicy: isProd ? {
    useDefaults: true,
    directives: {
      'default-src': ["'self'"],
      'script-src': ["'self'", 'https://www.googletagmanager.com'],
      'style-src': ["'self'", 'https://fonts.googleapis.com'],
      'font-src': ["'self'", 'https://fonts.gstatic.com', 'data:'],
      'img-src': ["'self'", 'data:', 'https:'],
      'connect-src': ["'self'", 'https://www.google-analytics.com', 'https://*.google-analytics.com', 'https://*.analytics.google.com', 'https://www.googletagmanager.com'],
      'object-src': ["'none'"],
      'frame-ancestors': ["'none'"],
      'base-uri': ["'self'"],
      'form-action': ["'self'"]
    }
  } : false,
  referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
  crossOriginEmbedderPolicy: false
}));

app.use(compression());
app.use(hpp());
app.use(express.urlencoded({ extended: false, limit: '32kb' }));
app.use(express.json({ limit: '32kb' }));
app.use(cookieParser(process.env.COOKIE_SECRET || 'change-me-in-env'));

app.use(express.static(path.join(__dirname, 'public'), {
  maxAge: isProd ? '30d' : 0,
  etag: true
}));

app.use('/vendor/leaflet', express.static(
  path.join(__dirname, 'node_modules', 'leaflet', 'dist'),
  { maxAge: isProd ? '365d' : 0, etag: true, immutable: isProd }
));

const csrfProtection = csrf({
  cookie: {
    key: '_csrf',
    httpOnly: true,
    sameSite: 'strict',
    secure: isProd
  }
});

const contactLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: 'Trop de tentatives. Réessayez plus tard.'
});

const NAV = [
  { href: '/concept', label: 'Concept' },
  { href: '/cours', label: 'Les cours' },
  { href: '/studio', label: 'Le studio' },
  { href: '/equipe', label: 'L’équipe' },
  { href: '/tarifs', label: 'Tarifs' },
  { href: '/faq', label: 'FAQ' },
  { href: '/contact', label: 'Contact' }
];

app.use((req, res, next) => {
  res.locals.nav = NAV;
  res.locals.currentPath = req.path;
  res.locals.siteUrl = SITE_URL;
  res.locals.canonical = SITE_URL + req.path.replace(/\/$/, '') || SITE_URL;
  res.locals.gaId = GA_ID;
  res.locals.contactPhone = CONTACT_PHONE;
  res.locals.year = new Date().getFullYear();
  res.locals.devReload = !isProd;
  next();
});

function render(view, meta) {
  return (req, res) => {
    res.render(view, {
      title: meta.title,
      description: meta.description,
      ogImage: meta.ogImage || '/images/index/main.jpeg'
    });
  };
}

app.get('/', render('index', {
  title: 'Pilates Reformer Paris 4 · Breathe Studio Bastille',
  description: 'Studio de Pilates Reformer intimiste au cœur de Paris 4 (Bastille / Marais). Cours en petit groupe, tous niveaux. Move. Breathe. Reconnect.'
}));

app.get('/concept', render('concept', {
  title: 'Notre concept de Pilates Reformer · Breathe Studio Paris',
  description: 'Le souffle, le mouvement, l’essentiel. Découvrez le concept de Breathe Studio, un lieu intimiste à Paris pensé pour ralentir et se recentrer.'
}));

app.get('/cours', (req, res) => {
  res.render('cours', {
    title: 'Cours de Pilates Reformer à Paris · Breathe Studio',
    description: 'Cours Reformer Essentiel, Renforcement, Sculpt et Douceur. Petits groupes, tous niveaux, studio Pilates Reformer Paris 4 Bastille.',
    ogImage: '/images/index/main.jpeg',
    courses: courses.readAll(),
    levelLabel: courses.levelLabel
  });
});

app.get('/studio', render('studio', {
  title: 'Studio Pilates Reformer Paris Bastille · Breathe Studio',
  description: 'Un espace apaisant et intimiste au cœur de Paris 4. Reformers haut de gamme, lumière, harmonie. Découvrez le studio Breathe à Bastille.'
}));

app.get('/equipe', render('equipe', {
  title: 'L’équipe d’instructeurs · Breathe Studio Paris',
  description: 'Une équipe bienveillante et certifiée pour vous accompagner dans votre pratique du Pilates Reformer à Paris. Faites connaissance avec Breathe Studio.'
}));

app.get('/tarifs', (req, res) => {
  res.render('tarifs', {
    title: 'Tarifs Pilates Reformer Paris · Breathe Studio',
    description: 'Découvrez nos tarifs et formules de Pilates Reformer : cartes, abonnements et cours privés. Studio Breathe, Paris 4 Bastille.',
    ogImage: '/images/index/main.jpeg',
    promoActive: isPromoPortesOuvertesActive()
  });
});

app.get('/faq', (req, res) => {
  res.render('faq', {
    title: 'FAQ Pilates Reformer Paris · Breathe Studio',
    description: 'Vos questions sur le Pilates Reformer : niveaux, réservations, tarifs, accès. Studio Breathe, 21 Bd Henri IV, Paris 4 Bastille.',
    ogImage: '/images/index/main.jpeg',
    faqItems
  });
});

app.get('/contact', csrfProtection, (req, res) => {
  res.render('contact', {
    title: 'Contact · Breathe Studio Pilates Reformer Paris 4',
    description: 'Contactez Breathe Studio, studio de Pilates Reformer au 21 Bd Henri IV, Paris 4 Bastille. Informations, réservations et accès.',
    csrfToken: req.csrfToken(),
    formData: {},
    errors: [],
    success: false
  });
});

app.post(
  '/contact',
  contactLimiter,
  csrfProtection,
  [
    body('website').isEmpty().withMessage('bot'),
    body('name').trim().isLength({ min: 2, max: 50 }).escape()
      .withMessage('Nom invalide (2 à 50 caractères).'),
    body('email').trim().isEmail().isLength({ max: 100 }).normalizeEmail()
      .withMessage('Email invalide (max 100 caractères).'),
    body('subject').trim().isLength({ min: 2, max: 100 }).escape()
      .withMessage('Sujet invalide (2 à 100 caractères).'),
    body('message').trim().isLength({ min: 10, max: 1000 }).escape()
      .withMessage('Message trop court ou trop long (10 à 1000 caractères).'),
    body('consent').equals('on').withMessage('Veuillez accepter le traitement de vos données.')
  ],
  async (req, res) => {
    const result = validationResult(req);
    const formData = {
      name: req.body.name,
      email: req.body.email,
      subject: req.body.subject,
      message: req.body.message,
      consent: req.body.consent
    };

    if (!result.isEmpty()) {
      const errors = result.array().filter(e => e.msg !== 'bot');
      return res.status(400).render('contact', {
        title: 'Contact — Breathe Studio',
        description: 'Contactez Breathe Studio.',
        csrfToken: req.csrfToken(),
        formData,
        errors,
        success: false
      });
    }

    try {
      if (process.env.SMTP_HOST) {
        const transporter = nodemailer.createTransport({
          host: process.env.SMTP_HOST,
          port: Number(process.env.SMTP_PORT || 587),
          secure: process.env.SMTP_SECURE === 'true',
          auth: process.env.SMTP_USER ? {
            user: process.env.SMTP_USER,
            pass: process.env.SMTP_PASS
          } : undefined
        });

        await transporter.sendMail({
          from: process.env.MAIL_FROM || '"Breathe Studio" <no-reply@breathestudio.fr>',
          to: process.env.MAIL_TO || 'contact@breathestudio.fr',
          replyTo: formData.email,
          subject: `[Contact Breathe Studio] ${formData.subject}`,
          text:
            `Nom: ${formData.name}\n` +
            `Email: ${formData.email}\n\n` +
            `${formData.message}`
        });
      } else {
        console.log('[contact] (SMTP non configuré) message reçu de', formData.email);
      }

      return res.render('contact', {
        title: 'Message envoyé — Breathe Studio',
        description: 'Message envoyé à Breathe Studio.',
        csrfToken: req.csrfToken(),
        formData: {},
        errors: [],
        success: true
      });
    } catch (err) {
      console.error('[contact] erreur envoi', err);
      return res.status(500).render('contact', {
        title: 'Contact — Breathe Studio',
        description: 'Contactez Breathe Studio.',
        csrfToken: req.csrfToken(),
        formData,
        errors: [{ msg: 'Une erreur est survenue. Merci de réessayer plus tard.' }],
        success: false
      });
    }
  }
);

app.get('/robots.txt', (req, res) => {
  res.type('text/plain').send(
    `User-agent: *\nAllow: /\nSitemap: ${SITE_URL}/sitemap.xml\n`
  );
});

app.get('/sitemap.xml', (req, res) => {
  const lastmod = new Date().toISOString().slice(0, 10);
  const urls = ['/', ...NAV.map(n => n.href)];
  const xml =
    '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    urls.map(u =>
      `  <url><loc>${SITE_URL}${u}</loc><lastmod>${lastmod}</lastmod><changefreq>monthly</changefreq><priority>${u === '/' ? '1.0' : '0.7'}</priority></url>`
    ).join('\n') +
    '\n</urlset>\n';
  res.type('application/xml').send(xml);
});

app.get('/mentions-legales', render('mentions-legales', {
  title: 'Mentions légales · Breathe Studio',
  description: 'Mentions légales du site Breathe Studio, studio de Pilates Reformer à Paris.'
}));

app.get('/politique-confidentialite', render('politique-confidentialite', {
  title: 'Politique de confidentialité · Breathe Studio',
  description: 'Politique de confidentialité et gestion des données personnelles du site Breathe Studio.'
}));

admin.mountAdmin(app, csrfProtection);

app.use((req, res) => {
  res.status(404).render('404', {
    title: 'Page introuvable — Breathe Studio',
    description: 'La page demandée est introuvable.'
  });
});

app.use((err, req, res, _next) => {
  if (err.code === 'EBADCSRFTOKEN') {
    return res.status(403).render('404', {
      title: 'Session expirée — Breathe Studio',
      description: 'Session expirée, merci de réessayer.'
    });
  }
  console.error(err);
  res.status(500).render('404', {
    title: 'Erreur — Breathe Studio',
    description: 'Une erreur est survenue.'
  });
});

app.listen(PORT, () => {
  console.log(`Breathe Studio prêt sur http://localhost:${PORT} (NODE_ENV=${process.env.NODE_ENV || 'development'}, SITE_URL=${SITE_URL})`);
});
