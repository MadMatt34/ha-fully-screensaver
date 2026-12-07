# Architecture et compatibilité

## Flux de données

1. La page ouvre `/api/websocket` sur l'origine Home Assistant qui l'a servie.
2. Elle s'authentifie avec le token longue durée de l'utilisateur dédié.
3. Elle demande `auth/current_user` afin de fournir à Jinja le même nom d'utilisateur que la carte Markdown officielle.
4. Elle lit la configuration du dashboard avec `lovelace/config`, puis sélectionne la vue et la carte Markdown.
5. Elle transmet le champ `content` à `render_template`, avec `config`, `user`, `entity_ids` et `strict: true`.
6. Home Assistant renvoie le résultat initial puis les changements issus du suivi des dépendances du template.
7. La page convertit le Markdown rendu en DOM avec une liste d'éléments autorisés, sans `innerHTML`.
8. La configuration Lovelace est relue toutes les cinq minutes pour repérer les changements de carte ou de contenu. Ce rafraîchissement ne recharge pas le document et ne coupe pas le Pixel Shift.

## API et statut de compatibilité

- `/api/websocket` : endpoint WebSocket natif de Home Assistant.
- `auth/current_user` : commande native du WebSocket Core.
- `render_template` : commande native du WebSocket Core, utilisée par la carte Markdown officielle pour évaluer son contenu et suivre ses dépendances.
- `lovelace/config` : commande WebSocket native fournie par l'intégration Lovelace du Core. Elle renvoie la configuration d'un dashboard en mode UI/stockage. Le frontend officiel l'utilise également.

**Réserve :** `lovelace/config` est une commande interne au frontend/Core et ne possède pas de contrat public documenté garantissant sa stabilité pour les clients externes. Elle peut évoluer lors d'une mise à jour Home Assistant. Ce projet n'utilise ni fichier `.storage`, ni accès SQL, ni intégration tierce, mais il dépend de cette commande native non garantie.

Le code a été vérifié sur les sources Home Assistant Core `2026.12.0` :

- [`homeassistant/components/lovelace/websocket.py` – 2026.12.0](https://github.com/home-assistant/core/blob/2026.12.0/homeassistant/components/lovelace/websocket.py)
- [`homeassistant/components/websocket_api/commands.py` – 2026.12.0](https://github.com/home-assistant/core/blob/2026.12.0/homeassistant/components/websocket_api/commands.py)
- [`hui-markdown-card.ts` – frontend](https://github.com/home-assistant/frontend/blob/dev/src/panels/lovelace/cards/hui-markdown-card.ts)

## Templates dynamiques

Le navigateur ne tente pas d'interpréter Jinja. Il transmet le texte de la carte à Home Assistant avec la commande `render_template`. La souscription reçoit ensuite les nouvelles valeurs lorsque les entités suivies par le template changent, et aussi pour les dépendances temporelles prises en charge par le moteur de templates.

Le champ `entity_id` de la carte est transmis en tant que `entity_ids`, comme le fait le frontend Home Assistant. Les variables Jinja `config` et `user` sont fournies comme dans la carte Markdown du frontend.

La page ne force pas de rafraîchissement périodique des valeurs. Seule la configuration Lovelace est relue périodiquement (5 minutes) pour détecter les modifications de la carte. Lorsqu'une modification est détectée, l'ancienne souscription de template est remplacée.

## Rendu Markdown autonome

Le projet ne charge aucune bibliothèque JavaScript à partir d'un CDN. Le rendu crée les éléments DOM explicitement et n'utilise pas `innerHTML` pour le contenu du dashboard.

Syntaxe actuellement prise en charge :

- Titres Markdown `#` à `######`.
- Paragraphes et retours à la ligne (`breaks: true`, comme la carte HA).
- Gras, italique, barré et code inline.
- Liens et images HTTP(S), liens `mailto:`.
- Listes ordonnées et non ordonnées simples.
- Citations, séparateurs et blocs de code clôturés.
- Tableaux GFM avec alignement des colonnes.
- Balises `ha-icon`, `ha-alert` et `br` interprétées de façon restreinte.

Limites : listes imbriquées, liens de référence, cases à cocher, HTML arbitraire, éléments personnalisés HA, `ha-qr-code`, diagrammes Mermaid et icônes MDI complètes ne sont pas reproduits. Les icônes `ha-icon` sont représentées par un symbole générique dont l'attribut `icon` est conservé dans l'info-bulle. Le HTML non explicitement autorisé est rendu comme texte.

Ce moteur ne doit pas être considéré comme un remplacement universel du composant frontend HA. Pour une carte qui dépend fortement de HTML ou d'éléments HA personnalisés, il faudra étendre le parseur avec des éléments strictement autorisés et des tests associés.

## Sécurité du token

Le token est conservé dans `localStorage` sous l'origine de la page. Aucun token n'est inclus dans l'URL, les paramètres de configuration, le dépôt ou les journaux. Aucun script tiers ou CDN n'est chargé.

Le stockage local reste lisible par tout script exécuté sur la même origine. Il faut donc conserver un compte non administrateur dédié, limiter ses permissions, utiliser HTTPS et révoquer le token si la tablette est perdue ou compromise. Le dossier `/config/www` est servi sous `/local/` et ne doit contenir aucun secret.
