---
name: "kris&her — Pop Street 2026"
description: "Système de design vibrant, frais et ludique inspiré de l'illustration street-pop 2026, avec bascule diurne/nocturne."
---

## Overview

**kris&her** est une messagerie web pleine de fraîcheur, d'énergie et de couleurs franches : orange mandarine, vert prairie, bleu cobalt, rose pop et jaune soleil encadrés de traits d'encre nets. L'interface allie lisibilité immédiate et esprit zine/cartoon contemporain, en mode **diurne** (lumineux et frais) comme en mode **nocturne** (sombre et électrique).

## Colors

La palette s'inspire directement des illustrations de référence : un triptyque **Mandarine** (`primary`), **Vert frais** (`secondary`) et **Bleu cobalt** (`tertiary`), ponctué d'accents **Rose pop** (`pop-pink`) et **Jaune soleil** (`pop-yellow`) pour les réactions et badges.

```yaml
colors:
  pop-pink: "#EC76A5"
  pop-yellow: "#FBE800"
  light:
    primary: "#AB2F00"
    on-primary: "#FFFFFF"
    primary-container: "#D04414"
    on-primary-container: "#FFFBFF"
    secondary: "#006E20"
    on-secondary: "#FFFFFF"
    secondary-container: "#8DF78E"
    on-secondary-container: "#007322"
    tertiary: "#3254BE"
    on-tertiary: "#FFFFFF"
    tertiary-container: "#4E6DD8"
    on-tertiary-container: "#FFFBFF"
    error: "#BA1A1A"
    on-error: "#FFFFFF"
    error-container: "#FFDAD6"
    on-error-container: "#93000A"
    background: "#FFF8F6"
    on-background: "#261814"
    surface: "#FFF8F6"
    surface-dim: "#EFD4CD"
    surface-bright: "#FFF8F6"
    surface-container-lowest: "#FFFFFF"
    surface-container-low: "#FFF1ED"
    surface-container: "#FFE9E4"
    surface-container-high: "#FDE2DB"
    surface-container-highest: "#F8DDD6"
    on-surface: "#261814"
    surface-variant: "#FFDBD1"
    on-surface-variant: "#5A413A"
    outline: "#8E7068"
    outline-variant: "#E2BFB5"
    inverse-surface: "#3D2D28"
    inverse-on-surface: "#FFEDE8"
    inverse-primary: "#FFB59F"
  dark:
    primary: "#FFB59F"
    on-primary: "#5F1600"
    primary-container: "#F75F2F"
    on-primary-container: "#400C00"
    secondary: "#74DD77"
    on-secondary: "#00390C"
    secondary-container: "#007F26"
    on-secondary-container: "#C5FFBF"
    tertiary: "#B6C4FF"
    on-tertiary: "#00277F"
    tertiary-container: "#6C8AF7"
    on-tertiary-container: "#001857"
    error: "#FFB4AB"
    on-error: "#690005"
    error-container: "#93000A"
    on-error-container: "#FFDAD6"
    background: "#1D100C"
    on-background: "#F8DDD6"
    surface: "#1D100C"
    surface-dim: "#1D100C"
    surface-bright: "#463531"
    surface-container-lowest: "#170B08"
    surface-container-low: "#261814"
    surface-container: "#2B1C18"
    surface-container-high: "#362622"
    surface-container-highest: "#41312C"
    on-surface: "#F8DDD6"
    surface-variant: "#5A413A"
    on-surface-variant: "#E2BFB5"
    outline: "#A98A81"
    outline-variant: "#5A413A"
    inverse-surface: "#F8DDD6"
    inverse-on-surface: "#3D2D28"
    inverse-primary: "#AF3100"
```

## Typography

La hiérarchie typographique associe **Syne** (caractère graphique large et expressif, esprit street-art contemporain) pour les titres et la marque, à **Montserrat** pour la lecture fluide des messages, et **Fira Code** pour les horodatages, durées audio et chiffres du coffre.

```yaml
typography:
  display-lg:
    fontFamily: "Syne"
    fontSize: 40px
    fontWeight: 700
    lineHeight: 46px
    letterSpacing: -0.5px
  display-lg-mobile:
    fontFamily: "Syne"
    fontSize: 30px
    fontWeight: 700
    lineHeight: 36px
    letterSpacing: -0.4px
  headline-lg:
    fontFamily: "Syne"
    fontSize: 34px
    fontWeight: 700
    lineHeight: 40px
    letterSpacing: -0.3px
  headline-lg-mobile:
    fontFamily: "Syne"
    fontSize: 26px
    fontWeight: 700
    lineHeight: 32px
    letterSpacing: -0.25px
  headline-md:
    fontFamily: "Syne"
    fontSize: 22px
    fontWeight: 700
    lineHeight: 28px
    letterSpacing: -0.2px
  title-lg:
    fontFamily: "Syne"
    fontSize: 18px
    fontWeight: 700
    lineHeight: 24px
    letterSpacing: 0px
  title-md:
    fontFamily: "Montserrat"
    fontSize: 15px
    fontWeight: 600
    lineHeight: 22px
    letterSpacing: 0.1px
  body-lg:
    fontFamily: "Montserrat"
    fontSize: 15px
    fontWeight: 400
    lineHeight: 22px
    letterSpacing: 0.15px
  body-md:
    fontFamily: "Montserrat"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0.15px
  body-sm:
    fontFamily: "Montserrat"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 18px
    letterSpacing: 0.2px
  label-lg:
    fontFamily: "Montserrat"
    fontSize: 13px
    fontWeight: 600
    lineHeight: 18px
    letterSpacing: 0.8px
  label-sm:
    fontFamily: "Fira Code"
    fontSize: 11px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.6px
```

## Layout & Spacing

Sur mobile (`390px`), la grille fluide adopte des marges latérales de `20px` et une échelle stricte basée sur `4px` / `8px`. Chaque écran préserve une zone de respiration autour du titre baroque et sépare les zones fonctionnelles par des filets capillaires `1px` plutôt que par des boîtes imbriquées.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 12px
  gutter-lg: 16px
  gutter-xl: 20px
  section: 28px
  page-margin: 20px
```

## Elevation & Depth

La profondeur s'exprime par des **strates tonales** et des **filets capillaires doubles** d'inspiration gravure, sans ombres portées lourdes ni flou glassmorphique. En mode diurne comme en mode nocturne, les surfaces s'étagent de `surface-container-lowest` à `surface-container-high`, soulignées par `outline-variant` (`1px`). Un léger cadre intérieur décalé (`double-hairline`) distingue les éléments d'apparat (monogramme du coffre, carte de connexion, bulle épinglée).

## Shapes

Les formes mêlent droiture architecturale et adoucissement discret : coins légèrement coupés ou arrondis contenus (`8px` à `16px`), et médaillons circulaires (`9999px`) pour les avatars et touches du pavé PIN. Les bulles de conversation adoptent une asymétrie subtile (un angle vif côté locuteur) évoquant la reliure d'un carnet.

```yaml
rounded:
  none: 0px
  sm: 6px
  DEFAULT: 10px
  md: 14px
  lg: 18px
  full: 9999px
```

## Motion & Micro-interaction

Le mouvement est feutré et précis, à l'image d'un mécanisme horloger. La bascule diurne/nocturne glisse en `220ms` sans à-coup ; les états tactiles réagissent en `120ms`. Aucune animation décorative en boucle.

```yaml
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  theme-switch:
    duration: 220ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-enter:
    duration: 240ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
```

## Voice & Content Strategy

Le ton est **sobre, intime et littéraire**, en français soigné. Les actions utilisent des verbes précis (*Continuer avec Google*, *Ouvrir le coffre*, *Nouvelle discussion*), jamais de formules génériques. Les métadonnées temporelles et durées vocales restent concises (`14:28`, `0:24`) en chasse fixe.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
- **Typography** → `@components/typography.html` — `typography-display`, `typography-body`, `typography-label`
