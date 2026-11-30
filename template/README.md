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

The PHP templates (`views/_main.php`, `views/_admin.php`) are shared by every theme: **themes do not
change the HTML**. Style the existing markup; if a markup change is really needed, propose it
separately so it can be checked against every theme.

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
- The current mode is rendered server side as the class of `<body>` (so there is no flash on load).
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
- [ ] `template/default/`, `js/main.js` and the PHP views are untouched
      (shared fixes and features go in separate changes).
- [ ] No external fonts, CDNs or trackers.
- [ ] `theme.json` with a name, your `credits`, and `color_modes` if the theme has light/dark variants.
- [ ] Color mode persisted only in the `theme` cookie.
- [ ] No preview folders, CI workflows or build artifacts in the change.
