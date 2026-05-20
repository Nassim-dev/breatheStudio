# Breathe Studio

Site vitrine du studio de Pilates Reformer **Breathe Studio**.

## Stack

- **Node.js 20** + **Express** + **EJS** (rendu serveur, bon pour SEO)
- **Helmet**, **CSRF**, **rate-limit**, **express-validator**, **HPP** pour la sécurité
- **Docker** pour le déploiement
- CSS pur avec variables globales (`:root`), pas de framework

## Démarrage local (Docker — recommandé)

```bash
cp .env.example .env
docker compose up --build
```

Puis http://localhost:4001

### Hot reload activé par défaut

- Le code source est **monté en volume** (`./server.js`, `./views`, `./public`,
  `./data`) → les modifications sont prises en compte sans rebuild.
- **nodemon** redémarre le serveur dès que `server.js` ou un fichier de
  `data/` change.
- **livereload** rafraîchit le navigateur tout seul quand tu modifies une
  vue EJS, un CSS, un JS, un SVG ou un JSON (script injecté en dev sur
  `:35729`).

Tu ne dois donc plus jamais relancer Docker manuellement pour voir tes
changements (sauf modification de `package.json` ou du `Dockerfile`).

## Démarrage local (sans Docker)

```bash
cp .env.example .env
npm install
npm run dev
```

Puis http://localhost:3001

## Sécurité formulaires

Le formulaire de contact applique :

- Protection **CSRF** (token signé dans cookie)
- **Rate limiting** (5 envois / 15 minutes / IP)
- Validation et sanitisation (**express-validator**)
- Champ honeypot anti-bot
- En-têtes **CSP**, HSTS, X-Frame-Options via **Helmet**
- Limite de taille du body (32kb)
- Cookies `HttpOnly` + `SameSite=strict` + `Secure` en prod
- Consentement RGPD explicite

## SEO

- Rendu serveur (HTML complet pour les bots)
- Balises `<title>`, `description`, `canonical`
- Open Graph + Twitter Cards
- Données structurées `HealthClub` (JSON-LD)
- `robots.txt` et `sitemap.xml` générés dynamiquement
- HTML sémantique, accessible (skip-link, aria, focus visible)

## Pages

- `/` Accueil
- `/concept` Concept
- `/cours` Les cours
- `/studio` Le studio
- `/equipe` L'équipe
- `/tarifs` Tarifs
- `/faq` FAQ
- `/contact` Contact

## Personnalisation

Toutes les variables design vivent dans `public/css/style.css` sous `:root` :
couleurs, typographie, espacements, layout.

## Images

Les visuels sont actuellement des dégradés CSS placeholders.
Remplacez-les en pointant les `background-image` vers `/images/*.jpg`
(dossier `public/images/`).
