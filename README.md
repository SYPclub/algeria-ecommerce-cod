# Kanz — Algeria COD storefront

Kanz is an editable French and Arabic (RTL) store for physical products sold in Algeria. Customers order directly from a product page or a campaign funnel and pay in Algerian dinars on delivery. There is no cart, customer account, online payment, or paid third-party integration.

The app uses React, Tailwind CSS and TanStack Start on Netlify. Netlify Database (Postgres with Drizzle) stores products, funnels, orders and settings. Netlify Blobs stores product and branding images. Netlify Identity handles staff login. No Supabase or Stripe setup is needed.

## Local development

Use Node 24 and pnpm. From the project directory:

```bash
pnpm install
netlify link
netlify dev --port 8889
```

Link to the intended Netlify project. Netlify Dev provides the platform environment for Database and Blobs; plain Vite is not a substitute for those services. Check Identity email callbacks and credential flows on the deployed site, not a plain Vite server. Do not use production customer data for development orders.

## Deploy and set up

1. Deploy the repository on Netlify with the included `netlify.toml`. The build script uses Vite and publishes `dist/client`; the Netlify adapter supplies the server routes. No online payment or external database credentials are required.
2. Netlify provisions the database and applies the SQL migration under `netlify/database/migrations/`. For a schema change, edit `db/schema.ts`, then use `pnpm exec drizzle-kit generate --name describe_the_change` and include the generated migration and snapshot. Do not run schema pushes against production.
3. For the first administrator, open Manage and search for 'Identity'. Invite the staff member, have them accept the email and set a password, then assign the exact `admin` role to their Identity account. If the account was already signed in when the role was assigned, sign out and back in. Keep registration invite-only. There is no default admin password or signup form.
4. Sign in at `/admin`. Set the store name, logo, brand color and contact details. Under **COD et livraison**, enter carrier rates or a default amount and enable the wilayas you serve. Stop Desk is off by default. No rates, products, or customer records are seeded.
5. Add and enable a real product before sharing its `/produits/<slug>` link. Publish a funnel from **Pages de vente** for a shareable `/offres/<slug>` link. For Meta tracking, enter your Pixel ID and enable tracking; tracking is off by default.

## Variantes produit (CSV)

Dans **Produits → Variantes**, créez des groupes indépendants. Le client choisit une option par groupe. Seuls les groupes **Avec prix** ajoutent leurs suppléments au prix unitaire, avant multiplication par la quantité. Les anciennes couleurs et tailles sont chargées comme groupes sans supplément.

Téléchargez **un exemple CSV** dans la section Variantes ou consultez `public/exemple-variantes.csv`. Utilisez un CSV UTF-8 séparé par des virgules ou des points-virgules, avec une ligne par option et les en-têtes du modèle. Répétez le même `groupe_id` numérique, les mêmes noms et la même valeur `avec_prix` (`oui` ou `non`) pour toutes les options d’un groupe. Les colonnes arabes peuvent rester vides. `supplement_da` est un montant entier positif ou nul (vide = 0), conservé même si le groupe n’applique pas de supplément. Pour importer un CSV ou copier depuis un autre produit, choisissez **Ajouter** ou **Remplacer**, puis enregistrez le produit.

## Formulaire de commande

Ouvrez la section **Formulaire de commande** de l’administration. Glissez-déposez les éléments (ou utilisez les flèches) pour changer leur ordre, retirez ou ajoutez l’en-tête, les titres, la quantité, le détail du prix et jusqu’à cinq textes libres bilingues, et choisissez **Boutons de choix** ou **Liste déroulante** pour les variantes et le mode de livraison. L’aperçu à côté se met à jour immédiatement ; cliquez sur **Enregistrer le formulaire** pour l’appliquer à toutes les fiches produit et pages de vente. Les champs indispensables à la commande (variantes, nom, téléphone, wilaya, commune, mode de livraison, adresse, total) peuvent être déplacés mais pas supprimés, et le bouton de confirmation reste en bas. Quand la quantité est retirée, le formulaire commande une unité. Les choix de taille, couleur et autres variantes se gèrent dans **Produits → Variantes**.

The delivery directory is a pinned, CC0 bilingual release of [`djazairdev/wilayas`](https://github.com/djazairdev/wilayas/tree/bcf3d8a729f4a80bf4f2975f93bc12619d434453), compiled from the Algerian *Journal officiel*. It contains 69 wilayas and 1,541 communes. `node scripts/import-geography.mjs` regenerates the compact directory and checks the row counts and commune assignments. Verify which wilaya codes your delivery provider accepts before enabling routes.

## Data handling

- Order pricing is recalculated from the database. If the quote changes, the shopper must refresh before confirming. The order stores the actual unit price, delivery charge, product name, and place names at purchase time. A retry with the same request ID returns the existing receipt; identical submissions with a different ID are rejected within a short window.
- Customer details are exposed only by role-checked administration endpoints. Order CSV files include personal information; share them only with authorized fulfillment staff. Deleting a product deletes its funnels but preserves order history.
- Funnel code runs in a sandboxed iframe without same-origin or top-navigation privileges. It cannot read the parent checkout or customer information. Use normal image/video sections for third-party content. Public media uploads are intended for catalog and branding assets only, not private documents.
- Before sharing a sales link, place a test order on a non-production deployment. Check the selected commune, both delivery modes you offer, the quoted total, the confirmation page, and the corresponding admin row. Verify Meta events with a consenting test browser if tracking is enabled.
