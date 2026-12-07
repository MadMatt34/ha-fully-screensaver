# Home Assistant – Fully Screensaver

Page Web autonome pour afficher une carte Markdown d'un dashboard Home Assistant dans **Fully Kiosk Browser**, sans iframe et sans intégration Home Assistant tierce.

La configuration Lovelace reste la source du contenu. Home Assistant exécute les templates Jinja ; la page reçoit le résultat par WebSocket et le met à jour sans recharger l'écran. Un Pixel Shift indépendant déplace légèrement l'affichage pour éviter de laisser les mêmes pixels immobiles.

- [Installation](docs/INSTALLATION_FR.md)
- [Fonctionnement et compatibilité](docs/ARCHITECTURE_FR.md)
- [Sécurité](SECURITY.md)
- [English documentation](README_EN.md)

## Fonctionnalités

- Lecture d'un dashboard en mode stockage/UI avec la commande WebSocket native `lovelace/config`.
- Sélection d'une vue et d'une carte Markdown, y compris dans les conteneurs Lovelace courants.
- Rendu des templates par la commande WebSocket Core `render_template`.
- Mises à jour en direct quand les entités référencées par le template changent.
- Détection des modifications de configuration du dashboard par relecture périodique (toutes les 5 minutes par défaut).
- Pixel Shift paramétrable : intervalle de 10 à 3 600 secondes et amplitude de 1 à 10 pixels.
- Reconnexion WebSocket automatique avec temporisation progressive.
- Token conservé dans le stockage local du navigateur ; aucun secret dans les fichiers ou l'URL.
- Aucun script ni service tiers chargé depuis un CDN ; pas d'iframe.

## Limites à connaître

Cette première version utilise un petit moteur Markdown autonome et sécurisé, pas le composant frontend complet de Home Assistant. Il prend en charge les titres, paragraphes, retours à la ligne, listes simples, tableaux GFM, citations, blocs de code, emphase, liens, images, séparateurs, ainsi que des rendus de remplacement pour `ha-icon` et `ha-alert`.

Les éléments suivants ne sont pas reproduits à l'identique : icônes MDI (elles sont remplacées par un symbole générique avec leur nom en info-bulle), éléments personnalisés HA, Mermaid, QR codes, HTML arbitraire, listes imbriquées et certaines extensions Markdown. Le HTML arbitraire est volontairement affiché comme du texte pour éviter l'injection de contenu actif. **Il faudra vérifier le rendu avec le contenu réel de la carte avant de considérer cette version comme finalisée.**

La lecture de la configuration UI repose sur `lovelace/config`, une commande WebSocket native du Core également utilisée par le frontend officiel, mais qui n'est pas documentée comme contrat public stable pour les clients externes. Voir [Architecture et compatibilité](docs/ARCHITECTURE_FR.md).

## Démarrage rapide

1. Copier le contenu du dépôt dans `/config/www/fully-screensaver/`.
2. Ouvrir `https://ADRESSE-HA/local/fully-screensaver/index.html` dans Fully Kiosk.
3. Créer un utilisateur Home Assistant dédié non administrateur, autorisé à consulter le dashboard et les entités nécessaires.
4. Créer un token longue durée pour cet utilisateur.
5. Dans les paramètres de la page, renseigner le `url_path` du dashboard, le chemin de la vue, l'index de la carte Markdown et le token.
6. Dans Fully Kiosk, utiliser cette URL comme **Screensaver Wallpaper URL**.

Guide détaillé : [docs/INSTALLATION_FR.md](docs/INSTALLATION_FR.md).

## Développement

Prérequis : Node.js 22 ou 24.

```bash
npm test
npm run check
```

Le dépôt ne nécessite aucune dépendance npm à installer.
