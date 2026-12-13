# Easy Booking

Application de réservation avec un frontend React/Vite, une API Node.js/Express et une base MongoDB.

## Prérequis

- Docker et Docker Compose (`docker compose`)

## Build

Construire les images de production :

```bash
docker compose --profile production build
```

Le démarrage en production nécessite un fichier `.env` à la racine du projet.

## Mode développement

Démarrer l'API, le frontend et MongoDB :

```bash
docker compose --profile development up --build
```

- Frontend : http://localhost:5173
- API : http://localhost:3000
- MongoDB est exposé sur le port `27018` de la machine.

Arrêter les services avec `Ctrl+C`, ou en arrière-plan avec :

```bash
docker compose --profile development down
```

## Mode test

Lancer les tests de l'API et du frontend :

```bash
docker compose --profile test run --build --rm api-test
docker compose --profile test run --build --rm frontend-test
```

Les services de test démarrent MongoDB lorsque nécessaire. Pour arrêter la base après les tests :

```bash
docker compose stop mongo
```
