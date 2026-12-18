import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { JSDOM } from 'jsdom';
import { createI18n, dictionaries } from '../js/i18n.js';

const PUBLIC_URL = 'https://agomezmartin.github.io/tree-height-calculator/';

test('static HTML provides Spanish SEO metadata and stable GitHub Pages URLs without JavaScript', async () => {
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  const workflow = await readFile(new URL('../.github/workflows/deploy-pages.yml', import.meta.url), 'utf8');
  const socialPreview = await readFile(new URL('../assets/social-preview.svg', import.meta.url), 'utf8');
  const document = new JSDOM(html).window.document;
  const contentFor = (selector) => {
    const matches = document.querySelectorAll(selector);
    assert.equal(matches.length, 1, `Expected one ${selector} element`);
    return matches[0].content;
  };
  const titleElement = document.querySelector('title');
  const spanish = dictionaries.es;

  assert.ok(titleElement);
  assert.equal(titleElement.textContent, spanish['app.title']);
  assert.equal(document.documentElement.getAttribute('lang'), 'es');
  assert.equal(contentFor('meta[name="description"]'), spanish['app.description']);
  assert.ok(spanish['app.description'].length >= 50 && spanish['app.description'].length <= 160);
  for (const [selector, key] of [
    ['meta[name="description"]', 'app.description'],
    ['meta[property="og:title"]', 'app.title'],
    ['meta[property="og:description"]', 'app.description'],
    ['meta[property="og:image:alt"]', 'seo.socialImageAlt'],
    ['meta[property="og:site_name"]', 'app.title'],
    ['meta[property="og:locale"]', 'seo.ogLocale'],
    ['meta[name="twitter:title"]', 'app.title'],
    ['meta[name="twitter:description"]', 'app.description'],
  ]) {
    assert.equal(document.querySelector(selector)?.getAttribute('data-i18n-content'), key);
    assert.equal(contentFor(selector), spanish[key]);
    assert.ok(contentFor(selector).trim(), `${selector} must have non-empty fallback text`);
  }

  assert.equal(document.querySelector('link[rel="canonical"]')?.href, PUBLIC_URL);
  assert.equal(contentFor('meta[property="og:type"]'), 'website');
  assert.equal(contentFor('meta[property="og:url"]'), PUBLIC_URL);
  assert.equal(contentFor('meta[property="og:image:width"]'), '1200');
  assert.equal(contentFor('meta[property="og:image:height"]'), '630');
  assert.equal(contentFor('meta[property="og:image:type"]'), 'image/png');
  assert.equal(contentFor('meta[name="twitter:card"]'), 'summary_large_image');
  assert.equal(document.querySelectorAll('meta[name="keywords"]').length, 0);

  const imageUrl = new URL(contentFor('meta[property="og:image"]'));
  assert.equal(imageUrl.protocol, 'https:');
  assert.equal(imageUrl.origin, new URL(PUBLIC_URL).origin);
  assert.ok(imageUrl.pathname.startsWith(new URL(PUBLIC_URL).pathname));
  assert.equal(contentFor('meta[name="twitter:image"]'), imageUrl.href);

  const localImagePath = imageUrl.pathname.slice(new URL(PUBLIC_URL).pathname.length);
  assert.ok(localImagePath, 'Social image path should be inside the project base path');
  const image = await readFile(new URL(`../${localImagePath}`, import.meta.url));
  assert.equal(image.toString('ascii', 1, 4), 'PNG');
  assert.equal(image.readUInt32BE(16), 1200);
  assert.equal(image.readUInt32BE(20), 630);
  assert.doesNotMatch(socialPreview, /<text\b|aria-label=/i, 'The shared image must not contain language-specific copy');
  assert.equal(document.querySelectorAll('link[rel="canonical"]').length, 1);
  assert.equal(document.querySelectorAll('link[hreflang]').length, 0);
  assert.equal(document.querySelectorAll('meta[property="og:locale:alternate"]').length, 0);
  assert.equal(document.querySelectorAll('script[type="application/ld+json"]').length, 0);
  assert.match(workflow, /uses:\s*actions\/upload-pages-artifact@v3[\s\S]*?with:\s*path:\s*\./);
  assert.match(workflow, /uses:\s*actions\/deploy-pages@v4/);

  for (const property of [
    'og:type',
    'og:url',
    'og:image',
    'og:image:width',
    'og:image:height',
    'og:image:alt',
    'og:site_name',
  ]) {
    assert.equal(document.querySelectorAll(`meta[property="${property}"]`).length, 1, `${property} must not be duplicated`);
  }
});

test('all textual SEO metadata and Open Graph locale follow language changes', async () => {
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  const dom = new JSDOM(html, { url: PUBLIC_URL });
  const { document } = dom.window;
  const i18n = createI18n({
    navigatorObject: { language: 'es' },
    storage: undefined,
    documentObject: document,
  });
  const localizedMetadata = [
    ['meta[name="description"]', 'app.description'],
    ['meta[property="og:title"]', 'app.title'],
    ['meta[property="og:description"]', 'app.description'],
    ['meta[property="og:image:alt"]', 'seo.socialImageAlt'],
    ['meta[property="og:site_name"]', 'app.title'],
    ['meta[property="og:locale"]', 'seo.ogLocale'],
    ['meta[name="twitter:title"]', 'app.title'],
    ['meta[name="twitter:description"]', 'app.description'],
  ];
  const expectedOgLocales = {
    es: 'es_ES',
    en: 'en_US',
    ca: 'ca_ES',
    eu: 'eu_ES',
    gl: 'gl_ES',
    'ca-val': 'ca_ES',
  };

  for (const [language, dictionary] of Object.entries(dictionaries)) {
    assert.equal(i18n.setLanguage(language, { persist: false }), true);
    assert.equal(document.documentElement.lang, language);
    assert.equal(document.title, dictionary['app.title']);
    assert.equal(dictionary['seo.ogLocale'], expectedOgLocales[language]);
    assert.ok(
      dictionary['app.description'].length >= 50 && dictionary['app.description'].length <= 160,
      `${language} description should be concise and useful`,
    );
    for (const [selector, key] of localizedMetadata) {
      assert.equal(document.querySelectorAll(selector).length, 1, `${selector} must remain unique`);
      assert.equal(document.querySelector(selector).content, dictionary[key], `${selector} should use ${language}`);
    }
    assert.equal(document.querySelector('link[rel="canonical"]').href, PUBLIC_URL);
    assert.equal(document.querySelector('meta[property="og:url"]').content, PUBLIC_URL);
  }

  dom.window.close();
});

test('missing SEO translations fall back to Spanish and never clear HTML metadata', async () => {
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  const fallbackDom = new JSDOM(html, { url: PUBLIC_URL });
  const fallbackI18n = createI18n({
    navigatorObject: { language: 'en' },
    storage: undefined,
    documentObject: fallbackDom.window.document,
    dictionarySet: { es: dictionaries.es, en: {} },
  });
  fallbackI18n.applyTranslations();
  assert.equal(fallbackDom.window.document.title, dictionaries.es['app.title']);
  assert.equal(
    fallbackDom.window.document.querySelector('meta[name="description"]').content,
    dictionaries.es['app.description'],
  );
  assert.equal(
    fallbackDom.window.document.querySelector('meta[property="og:image:alt"]').content,
    dictionaries.es['seo.socialImageAlt'],
  );
  fallbackDom.window.close();

  const unavailableDom = new JSDOM(html, { url: PUBLIC_URL });
  const unavailableI18n = createI18n({
    navigatorObject: { language: 'en' },
    storage: undefined,
    documentObject: unavailableDom.window.document,
    dictionarySet: { es: {}, en: {} },
  });
  unavailableI18n.applyTranslations();
  assert.equal(unavailableDom.window.document.title, dictionaries.es['app.title']);
  assert.equal(
    unavailableDom.window.document.querySelector('meta[name="description"]').content,
    dictionaries.es['app.description'],
  );
  unavailableDom.window.close();
});

test('direct root-page loads initialize SEO from the saved or detected language', async () => {
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  const browserLanguageByAppLanguage = {
    es: 'es-MX',
    en: 'en-US',
    ca: 'ca-ES',
    eu: 'eu-ES',
    gl: 'gl-ES',
    'ca-val': 'ca-ES-valencia',
  };

  for (const [language, browserLanguage] of Object.entries(browserLanguageByAppLanguage)) {
    const dom = new JSDOM(html, { url: PUBLIC_URL });
    const i18n = createI18n({
      navigatorObject: { language: browserLanguage },
      storage: { getItem: () => null },
      documentObject: dom.window.document,
    });
    i18n.applyTranslations();
    assert.equal(i18n.getLanguage(), language);
    assert.equal(dom.window.document.documentElement.lang, language);
    assert.equal(dom.window.document.title, dictionaries[language]['app.title']);
    assert.equal(
      dom.window.document.querySelector('meta[property="og:description"]').content,
      dictionaries[language]['app.description'],
    );
    dom.window.close();
  }

  const savedLanguageDom = new JSDOM(html, { url: PUBLIC_URL });
  const savedLanguageI18n = createI18n({
    navigatorObject: { language: 'es-ES' },
    storage: { getItem: () => 'ca-val' },
    documentObject: savedLanguageDom.window.document,
  });
  savedLanguageI18n.applyTranslations();
  assert.equal(savedLanguageDom.window.document.documentElement.lang, 'ca-val');
  assert.equal(savedLanguageDom.window.document.title, dictionaries['ca-val']['app.title']);
  savedLanguageDom.window.close();
});
