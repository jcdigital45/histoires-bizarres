# Histoires Bizarres — moteur

Moteur des shorts animés Histoires Bizarres (vidéos verticales 9:16 en français). Il tourne entièrement dans le navigateur : décors toon 3D (three.js), personnages cartoon, caméra, sous-titres mot à mot, musique et bruitages synthétisés, calage automatique sur la voix off, et export MP4.

Il est utilisé par le skill Gemini **histoires-bizarres** : Gemini écrit seulement l'histoire (un bloc JSON) dans une page Canvas, et cette page charge le moteur depuis ce dépôt :

```html
<script src="https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js"></script>
<script src="https://cdn.jsdelivr.net/gh/jcdigital45/histoires-bizarres@main/moteur.js"></script>
```

## Fichiers
- `moteur.js` : le moteur (ne change pas d'une vidéo à l'autre).
- `page-modele.html` : la page que Gemini recopie, avec le bloc HISTOIRE à remplir.
- `exemple-histoire.json` : une histoire complète d'exemple.

## Utilisation de la page
1. 🎙 **Charger la voix** : choisir le fichier audio de la voix off (MP3, M4A, WAV…). Les silences sont raccourcis et chaque mot est calé sur la voix.
2. ▶ **Aperçu** pour regarder.
3. ⏺ **Enregistrer la vidéo** : la page fabrique un MP4 image par image (30 i/s) puis le télécharge. Si le navigateur ne sait pas encoder en MP4, elle enregistre la lecture en temps réel.

## Mise à jour
Après une modification de `moteur.js`, jsDelivr peut garder l'ancienne version en cache jusqu'à 12 heures. Pour forcer la mise à jour : https://purge.jsdelivr.net/gh/jcdigital45/histoires-bizarres@main/moteur.js
