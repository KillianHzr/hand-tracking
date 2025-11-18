# Projet de suivi des mains

Application de détection et suivi des mains en temps réel avec MediaPipe.

## Description

Ce projet utilise la webcam pour détecter les mains et afficher des cercles de couleur qui suivent leurs mouvements. Une interface graphique interactive permet de tester différentes interactions gestuelles.

## Fonctionnalités

- Détection en temps réel de deux mains simultanément
- Cercles de suivi colorés (vert pour la main gauche, rouge pour la droite)
- Interface avec onglets déplaçables par geste de pincement
- Interaction par pointage de l'index (maintien 3 secondes pour cliquer)
- Contenu varié dans les onglets (graphiques, paramètres, profil)

## Technologies

- HTML5 Canvas
- JavaScript
- MediaPipe Hands
- WebRTC

## Utilisation

Le projet nécessite un serveur local pour accéder à la caméra.

Démarrer le serveur :
```bash
npx http-server -p 8080
```

Puis ouvrir http://localhost:8080

## Gestes reconnus

- Index pointé : navigation et sélection
- Pincement (pouce + index) : déplacement des fenêtres
- Poing fermé : détecté mais sans action assignée
- Majeur levé : affiche un message

## Structure du code

- `index.html` : structure de la page et styles
- `app.js` : logique de détection, gestion des gestes et rendu canvas

## Installation des dépendances

Aucune installation nécessaire, les bibliothèques sont chargées via CDN.
