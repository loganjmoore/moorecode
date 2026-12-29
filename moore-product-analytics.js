/* Moore product analytics: PostHog (posthog-js) with session replay, autocapture,
 * the shared funnel event taxonomy, attribution and experiment flags.
 * Loaded by each product site. Honors the site's existing analytics consent choice,
 * Global Privacy Control and Do Not Track. Never throws into the host page.
 * Exposes window.mooreAnalytics and hooks window.mooreTrack so one call fans out
 * to PostHog and to the Click Shield pixel loader.
 */
(function () {
  'use strict';
  if (window.__mooreProductAnalytics) return;
  window.__mooreProductAnalytics = true;

  var TAXONOMY = ['page_view', 'signup_started', 'signup_step_completed', 'card_step_viewed', 'card_added',
    'trial_started', 'first_key_action', 'feature_used', 'trial_ending_viewed', 'subscription_converted',
    'cancel_started', 'cancel_reason', 'checkout_abandoned', 'experiment_exposure', 'identify'];
  // Legacy consent-era event names -> taxonomy names.
  var LEGACY = { signup_completed: ['signup_step_completed', { step: 'account_created' }], lead_submitted: ['first_key_action', { action: 'lead_form' }] };
  // mooreTrack pixel names (Click Shield tags.js) -> taxonomy names.
  var PIXEL = { PageView: 'page_view', CompleteRegistration: ['signup_step_completed', { step: 'account_created' }], StartTrial: 'trial_started', Subscribe: 'subscription_converted', Purchase: 'subscription_converted', Lead: ['first_key_action', { action: 'lead_form' }] };
  var ATTR_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'gclid', 'fbclid', 'msclkid'];
  var ATTR_STORE = 'moore_attribution_v1';
  var OWNER_EMAIL = 'loganjmoore@gmail.com';
  var excludedOwner = false;
  var EXPERIMENT_FLAGS = [];
  var config = null, ph = null, loading = false, started = false, queue = [], lastPath = null, identified = null, withdrawn = false;
  var safe = function (fn, fallback) { try { return fn(); } catch (e) { return fallback; } };

  function readConfig() {
    var el = document.getElementById('moore-analytics-config') || document.getElementById('website-posthog-config');
    if (el) { var v = safe(function () { return JSON.parse(el.textContent); }); if (v) return Promise.resolve(v); }
    return fetch('/posthog-config.json', { credentials: 'omit' }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
  }

  function optOut() {
    return safe(function () { return navigator.globalPrivacyControl === true || ['1', 'yes'].indexOf(String(navigator.doNotTrack || window.doNotTrack || '').toLowerCase()) >= 0; }, true);
  }
  // Keep tracking off private, account, payment and card pages, including client-side navigation.
  var GUARDED_PATHS = ["/account", "/admin", "/api", "/app", "/auth", "/billing", "/checkout", "/client", "/clients", "/dashboard", "/employee", "/family", "/forgot", "/invite", "/kyc", "/login", "/logout", "/onboarding", "/password", "/pay", "/payment", "/payments", "/portal", "/reset", "/reset-password", "/settings", "/setup", "/sign-in", "/sign-up", "/signin", "/signup", "/stripe", "/upload", "/register"];
  var guardStopped = false;
  function guardIsPrivate() {
    var p = location.pathname.toLowerCase().replace(/\.html$/, '').replace(/\/+$/, '') || '/';
    return GUARDED_PATHS.some(function (x) { return p === x || p.indexOf(x + '/') === 0; }) ||
      /kyc|business[-_]?valid|bank|payout|payment[-_]?method|add[-_]?card|card[-_]?setup|billing[-_]?card|\/billing|\/checkout|\/pay(\/|$)|\/portal\/|token|stripe/i.test(p + location.search);
  }
  function consentState() {
    if (guardIsPrivate()) return 'declined';
    if (withdrawn || optOut()) return 'declined';
    if (!config) return 'pending';
    if (navigator.webdriver === true || /HeadlessChrome/.test(navigator.userAgent || '')) return 'declined';
    if (safe(function () { return localStorage.getItem('website_posthog_internal') === '1'; }, false)) return 'declined';
    if (excludedOwner || safe(function () { return sessionStorage.getItem('website_posthog_internal') === '1'; }, false)) return 'declined';
    var keys = [];
    if (config.consentKey) keys.push(config.consentKey);
    (config.consentKeys || []).forEach(function (k) { keys.push(k); });
    if (config.consentMode === 'always' || !keys.length) return 'accepted';
    var accepted = false, declined = false;
    keys.forEach(function (k) {
      var raw = safe(function () { return localStorage.getItem(k); }, null);
      if (raw == null) return;
      var v = raw; try { v = JSON.parse(raw); } catch (e) {}
      if (config.consentKind === 'public-analytics') {
        if (v && v.value === 'granted' && Number.isFinite(v.expires) && v.expires > Date.now()) accepted = true;
        else declined = true;
      }
      else if (v === 'accepted' || v === 'granted') accepted = true;
      else if (v && typeof v === 'object') { if (v.analytics === true) accepted = true; else if (v.analytics === false) declined = true; }
      else declined = true;
    });
    return accepted ? 'accepted' : declined ? 'declined' : 'pending';
  }

  function attribution() {
    var now = Date.now(), saved = safe(function () { return JSON.parse(localStorage.getItem(ATTR_STORE)); }, null);
    if (saved && (!saved.at || now - saved.at > 30 * 86400000)) saved = null;
    var fresh = {}, q = safe(function () { return new URLSearchParams(location.search); }, null);
    if (q) ATTR_KEYS.forEach(function (k) { var v = q.get(k); if (v) fresh[k] = String(v).slice(0, 256); });
    if (Object.keys(fresh).length) {
      fresh.at = now;
      fresh.landing_page = location.pathname;
      fresh.referrer = document.referrer ? String(document.referrer).slice(0, 512) : '';
      saved = fresh;
      safe(function () { localStorage.setItem(ATTR_STORE, JSON.stringify(saved)); });
    }
    var out = {};
    if (saved) ATTR_KEYS.concat(['landing_page']).forEach(function (k) { if (saved[k]) out[k] = saved[k]; });
    out.referrer = (saved && saved.referrer) || (document.referrer || '');
    try { out.referring_domain = out.referrer ? new URL(out.referrer).hostname : '$direct'; } catch (e) {}
    return out;
  }

  function isSensitivePath() {
    var p = location.pathname;
    var list = (config && config.replayExcludePaths) || [];
    return list.some(function (x) { return p.indexOf(x) === 0; }) || /kyc|business[-_]?valid|bank|payout|payment[-_]?method|add[-_]?card|card[-_]?setup|billing[-_]?card|\/billing|\/checkout|\/pay(\/|$)|\/portal\/|token|stripe/i.test(p + location.search);
  }

  function loadLibrary(cb) {
    if (window.posthog && window.posthog.__loaded && window.posthog.capture) return cb(window.posthog);
    if (loading) { var t = setInterval(function () { if (window.posthog && window.posthog.__loaded) { clearInterval(t); cb(window.posthog); } }, 100); return; }
    loading = true;
    var s = document.createElement('script');
    s.async = true;
    s.src = (config.assetsHost || 'https://us-assets.i.posthog.com') + '/static/array.full.js';
    s.onload = function () { if (window.posthog) cb(window.posthog); };
    (document.head || document.documentElement).appendChild(s);
  }

  function start() {
    if (started || !config || consentState() !== 'accepted') return;
    started = true;
    loadLibrary(function (lib) {
      if (consentState() !== 'accepted') { started = false; return; }
      safe(function () {
        lib.init(config.key, {
          api_host: config.host || 'https://us.i.posthog.com',
          defaults: '2025-05-24',
          autocapture: true,
          enable_heatmaps: true,
          capture_exceptions: true,
          capture_pageview: false,
          capture_pageleave: true,
          persistence: 'localStorage+cookie',
          person_profiles: 'identified_only',
          disable_session_recording: isSensitivePath(),
          session_recording: { maskAllInputs: true, maskInputOptions: { password: true } },
          respect_dnt: true,
          before_send: function (e) { return guardIsPrivate() ? null : e; },
          loaded: function (p) {
            ph = p;
            if (consentState() !== 'accepted') { stop(); return; }
            safe(function () { p.opt_in_capturing && p.opt_in_capturing(); });
            safe(function () { p.register(Object.assign({ product: config.product, surface: config.surface || 'marketing', analytics_loader: 'moore-product-analytics' }, attribution())); });
            safe(function () { if (isSensitivePath()) p.stopSessionRecording && p.stopSessionRecording(); });
            pageview(true);
            flush();
            exposeFlags();
          }
        });
      });
    });
  }

  function stop() {
    safe(function () { if (ph) { ph.stopSessionRecording && ph.stopSessionRecording(); ph.opt_out_capturing && ph.opt_out_capturing(); ph.reset && ph.reset(); } });
    queue = [];
    ph = null; started = false; identified = null; lastPath = null;
  }

  function clean(props) {
    var out = {};
    if (props && typeof props === 'object') Object.keys(props).forEach(function (k) {
      if (k === 'email' || k === 'password') return; // email only goes to identify
      var v = props[k];
      if (v == null) return;
      out[k] = typeof v === 'string' ? v.slice(0, 512) : v;
    });
    return out;
  }

  function capture(name, props) {
    if (typeof name !== 'string' || !name) return false;
    var state = consentState();
    if (state !== 'accepted') return false;
    var item = { name: name, props: clean(props) };
    if (!ph) { if (queue.length < 100) queue.push(item); if (state === 'accepted') start(); return true; }
    safe(function () { ph.capture(item.name, Object.assign({ product: config.product, page_path: location.pathname }, item.props)); });
    return true;
  }
  function flush() { var q = queue; queue = []; q.forEach(function (i) { if (i.name === '__identify') { identified = null; identify(i.props.id, i.props.person && i.props.person.email, i.props.person); } else capture(i.name, i.props); }); }

  function pageview(initial) {
    if (lastPath === location.pathname && !initial) return;
    lastPath = location.pathname;
    capture('page_view', { $current_url: location.origin + location.pathname, $pathname: location.pathname });
    if (/^\/(register|signup|sign-up)\/?$/.test(location.pathname)) capture('signup_started', { source: 'page' });
    safe(function () { if (ph && isSensitivePath() && ph.stopSessionRecording) ph.stopSessionRecording(); });
  }

  function identify(id, email, props) {
    if (!id) return;
    var normalizedEmail = email && typeof email === 'string' ? email.trim().toLowerCase() : '';
    if (normalizedEmail === OWNER_EMAIL || String(id).trim().toLowerCase() === OWNER_EMAIL) {
      excludedOwner = true;
      safe(function () { sessionStorage.setItem('website_posthog_internal', '1'); });
      stop();
      return;
    }
    var state = consentState();
    if (state !== 'accepted') return;
    var key = String(id);
    if (identified === key && !email) return;
    identified = key;
    var person = Object.assign({}, clean(props));
    if (email && typeof email === 'string') person.email = email.trim().toLowerCase().slice(0, 320);
    if (!ph) { queue.push({ name: '__identify', props: { id: key, person: person } }); if (state === 'accepted') start(); return; }
    safe(function () { ph.identify(config.product + ':' + key, person); });
  }

  function exposeFlags() {
    safe(function () {
      var flags = (config.experimentFlags || []).concat(EXPERIMENT_FLAGS);
      flags.forEach(function (f) { ph.getFeatureFlag && ph.getFeatureFlag(f); });
    });
  }
  function variant(flag) {
    return safe(function () { return ph && ph.getFeatureFlag ? ph.getFeatureFlag(flag) : undefined; }, undefined);
  }
  function onVariant(flag, cb) {
    var tries = 0;
    (function poll() {
      var v = variant(flag);
      if (v !== undefined || tries++ > 50 || consentState() === 'declined') { safe(function () { cb(v === undefined ? 'control' : v); }); return; }
      if (consentState() === 'accepted') start();
      setTimeout(poll, 100);
    })();
  }

  // Public API
  var api = {
    track: capture,
    captureException: function (err, props) { if (consentState() === 'declined') return false; safe(function () { if (ph && ph.captureException) ph.captureException(err, Object.assign({ product: config && config.product, page_path: location.pathname }, clean(props))); }); return true; },
    identify: identify,
    reset: function () { identified = null; queue = []; safe(function () { ph && ph.reset(); }); },
    variant: variant,
    onVariant: onVariant,
    consent: consentState,
    config: function () { return config; }
  };
  window.mooreAnalytics = api;

  // Hook window.mooreTrack: keep whatever the pixel loader defines, and mirror calls into PostHog.
  var pixelFn = typeof window.mooreTrack === 'function' ? window.mooreTrack : null;
  function fanout(name, params) {
    safe(function () { if (pixelFn && pixelFn !== fanout) pixelFn(name, params); });
    safe(function () {
      var m = PIXEL[name];
      if (m) { if (Array.isArray(m)) capture(m[0], Object.assign({}, m[1], clean(params))); else capture(m, params); }
      else if (typeof name === 'string') capture(name, params);
      if (params && (params.user_id || params.email) && /signup|login|identify|CompleteRegistration/i.test(name)) identify(params.user_id || params.email, params.email);
    });
  }
  safe(function () {
    Object.defineProperty(window, 'mooreTrack', {
      configurable: true,
      enumerable: true,
      get: function () { return fanout; },
      set: function (fn) { if (fn !== fanout) pixelFn = fn; }
    });
  });

  // Legacy consent-era events dispatched by the apps.
  window.addEventListener('website:analytics-event', function (e) {
    safe(function () {
      var d = (e && e.detail) || {}, n = d.name;
      if (!n) return;
      var m = LEGACY[n];
      if (m) capture(m[0], Object.assign({}, m[1], clean(d.props)));
      else if (TAXONOMY.indexOf(n) >= 0) capture(n, d.props);
    });
  });
  window.addEventListener('moore:analytics', function (e) {
    safe(function () { var d = (e && e.detail) || {}; if (d.event) capture(d.event, d.props); if (d.user_id) identify(d.user_id, d.email, d.person); });
  });
  window.addEventListener('moore:identify', function (e) { safe(function () { var d = e.detail || {}; identify(d.user_id || d.id, d.email, d.person); }); });

  function refresh() { var s = consentState(); if (s === 'accepted') { if (!started) start(); } else if (s === 'declined') stop(); }
  window.addEventListener('website:analytics-withdrawal', function () { withdrawn = true; stop(); });
  window.addEventListener('website:analytics-consent', function () { withdrawn = false; refresh(); });
  ['venuebill:consent-updated', 'storage'].forEach(function (n) { window.addEventListener(n, refresh); });

  ['pushState', 'replaceState'].forEach(function (k) {
    safe(function () { var orig = history[k]; history[k] = function () { var r = orig.apply(this, arguments); safe(function () { if (guardIsPrivate() && started) { guardWasPrivate = true; stop(); } }); safe(function () { setTimeout(function () { pageview(false); }, 0); }); return r; }; });
  });
  window.addEventListener('popstate', function () { safe(function () { if (guardIsPrivate() && started) { guardWasPrivate = true; stop(); } pageview(false); }); });

  // Signup CTA clicks count as signup_started.
  document.addEventListener('click', function (ev) {
    safe(function () {
      var a = ev.target && ev.target.closest && ev.target.closest('a[href],button');
      if (!a) return;
      var href = a.getAttribute('href') || '';
      if (/\/(register|signup|sign-up|api\/trial)(\/|\?|$)/.test(href) && !/^\/(register|signup)/.test(location.pathname)) capture('signup_started', { source: 'cta' });
    });
  }, true);

  var guardWasPrivate = guardIsPrivate();
  setInterval(function () {
    if (!config) return;
    var nowPrivate = guardIsPrivate();
    if (nowPrivate !== guardWasPrivate) { guardWasPrivate = nowPrivate; refresh(); return; }
    var state = consentState();
    if (state === 'accepted' && !started) start();
    else if (state === 'declined' && started) stop();
  }, 1000);

  readConfig().then(function (c) {
    if (!c || !/^phc_[A-Za-z0-9_-]+$/.test(c.key || '') || !c.product || c.product === 'pancakebudget.com') return;
    var hosts = c.hosts || [c.product, 'www.' + c.product];
    if (hosts.indexOf(location.hostname) < 0 && !(c.allowHostSuffix && location.hostname.slice(-c.product.length - 1) === '.' + c.product)) return;
    config = c;
    refresh();
  });
})();
