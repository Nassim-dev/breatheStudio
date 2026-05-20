'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const DATA_FILE = path.join(__dirname, '..', 'data', 'page-images.json');
const IMAGES_DIR = path.join(__dirname, '..', 'public', 'images', 'pages');
const PUBLIC_PREFIX = '/images/pages/';

const SLOTS = [
  // Marque
  { id: 'brand.logo-dark',  page: 'Marque',   label: 'Logo principal (fond clair)',                ratio: 'auto', fallback: 'none' },
  { id: 'brand.logo-light', page: 'Marque',   label: 'Logo secondaire (fond sombre)',              ratio: 'auto', fallback: 'none' },

  // Accueil
  { id: 'index.vision',     page: 'Accueil',  label: 'Bloc "Notre vision"',                        ratio: '4/3', fallback: 'linear-gradient(160deg, #b89a78, #6b4a2e)' },

  // Concept
  { id: 'concept.banner',   page: 'Concept',  label: 'Bandeau plein-largeur',                      ratio: '16/7', fallback: 'linear-gradient(120deg, #b89a78, #d6c3a8)' },
  { id: 'concept.vision',   page: 'Concept',  label: 'Bloc "Notre vision"',                        ratio: '4/3', fallback: 'linear-gradient(160deg, #8a6f55, #4a3525)' },

  // Studio
  { id: 'studio.hero',      page: 'Studio',   label: 'Image principale du studio',                 ratio: '4/3', fallback: 'linear-gradient(135deg, #d6c3a8, #6b4a2e)' },
  { id: 'studio.detail-1',  page: 'Studio',   label: 'Ambiance — détail 1',                        ratio: '1/1', fallback: 'linear-gradient(135deg, #d6c3a8, #b89a78)' },
  { id: 'studio.detail-2',  page: 'Studio',   label: 'Ambiance — détail 2',                        ratio: '1/1', fallback: 'linear-gradient(160deg, #c9b89a, #8a6f55)' },
  { id: 'studio.detail-3',  page: 'Studio',   label: 'Ambiance — détail 3',                        ratio: '1/1', fallback: 'linear-gradient(120deg, #b89a78, #6b4a2e)' },
  { id: 'studio.detail-4',  page: 'Studio',   label: 'Ambiance — détail 4',                        ratio: '1/1', fallback: 'linear-gradient(135deg, #e0d2b9, #a8896a)' },
  { id: 'studio.equipment', page: 'Studio',   label: 'Confort & équipements',                      ratio: '4/3', fallback: 'linear-gradient(135deg, #d6c3a8, #8a6f55)' },

  // Équipe
  { id: 'equipe.hero',      page: 'Équipe',   label: 'Image principale de l\'équipe',              ratio: '4/3', fallback: 'linear-gradient(135deg, #d6c3a8, #a8896a)' },
  { id: 'equipe.widiane',   page: 'Équipe',   label: 'Portrait — Widiane',                         ratio: '4/5', fallback: 'linear-gradient(160deg, #c9b89a, #4a3525)' },
  { id: 'equipe.camille',   page: 'Équipe',   label: 'Portrait — Camille',                         ratio: '4/5', fallback: 'linear-gradient(160deg, #b89a78, #3a2a1c)' },
  { id: 'equipe.marine',    page: 'Équipe',   label: 'Portrait — Marine',                          ratio: '4/5', fallback: 'linear-gradient(160deg, #d6c3a8, #6b4a2e)' },
  { id: 'equipe.chloe',     page: 'Équipe',   label: 'Portrait — Chloé',                           ratio: '4/5', fallback: 'linear-gradient(160deg, #a8896a, #4a3525)' },
  { id: 'equipe.approach',  page: 'Équipe',   label: 'Bloc "Notre approche"',                      ratio: '4/3', fallback: 'linear-gradient(135deg, #d6c3a8, #8a6f55)' },

  // Cours
  { id: 'cours.hero',       page: 'Cours',    label: 'Image principale des cours',                 ratio: '4/3', fallback: 'linear-gradient(135deg, #d6c3a8, #8a6f55)' },

  // Tarifs
  { id: 'tarifs.hero',      page: 'Tarifs',   label: 'Image principale des tarifs',                ratio: '4/3', fallback: 'linear-gradient(135deg, #d6c3a8, #8a6f55)' },

  // Contact
  { id: 'contact.hero',     page: 'Contact',  label: 'Image principale du contact',                ratio: '4/3', fallback: 'linear-gradient(135deg, #d6c3a8, #6b4a2e)' }
];

const SLOT_IDS = SLOTS.map(s => s.id);
const SLOT_MAP = Object.fromEntries(SLOTS.map(s => [s.id, s]));

function ensureFsLayout() {
  if (!fs.existsSync(IMAGES_DIR)) {
    fs.mkdirSync(IMAGES_DIR, { recursive: true });
  }
  if (!fs.existsSync(DATA_FILE)) {
    fs.writeFileSync(DATA_FILE, '{}\n', 'utf8');
  }
}

function readAll() {
  ensureFsLayout();
  const raw = fs.readFileSync(DATA_FILE, 'utf8');
  let map;
  try { map = JSON.parse(raw); } catch (_) { map = {}; }
  const out = {};
  for (const id of SLOT_IDS) {
    if (map[id] && typeof map[id] === 'string') out[id] = map[id];
  }
  return out;
}

function writeAll(map) {
  ensureFsLayout();
  const tmp = DATA_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(map, null, 2) + '\n', 'utf8');
  fs.renameSync(tmp, DATA_FILE);
}

function isValidSlot(slot) {
  return SLOT_IDS.includes(slot);
}

function setSlot(slot, publicPath) {
  if (!isValidSlot(slot)) return false;
  const map = readAll();
  map[slot] = publicPath;
  writeAll(map);
  return true;
}

function clearSlot(slot) {
  if (!isValidSlot(slot)) return null;
  const map = readAll();
  const prev = map[slot];
  delete map[slot];
  writeAll(map);
  return prev || null;
}

function deleteImageFile(publicPath) {
  if (!publicPath || typeof publicPath !== 'string') return;
  if (!publicPath.startsWith(PUBLIC_PREFIX)) return;
  const filename = path.basename(publicPath);
  const full = path.join(IMAGES_DIR, filename);
  if (!full.startsWith(IMAGES_DIR + path.sep)) return;
  if (fs.existsSync(full)) {
    try { fs.unlinkSync(full); } catch (_) { /* ignore */ }
  }
}

function generateFilename(slot, originalName) {
  const ext = (path.extname(originalName || '').toLowerCase().match(/^\.(jpe?g|png|webp)$/) || ['.jpg'])[0];
  const rand = crypto.randomBytes(5).toString('hex');
  const safeSlot = slot.replace(/[^a-z0-9_-]/gi, '_');
  return `${safeSlot}-${Date.now()}-${rand}${ext}`;
}

function bgStyle(map, slot) {
  const url = map && map[slot];
  const def = SLOT_MAP[slot];
  if (url) {
    return `background-image: url('${url}'); background-size: cover; background-position: center;`;
  }
  if (def && def.fallback && def.fallback !== 'none') {
    return `background-image: ${def.fallback};`;
  }
  return '';
}

function urlOf(map, slot) {
  return (map && map[slot]) || null;
}

function slotsByPage() {
  const groups = new Map();
  for (const s of SLOTS) {
    if (!groups.has(s.page)) groups.set(s.page, []);
    groups.get(s.page).push(s);
  }
  return Array.from(groups.entries()).map(([page, items]) => ({ page, items }));
}

module.exports = {
  SLOTS,
  SLOT_IDS,
  SLOT_MAP,
  IMAGES_DIR,
  PUBLIC_PREFIX,
  ensureFsLayout,
  readAll,
  isValidSlot,
  setSlot,
  clearSlot,
  deleteImageFile,
  generateFilename,
  bgStyle,
  urlOf,
  slotsByPage
};
