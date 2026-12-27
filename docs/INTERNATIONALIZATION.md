# Internationalization

The browser UI supports Spanish (`es`), English (`en`), Catalan (`ca`), Basque (`eu`), Galician (`gl`), and Valencian (`ca-val`) without a server or build step. Translation strings live in `locales/<language>.js` as arrays of key/value pairs. Keep the key sets identical, use stable semantic keys, and provide a non-empty value for every key. `validateDictionaries()` checks duplicate keys, empty values, and missing translations; the i18n tests exercise those checks.

The work-plan and emergency-information labels are stored directly in each language file: `locales/es.js`, `locales/en.js`, `locales/ca.js`, `locales/eu.js`, `locales/gl.js`, and `locales/ca-val.js`. Keep these keys alongside each dictionary's other entries; the existing duplicate, completeness, and non-empty validation covers them.

The emergency call script is defined once per locale by `emergency.callScriptTemplate`. Keep its `[callerName]`, `[location]`, and `[situation]` tokens unchanged in every translation; the preview and report replace them with form values. Do not duplicate the script as a hard-coded UI string or as a second translation key.

`js/i18n.js` detects the browser language when there is no saved preference (including Valencian browser tags), persists an explicit selection in local storage, applies `data-i18n` and related attributes, and formats numbers and dates with `Intl`. Dynamic UI messages should use `setLocalizedText(element, key, parameters)` so they can be refreshed when the language changes. Errors that originate in calculation code are mapped to stable translation keys in the same module.

Keep calculation method values (`horizontal` and `slope`), saved numeric values, ISO dates, and GPS coordinates language-independent. Store dates as ISO values and use `i18n.formatDate()` whenever rendering a date as text (for example, in lists and reports) so it follows the active language; do not render raw `YYYY-MM-DD` strings to users. Keep `<input type="date">` values ISO-formatted. Translate labels only when displaying them, including in the Excel export. When adding a visible UI string, add it to every supported locale dictionary and mark its HTML element with the appropriate `data-i18n`, `data-i18n-placeholder`, `data-i18n-aria-label`, or `data-i18n-content` attribute.

The application identity uses `app.title`, `app.description`, and `app.eyebrow` in all six dictionaries. The inventory view has its own `inventory.title` and `inventory.intro` keys; keep these section-specific labels out of the application title and SEO metadata.

## SEO metadata

SEO copy belongs in the existing `locales/<language>.js` dictionaries. Reuse `app.title` and `app.description` for the document title, description, Open Graph title/description/site name, and Twitter title/description. `seo.socialImageAlt` localizes the image alternative text. `seo.ogLocale` contains the Open Graph locale identifier (a technical code, not prose); Valencian uses `ca_ES` because Open Graph locale identifiers do not represent the app's `ca-val` variant. Do not copy translated values into `index.html`, JavaScript, or the social image.

Mark translatable meta `content` values with `data-i18n-content`. `applyTranslations()` updates every such element together with `<title>` and the root `lang`; use the existing dictionary validation and SEO tests when adding metadata. Dictionary validation requires every supported language to provide every key. Missing keys are returned as keys, not silently replaced with Spanish text. Keep technical values such as `og:type`, image dimensions, canonical, `og:url`, and image URLs stable rather than translating them.

There is one public root URL, not a separate URL for each language. The canonical and `og:url` therefore remain the same for all languages. Do not add `hreflang` or `og:locale:alternate` unless independently addressable localized pages are introduced. There is no JSON-LD or keywords metadata at present.

The HTML contains complete Spanish SEO fallbacks (`<title>`, description, Open Graph, and Twitter). Their literal values are deliberately duplicated from the Spanish dictionary because crawlers and social preview services may read the source without executing JavaScript. The SEO tests compare every base value with `locales/es.js`; update both the key and its test expectation when changing the Spanish copy. Keep the matching `data-i18n-content` attributes so the existing i18n system replaces each fallback with the active language after initialization.

If a localized key is missing or empty, `translate()` uses that key's Spanish dictionary value. If neither dictionary contains it, the metadata updater leaves the existing HTML value intact rather than writing an empty value or the untranslated key. The normal dictionaries are validated for matching, non-empty keys at module load. If JavaScript is disabled or fails before applying translations, the Spanish HTML fallback remains intact. This is not equivalent to pre-rendering: crawlers that do not execute JavaScript receive only the Spanish base metadata, not six indexable language versions.

Run `npm test` to check dictionary integrity and UI, GPS, storage, and export behavior.
