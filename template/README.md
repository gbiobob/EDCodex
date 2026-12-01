# EDCodex themes

Each sub-folder of `template/` is a theme. Users pick their theme on their account page
(`?m=personal&p=account`); visitors keep the last one they chose in a cookie.

```
template/
├── default/            the original EDCodex look (reference implementation)
│   ├── theme.css
│   ├── theme.json
│   ├── theme.js
│   ├── top8.jpg
│   └── fonts/
│       ├── fonts.css
│       └── *.woff2
├── <your-theme>/       one folder per theme
└── img/                shared images used by site content: not part of any theme, do not move
```

## Files of a theme

| File | Required | Role |
|---|---|---|
| `theme.css` | **yes** | The only stylesheet loaded for the theme. A folder without it is ignored. |
| `theme.json` | no | Display name, description, supported color modes. |
| `theme.js` | no | Behaviour specific to the theme (see below). |
| `theme.min.css` | no | Minified copy for your own use. **Not loaded** by the site. |
| images, `fonts/`… | no | Anything else the theme needs, referenced with paths relative to the theme folder. |

The folder name is the theme id. It must match `[a-z0-9_-]{1,32}` (for example `yourtheme`).

### `theme.css`

- Loaded in `<head>` as `template/<id>/theme.css?v=<version>`.
- `url(...)` and `@import` paths are relative to your theme folder: `url("img/bg.jpg")`, `@import url("fonts/fonts.css");`.
- **No external resources** (Google Fonts, CDNs…): ship fonts and images inside the theme folder,
  or use system font stacks.
- The same file is used as the content stylesheet of the CKEditor fields (entry forms), so entry
  descriptions look the same in the editor and on the page.
- It must style the whole site, including the admin pages and the add-ons (Ships, Timeline,
  Signature, Live, Stats…). Start from `template/default/theme.css` to see every selector in use.

### `theme.json`

```json
{
  "name": "Your theme name",
  "description": "Clean, data-first redesign",
  "credits": [
    { "name": "Jane Doe", "url": "https://github.com/janedoe", "role": "Design" }
  ],
  "color_modes": {
    "system": "System",
    "light": "Light",
    "dark": "Dark"
  }
}
```

- `name` is shown in the account theme selector (defaults to the folder name).
- `description` is shown as a tooltip in the selector.
- `credits` is optional: the theme's authors, shown in the footer of every page as
  `Theme “<name>” by <author> (<role>), …` inside `<p class="theme-credits">` (style it in your CSS).
  Each entry has a `name` (required), an `url` (optional, `http(s)://` only, opens in a new tab)
  and a `role` (optional). A single object, or a plain string such as `"credits": "Jane Doe"`,
  is accepted too. Without `credits`, nothing is shown.
- `color_modes` is optional, see [Color modes](#color-modes-lightdark).

### `theme.js`

Loaded at the end of the page, after jQuery 2.1, jQuery UI 1.11, `simpleStorage` and `js/main.js`.
It must only contain what is specific to the theme's look. Site features (search, dropdown filters,
forms, dialogs, ships, stats…) live in `js/main.js` and are shared by every theme: improvements to
them go in a separate change to `js/main.js`, not in a theme.

`js/main.js` exposes one hook. Replace it in your `theme.js`:

```js
EDCodex.theme = {
  init: function () {
    // called once on DOM ready, before the page specific inits
  }
};
```

A theme without `theme.js` works: it simply has no extra behaviour.

## What the page gives you

The HTML is generated server side and is the same for every theme: **themes do not change the
HTML**. Style the existing markup; if a markup change is really needed, describe it in a separate
issue or pull request so it can be checked against every theme.

The server side code is not part of this repository. To see the real markup of any page, open it
on the live site and use your browser's *View page source*: the structure below is what every page
shares.

### Page skeleton

```html
<head>
  …
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="color-scheme" content="light"/>          <!-- only if the theme has color modes -->
  <link href="template/<id>/theme.css?v=…" rel="stylesheet"/>
</head>

<body id="page_tools" class="light" data-page="" data-version="…"
      data-theme="<id>" data-theme-css="template/<id>/theme.css?v=…">

  <div id="header">
    <div><div class="row">
      <ul id="menu_top" class="columns">
        <li>…account / RSS links…</li>
        <li style="float:left"><a class="theme" data-theme="dark">Theme: Darkside</a></li>  <!-- color modes -->
      </ul>
    </div></div>

    <!-- home page, logged out: big header -->
    <div class="row"> #site_title, #head_large > #blocks </div>
    <!-- every other page: small header -->
    <div class="row"> #site_title, #head_small > #blocks </div>

    <div id="menu-1">                                   <!-- main menu + search -->
      <div class="row">
        <div class="columns large-9 medium-9"><ul><li><a class="selected">…</a></li>…</ul></div>
        <div class="columns large-3 medium-3">
          <form id="fullSearch" class="search"><input id="searchTxt" name="search"/></form>
        </div>
      </div>
    </div>
  </div>

  <div id="menu-2">…sub menu of the section…</div>

  <div id="main" class="row">
    <div class="columns large-12">
      …page content…
    </div>
  </div>

  <div id="footer">
    <div class="row"> three .columns blocks with an <h2> and a <ul> of links </div>
    <blockquote>EDCodex is an unofficial website…</blockquote>
    <p class="theme-credits">Theme “…” by …</p>         <!-- only if the theme has credits -->
  </div>

  <script src="…jquery.min.js"></script>
  <script src="…jquery-ui.min.js"></script>
  <script src="js/main.js?v=…"></script>
  <script src="template/<id>/theme.js?v=…"></script>   <!-- only if the theme has one -->
  <div id="dialog"></div>                              <!-- jQuery UI dialogs (export, lightbox) -->
</body>
```

The grid is [Foundation 5](https://get.foundation/sites/docs-v5/grid.html) (`.row`, `.columns`,
`large-*`, `medium-*`, `hide-for-small-only`…). Its classes are in the HTML, but its CSS is not
loaded separately: it is included at the top of `template/default/theme.css`. Your theme must
provide the grid styles it needs (copy them, or write your own layout for these classes).

Admin pages use the same skeleton, with a left menu column (`.menu-admin`) inside `#main`, which is
wider (`max-width: 1400px`).

Hooks available on `<body>`:

| Attribute | Example | Meaning |
|---|---|---|
| `id` | `page_tools` | Current section (`page_` + the `m` URL parameter, empty on the home page). |
| `class` | `dark` | Current color mode, empty if the theme has no color modes. |
| `data-page` | `edit` | Current sub page (`p` URL parameter). |
| `data-theme` | `yourtheme` | Current theme id. |
| `data-theme-css` | `template/yourtheme/theme.css?v=6.18` | URL of the theme stylesheet. |

## Color modes (light/dark)

A theme that supports several color modes declares them in `theme.json` → `color_modes`,
as `mode id: label`. The **first one is the default**.

- The server renders one switch link per mode in the top menu (`#menu_top`):
  `<li><a class="theme" data-theme="<mode>">Theme: <label></a></li>` (without the `Theme: ` prefix
  on admin pages). Themes without
  `color_modes` get no links.
- The current mode is rendered server side as the class of `<body>` (so there is no flash on load),
  together with `<meta name="color-scheme">`: `light` or `dark` for those two modes, `light dark`
  for any other mode (e.g. `system`). Keep that meta in sync when switching in `theme.js`.
- The mode is stored in the **`theme` cookie** (value = mode id). Use only this cookie to persist it,
  no other localStorage key, so the server and every theme agree.
- Your `theme.js` handles the clicks: change the `<body>` class (remove only your mode classes,
  keep the others) and write the cookie with the default path, for example
  `document.cookie = "theme=" + mode + "; max-age=31536000";`.
  `template/default/theme.js` → `initColorMode` is a working example.
- A "follow the OS" mode is just another mode id (e.g. `system`), handled in your CSS with
  `prefers-color-scheme` / `light-dark()` when `body.system` is set.

## Checklist for a theme contribution

- [ ] Everything is inside `template/<id>/`.
- [ ] `template/default/` and `js/main.js` are untouched, and the theme works with the HTML as it is
      (shared fixes, features and markup changes go in separate changes).
- [ ] No external fonts, CDNs or trackers.
- [ ] `theme.json` with a name, your `credits`, and `color_modes` if the theme has light/dark variants.
- [ ] Color mode persisted only in the `theme` cookie.
- [ ] No preview folders, CI workflows or build artifacts in the change.
