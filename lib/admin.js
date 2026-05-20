'use strict';

const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const multer = require('multer');
const { body, validationResult } = require('express-validator');
const rateLimit = require('express-rate-limit');

const courses = require('./courses');
const pageImages = require('./pageImages');

const SESSION_COOKIE = 'breathe_admin';
const SESSION_MAX_AGE = 7 * 24 * 60 * 60 * 1000; // 7 jours

function timingSafeEqual(a, b) {
  const ba = Buffer.from(String(a));
  const bb = Buffer.from(String(b));
  if (ba.length !== bb.length) return false;
  return crypto.timingSafeEqual(ba, bb);
}

function isAuthed(req) {
  return req.signedCookies && req.signedCookies[SESSION_COOKIE] === '1';
}

function requireAuth(req, res, next) {
  if (isAuthed(req)) return next();
  res.redirect('/admin/login');
}

function setAdminLocals(req, res, next) {
  res.locals.isAdmin = isAuthed(req);
  next();
}

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: 'Trop de tentatives de connexion. Réessayez plus tard.'
});

// --- Image upload ---
const ALLOWED_MIME = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB

const upload = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => {
      courses.ensureFsLayout();
      cb(null, courses.IMAGES_DIR);
    },
    filename: (req, file, cb) => {
      cb(null, courses.generateImageFilename(file.originalname));
    }
  }),
  limits: { fileSize: MAX_IMAGE_BYTES, files: 1 },
  fileFilter: (req, file, cb) => {
    if (!ALLOWED_MIME.includes(file.mimetype)) {
      return cb(new Error('Type de fichier non autorisé (JPG, PNG, WEBP uniquement).'));
    }
    cb(null, true);
  }
}).single('image');

function uploadImage(req, res, next) {
  upload(req, res, (err) => {
    if (err) {
      req.uploadError = err.message || 'Erreur lors de l’upload.';
    }
    next();
  });
}

// --- Page images upload (one per slot) ---
const uploadPageImage = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => {
      pageImages.ensureFsLayout();
      cb(null, pageImages.IMAGES_DIR);
    },
    filename: (req, file, cb) => {
      cb(null, pageImages.generateFilename(req.params.slot, file.originalname));
    }
  }),
  limits: { fileSize: MAX_IMAGE_BYTES, files: 1 },
  fileFilter: (req, file, cb) => {
    if (!pageImages.isValidSlot(req.params.slot)) {
      return cb(new Error('Emplacement inconnu.'));
    }
    if (!ALLOWED_MIME.includes(file.mimetype)) {
      return cb(new Error('Type de fichier non autorisé (JPG, PNG, WEBP uniquement).'));
    }
    cb(null, true);
  }
}).single('image');

function uploadPageImageMw(req, res, next) {
  uploadPageImage(req, res, (err) => {
    if (err) {
      req.uploadError = err.message || 'Erreur lors de l’upload.';
    }
    next();
  });
}

// --- Routes ---
function mountAdmin(app, csrfProtection) {
  app.use('/admin', setAdminLocals);

  app.get('/admin/login', csrfProtection, (req, res) => {
    if (isAuthed(req)) return res.redirect('/admin');
    res.render('admin/login', {
      title: 'Connexion — Admin Breathe',
      description: 'Espace administrateur',
      csrfToken: req.csrfToken(),
      error: null,
      layoutBare: true
    });
  });

  app.post('/admin/login',
    loginLimiter,
    csrfProtection,
    body('password').isString().isLength({ min: 1, max: 200 }),
    (req, res) => {
      const expected = process.env.ADMIN_PASSWORD || '';
      const got = String(req.body.password || '');
      const ok = expected.length > 0 && timingSafeEqual(got, expected);
      if (!ok) {
        return res.status(401).render('admin/login', {
          title: 'Connexion — Admin Breathe',
          description: 'Espace administrateur',
          csrfToken: req.csrfToken(),
          error: 'Mot de passe incorrect.',
          layoutBare: true
        });
      }
      res.cookie(SESSION_COOKIE, '1', {
        signed: true,
        httpOnly: true,
        sameSite: 'strict',
        secure: process.env.NODE_ENV === 'production',
        maxAge: SESSION_MAX_AGE
      });
      res.redirect('/admin');
    }
  );

  app.post('/admin/logout', csrfProtection, (req, res) => {
    res.clearCookie(SESSION_COOKIE);
    res.redirect('/admin/login');
  });

  app.get('/admin', requireAuth, csrfProtection, (req, res) => {
    res.render('admin/dashboard', {
      title: 'Admin — Cours',
      description: 'Gérer les cours',
      csrfToken: req.csrfToken(),
      courses: courses.readAll(),
      levelLabel: courses.levelLabel,
      flash: req.query.flash || null,
      layoutBare: true
    });
  });

  app.get('/admin/cours/nouveau', requireAuth, csrfProtection, (req, res) => {
    res.render('admin/course-form', {
      title: 'Nouveau cours — Admin',
      description: 'Ajouter un cours',
      csrfToken: req.csrfToken(),
      levels: courses.LEVELS,
      course: { title: '', description: '', level: courses.LEVEL_VALUES[0], image: '' },
      mode: 'create',
      errors: [],
      layoutBare: true
    });
  });

  app.post('/admin/cours',
    requireAuth,
    uploadImage,
    csrfProtection,
    [
      body('title').trim().isLength({ min: 2, max: 80 }).withMessage('Titre requis (2 à 80 caractères).'),
      body('description').trim().isLength({ min: 5, max: 400 }).withMessage('Description requise (5 à 400 caractères).'),
      body('level').isIn(courses.LEVEL_VALUES).withMessage('Niveau invalide.')
    ],
    (req, res) => {
      const result = validationResult(req);
      const errors = result.array();
      if (req.uploadError) errors.push({ msg: req.uploadError });
      if (errors.length) {
        if (req.file) courses.deleteImageFile('/images/courses/' + req.file.filename);
        return res.status(400).render('admin/course-form', {
          title: 'Nouveau cours — Admin',
          description: 'Ajouter un cours',
          csrfToken: req.csrfToken(),
          levels: courses.LEVELS,
          course: { title: req.body.title || '', description: req.body.description || '', level: req.body.level || courses.LEVEL_VALUES[0], image: '' },
          mode: 'create',
          errors,
          layoutBare: true
        });
      }
      const image = req.file ? '/images/courses/' + req.file.filename : '';
      courses.create({
        title: req.body.title,
        description: req.body.description,
        level: req.body.level,
        image
      });
      res.redirect('/admin?flash=created');
    }
  );

  app.get('/admin/cours/:id/edit', requireAuth, csrfProtection, (req, res) => {
    const c = courses.findById(req.params.id);
    if (!c) return res.redirect('/admin');
    res.render('admin/course-form', {
      title: `Éditer ${c.title} — Admin`,
      description: 'Modifier un cours',
      csrfToken: req.csrfToken(),
      levels: courses.LEVELS,
      course: c,
      mode: 'edit',
      errors: [],
      layoutBare: true
    });
  });

  app.post('/admin/cours/:id',
    requireAuth,
    uploadImage,
    csrfProtection,
    [
      body('title').trim().isLength({ min: 2, max: 80 }).withMessage('Titre requis (2 à 80 caractères).'),
      body('description').trim().isLength({ min: 5, max: 400 }).withMessage('Description requise (5 à 400 caractères).'),
      body('level').isIn(courses.LEVEL_VALUES).withMessage('Niveau invalide.')
    ],
    (req, res) => {
      const c = courses.findById(req.params.id);
      if (!c) return res.redirect('/admin');

      const result = validationResult(req);
      const errors = result.array();
      if (req.uploadError) errors.push({ msg: req.uploadError });
      if (errors.length) {
        if (req.file) courses.deleteImageFile('/images/courses/' + req.file.filename);
        return res.status(400).render('admin/course-form', {
          title: `Éditer ${c.title} — Admin`,
          description: 'Modifier un cours',
          csrfToken: req.csrfToken(),
          levels: courses.LEVELS,
          course: { ...c, title: req.body.title, description: req.body.description, level: req.body.level },
          mode: 'edit',
          errors,
          layoutBare: true
        });
      }

      const patch = {
        title: req.body.title,
        description: req.body.description,
        level: req.body.level
      };
      if (req.file) {
        if (c.image) courses.deleteImageFile(c.image);
        patch.image = '/images/courses/' + req.file.filename;
      } else if (req.body.remove_image === '1' && c.image) {
        courses.deleteImageFile(c.image);
        patch.image = '';
      }
      courses.update(c.id, patch);
      res.redirect('/admin?flash=updated');
    }
  );

  app.post('/admin/cours/:id/delete', requireAuth, csrfProtection, (req, res) => {
    courses.remove(req.params.id);
    res.redirect('/admin?flash=deleted');
  });

  // --- Gestion des images des pages ---
  app.get('/admin/images', requireAuth, csrfProtection, (req, res) => {
    res.render('admin/images', {
      title: 'Admin — Images des pages',
      description: 'Gérer les images de chaque page',
      csrfToken: req.csrfToken(),
      groups: pageImages.slotsByPage(),
      images: pageImages.readAll(),
      flash: req.query.flash || null,
      errorSlot: req.query.errorSlot || null,
      errorMsg: req.query.errorMsg || null,
      layoutBare: true
    });
  });

  app.post('/admin/images/:slot',
    requireAuth,
    uploadPageImageMw,
    csrfProtection,
    (req, res) => {
      const slot = req.params.slot;
      if (!pageImages.isValidSlot(slot)) {
        if (req.file) {
          pageImages.deleteImageFile(pageImages.PUBLIC_PREFIX + req.file.filename);
        }
        return res.redirect('/admin/images?flash=error');
      }
      if (req.uploadError || !req.file) {
        const msg = req.uploadError || 'Aucune image reçue.';
        return res.redirect(
          '/admin/images?errorSlot=' + encodeURIComponent(slot) +
          '&errorMsg=' + encodeURIComponent(msg)
        );
      }
      const previous = pageImages.readAll()[slot];
      const publicPath = pageImages.PUBLIC_PREFIX + req.file.filename;
      pageImages.setSlot(slot, publicPath);
      if (previous && previous !== publicPath) {
        pageImages.deleteImageFile(previous);
      }
      res.redirect('/admin/images?flash=saved#slot-' + encodeURIComponent(slot));
    }
  );

  app.post('/admin/images/:slot/delete', requireAuth, csrfProtection, (req, res) => {
    const slot = req.params.slot;
    if (!pageImages.isValidSlot(slot)) return res.redirect('/admin/images');
    const previous = pageImages.clearSlot(slot);
    if (previous) pageImages.deleteImageFile(previous);
    res.redirect('/admin/images?flash=removed#slot-' + encodeURIComponent(slot));
  });
}

module.exports = { mountAdmin, requireAuth, isAuthed };
