# Portfolio client

Frontend React construit avec Vite.

## Développement

Le backend doit tourner sur le port `3000`. Vite transmet automatiquement les
requêtes `/api`, `/og-image` et `/sitemap.xml` vers celui-ci.

```bash
pnpm install
pnpm dev
```

L'application est alors disponible sur `http://localhost:5173`.

## Commandes

```bash
pnpm dev      # serveur de développement Vite
pnpm build    # build de production dans client/build
pnpm preview  # prévisualisation du build Vite
pnpm lint     # analyse ESLint
```
