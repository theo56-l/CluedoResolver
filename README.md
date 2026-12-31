# CluedoResolver — Carnet du détective

Application web autonome qui assiste une partie de **Cluedo** en exploitant chaque
information saisie grâce à un **moteur de contraintes** (retour sur trace avec
propagation). Tout tient dans un unique fichier `index.html`, sans dépendance,
sans serveur et sans connexion : **aucune donnée ne quitte votre navigateur**.

## Fonctionnalités

- **Déduction automatique** : chaque tour saisi (hypothèse, réponse, carte montrée,
  accusation) met à jour les emplacements possibles de les 21 cartes.
- **Calcul exact des probabilités** par programmation dynamique sur les ensembles
  de cartes, lorsque le temps de calcul le permet (sinon estimation par
  échantillonnage, signalée « ≈ »).
- **Recommandations d'hypothèses** : gain d'information estimé (en bits) pour
  choisir entre accuser ou enquêter, cibler un suspect, une arme ou une pièce,
  tester une carte ou bluffer.
- **Suivi de partie complet** : ordre de passage, tours manqués, déplacements,
  passages secrets, accusations (correctes ou non), éliminations, historique.
- **Matrice cartes × joueurs** : statut certain / impossible / probabilité, et
  faits manuels ⊕ / ⊖.
- **Sauvegarde locale automatique**, export et import de parties au format JSON.
- **Deux modes d'affichage** : « Classique » et « Épuré » (recentré sur l'essentiel
  de votre tour).
- **Diagnostic de contradiction** : l'application localise la configuration ou le
  tour à l'origine d'une incohérence de saisie.

## Structure du projet

```
index.html        Page unique (structure HTML)
css/style.css     Styles de l'application
js/data.js        Données, état de la partie, sauvegarde locale
js/engine.js      Moteur de contraintes : déductions, probabilités, recommandations
js/ui.js          Affichage et rendu de l'interface
js/main.js        Événements et initialisation
```

## Utilisation

**Le plus simple : la version en ligne** — **[theo56-l.github.io/CluedoResolver](https://theo56-l.github.io/CluedoResolver/)**.

Pour utiliser le projet en local, téléchargez **tout le dossier** et ouvrez
`index.html` dans un navigateur récent (Chrome, Firefox, Edge, Safari). Aucune
installation n'est nécessaire.

⚠ **`index.html` ne fonctionne pas seul** : il a besoin des dossiers `css/` et
`js/`, qui doivent rester à côté de lui. Si vous copiez uniquement le fichier
HTML ailleurs, l'application ne démarrera pas.

1. Renseignez les joueurs, cochez « Moi » et vos cartes en main.
2. À chaque tour, saisissez l'hypothèse entendue et qui a montré une carte
   (la carte seulement si vous l'avez vue).
3. L'onglet « Déductions & hypothèses » affiche les possibilités et les
   recommandations.

## Sauvegarde et import/export

La partie est sauvegardée automatiquement dans le stockage local du navigateur.
Le bouton **Exporter (JSON)** permet de sauvegarder ou transférer une partie ;
**Importer** restaure un fichier exporté (la structure du fichier est validée
avant restauration).

## Licence

**Licence restrictive — tous droits réservés.** Aucune autorisation n'est accordée
par défaut : toute reproduction, adaptation, diffusion ou réutilisation du code,
commerciale ou non, nécessite l'**accord écrit préalable** du titulaire des droits.
Voir le fichier [LICENSE](LICENSE).

Pour demander une autorisation : [github.com/theo56-l/CluedoResolver](https://github.com/theo56-l/CluedoResolver).
