# Installation – Home Assistant et Fully Kiosk

## 1. Copier les fichiers dans Home Assistant

Créer le dossier :

```text
/config/www/fully-screensaver/
```

Y copier les éléments suivants en conservant la structure :

```text
index.html
app.js
styles.css
src/
  config.js
  markdown.js
```

Le dossier `www` est publié par Home Assistant sous `/local/`. La page sera donc accessible à cette adresse :

```text
https://ADRESSE-HA/local/fully-screensaver/index.html
```

Utiliser le même nom d'hôte et le même schéma (HTTP ou HTTPS) que pour l'interface Home Assistant dans Fully Kiosk. Le navigateur ouvrira la connexion WebSocket sur le même hôte : `/api/websocket`.

> **Important pour un accès depuis Internet : utiliser HTTPS.** Le token est transmis à Home Assistant dans la négociation WebSocket. Ne pas exposer cette page et son token via une connexion HTTP non chiffrée.

## 2. Créer un utilisateur dédié

Dans Home Assistant :

1. Ouvrir **Paramètres → Personnes** (l'intitulé peut varier selon la version).
2. Créer un utilisateur local dédié, par exemple `screensaver`.
3. Ne pas lui donner les droits administrateur.
4. Vérifier que cet utilisateur peut ouvrir le dashboard ciblé et lire les entités utilisées par les templates de la carte.
5. Se connecter une fois avec cet utilisateur, puis créer un **token d'accès longue durée** depuis son profil.
6. Copier le token. Il ne sera plus intégralement affiché ensuite.

Les tokens longue durée sont liés à l'utilisateur qui les a créés. Ils doivent être traités comme des mots de passe et peuvent être révoqués depuis le profil.

## 3. Configurer la page

Ouvrir l'URL `/local/fully-screensaver/index.html` dans Fully Kiosk. Au premier lancement, la fenêtre de configuration s'ouvre.

Renseigner :

| Champ | Valeur | Exemple |
|---|---|---|
| URL du dashboard (`url_path`) | Segment du dashboard après l'hôte | `dashboard-screensaver` |
| Chemin de la vue | Segment correspondant à la vue | `accueil` |
| Index de la carte Markdown | Index commençant à zéro, parmi les cartes Markdown de la vue | `0` |
| Token longue durée | Token créé pour l'utilisateur dédié | (secret) |
| Intervalle Pixel Shift | Temps entre deux déplacements | `60` secondes |
| Amplitude | Déplacement maximal sur chaque axe | `3` pixels |

Pour identifier les chemins, une URL Home Assistant typique ressemble à :

```text
https://ADRESSE-HA/dashboard-screensaver/accueil
```

Dans cet exemple, `dashboard-screensaver` est le `url_path` du dashboard et `accueil` est le chemin de la vue. Ne pas inclure les slashs dans les champs.

L'index de carte est compté parmi les cartes Markdown détectées dans la vue, en parcourant les conteneurs Lovelace pris en charge. La première carte Markdown a l'index `0`. Si plusieurs cartes existent, changer l'index et vérifier le contenu affiché.

Valider la configuration. Les paramètres et le token sont conservés dans le stockage local de cette origine du navigateur.

## 4. Configurer Fully Kiosk

Dans Fully Kiosk Browser :

1. Ouvrir **Screensaver Settings**.
2. Renseigner l'URL complète de la page dans **Screensaver Wallpaper URL** :

   ```text
   https://ADRESSE-HA/local/fully-screensaver/index.html
   ```

3. Laisser la playlist vide pour cette utilisation.
4. Régler la temporisation et la luminosité du Screensaver selon les préférences.
5. Tester le déclenchement.

Cette page est un document HTML autonome. Elle ne contient pas d'iframe et n'a pas besoin de `?hide_header` ou de Kiosk Mode.

## 5. Mise à jour des fichiers

Remplacer `index.html`, `app.js`, `styles.css` et le dossier `src/` par les versions du dépôt. Les paramètres et le token enregistrés dans le navigateur sont conservés, sauf changement volontaire de leurs clés de stockage.

## Dépannage

### « No Markdown card ... was found »

Vérifier le `url_path`, le chemin de la vue et que la vue contient bien une carte de type `markdown` avec un champ `content`.

### La mauvaise carte s'affiche

Augmenter ou diminuer l'index. Le comptage commence à zéro et inclut les cartes Markdown trouvées dans les conteneurs pris en charge.

### Le token est refusé

Vérifier qu'il est complet, qu'il n'a pas été révoqué et qu'il appartient à l'utilisateur dédié. Vérifier également que cet utilisateur a accès au dashboard.

### La page se connecte mais les templates échouent

Vérifier les permissions de lecture des entités et les erreurs Jinja dans Home Assistant. Les templates sont exécutés par Home Assistant, pas par le navigateur.

### La page ne se connecte pas derrière un NAT ou proxy

La page utilise l'hôte courant et ouvre `/api/websocket` avec `ws://` si la page est en HTTP et `wss://` si elle est en HTTPS. Vérifier que le NAT ou proxy laisse passer les WebSockets et que l'accès HTTPS est correctement configuré.

### Le rendu diffère de la carte Markdown HA

Voir [Architecture et compatibilité](ARCHITECTURE_FR.md). Le moteur Markdown autonome ne reproduit pas toutes les fonctionnalités du composant frontend HA. Le HTML arbitraire et les éléments personnalisés ne sont pas interprétés.
