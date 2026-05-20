'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const slugify = require('slugify');

const DATA_FILE = path.join(__dirname, '..', 'data', 'courses.json');
const IMAGES_DIR = path.join(__dirname, '..', 'public', 'images', 'courses');

const LEVELS = [
  { value: 'tous-niveaux',         label: 'Tous niveaux' },
  { value: 'debutant',             label: 'Débutant' },
  { value: 'intermediaire',        label: 'Intermédiaire' },
  { value: 'intermediaire-avance', label: 'Intermédiaire / Avancé' },
  { value: 'avance',               label: 'Avancé' }
];
const LEVEL_VALUES = LEVELS.map(l => l.value);

function levelLabel(value) {
  const l = LEVELS.find(x => x.value === value);
  return l ? l.label : value;
}

function ensureFsLayout() {
  if (!fs.existsSync(IMAGES_DIR)) {
    fs.mkdirSync(IMAGES_DIR, { recursive: true });
  }
  if (!fs.existsSync(DATA_FILE)) {
    fs.writeFileSync(DATA_FILE, '[]\n', 'utf8');
  }
}

function readAll() {
  ensureFsLayout();
  const raw = fs.readFileSync(DATA_FILE, 'utf8');
  const list = JSON.parse(raw);
  return list.sort((a, b) => (a.order || 0) - (b.order || 0));
}

function writeAll(list) {
  ensureFsLayout();
  const tmp = DATA_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(list, null, 2) + '\n', 'utf8');
  fs.renameSync(tmp, DATA_FILE);
}

function findById(id) {
  return readAll().find(c => c.id === id) || null;
}

function makeId(title) {
  const base = slugify(title || '', { lower: true, strict: true, locale: 'fr' }).slice(0, 60) || 'cours';
  const list = readAll();
  let id = base;
  let n = 2;
  while (list.some(c => c.id === id)) {
    id = `${base}-${n++}`;
  }
  return id;
}

function nextOrder() {
  const list = readAll();
  return list.length ? Math.max(...list.map(c => c.order || 0)) + 1 : 1;
}

function create({ title, description, level, image }) {
  const list = readAll();
  const id = makeId(title);
  const course = {
    id,
    title: String(title).trim(),
    description: String(description).trim(),
    level: LEVEL_VALUES.includes(level) ? level : LEVEL_VALUES[0],
    image: image || '',
    order: nextOrder()
  };
  list.push(course);
  writeAll(list);
  return course;
}

function update(id, patch) {
  const list = readAll();
  const idx = list.findIndex(c => c.id === id);
  if (idx === -1) return null;
  const cur = list[idx];
  const next = {
    ...cur,
    title:       patch.title       !== undefined ? String(patch.title).trim()       : cur.title,
    description: patch.description !== undefined ? String(patch.description).trim() : cur.description,
    level:       patch.level && LEVEL_VALUES.includes(patch.level) ? patch.level    : cur.level,
    image:       patch.image       !== undefined ? patch.image                       : cur.image,
    order:       patch.order       !== undefined ? Number(patch.order) || cur.order : cur.order
  };
  list[idx] = next;
  writeAll(list);
  return next;
}

function remove(id) {
  const list = readAll();
  const item = list.find(c => c.id === id);
  if (!item) return false;
  if (item.image) {
    deleteImageFile(item.image);
  }
  writeAll(list.filter(c => c.id !== id));
  return true;
}

function deleteImageFile(publicPath) {
  if (!publicPath || typeof publicPath !== 'string') return;
  if (!publicPath.startsWith('/images/courses/')) return;
  const filename = path.basename(publicPath);
  const full = path.join(IMAGES_DIR, filename);
  // path traversal guard
  if (!full.startsWith(IMAGES_DIR + path.sep)) return;
  if (fs.existsSync(full)) {
    try { fs.unlinkSync(full); } catch (_) { /* ignore */ }
  }
}

function generateImageFilename(originalName) {
  const ext = (path.extname(originalName || '').toLowerCase().match(/^\.(jpe?g|png|webp)$/) || ['.jpg'])[0];
  const rand = crypto.randomBytes(6).toString('hex');
  return `${Date.now()}-${rand}${ext}`;
}

module.exports = {
  LEVELS,
  LEVEL_VALUES,
  IMAGES_DIR,
  levelLabel,
  ensureFsLayout,
  readAll,
  findById,
  create,
  update,
  remove,
  deleteImageFile,
  generateImageFilename
};
