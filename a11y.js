// a11y.js - accessible names for the Voiceflow web chat (widget-next)
//
// Why: the Voiceflow widget renders icon-only buttons without a name
// (header buttons get title=""), and every other button name is hard-coded
// in English. Accessibility audits (WCAG 2.1 / EN 301 549, 4.1.2 Name, Role,
// Value) flag that. CSS cannot add an accessible name, so this module does it.
//
// How: the widget lives in an open Shadow DOM under <div id="voiceflow-chat">.
// We wait for it, watch it with a MutationObserver and give every button,
// text field and icon an aria-label in the page language (Czech by default).
//
// It starts by itself when imported (fingerprint.js and
// LoadingAnimationExtension.js import it), runs only once per page, never
// throws, and never touches the title/label attributes that our chatbot CSS
// uses as selectors ("Open chat agent", "Close chat agent", "Start new chat",
// "Cancel").

const FLAG = '__hdVoiceflowA11y';
const reported = new WeakSet();

const CS = {
  // English name from the widget -> Czech name
  names: {
    'Open chat agent': 'Otevřít chatbot',
    'Close chat agent': 'Zavřít chatbot',
    'Hide messages': 'Skrýt zprávy',
    'Send': 'Odeslat zprávu',
    'Start dictation': 'Spustit diktování',
    'Stop dictation': 'Zastavit diktování',
    'Add attachment': 'Přiložit soubor',
    'Remove': 'Odebrat',
    'Download': 'Stáhnout',
    'Close': 'Zavřít',
    'Copy': 'Kopírovat',
    'Copied': 'Zkopírováno',
    'Next image': 'Další obrázek',
    'Previous image': 'Předchozí obrázek',
    'Image viewer': 'Prohlížeč obrázků',
    'Scrollable table': 'Posuvná tabulka',
    'More options': 'Další možnosti',
    'Restart chat': 'Začít nový chat',
    'Close chat': 'Zavřít chat',
    'Mute chat': 'Ztlumit zvuk chatu',
    'Unmute chat': 'Zapnout zvuk chatu',
    'Start new chat': 'Začít nový chat',
    'Cancel': 'Zavřít',
    'Restart conversation': 'Začít nový chat',
    'Submit': 'Potvrdit',
    'Privacy policy': 'Zásady ochrany osobních údajů',
    'Privacy notice': 'Informace o ochraně osobních údajů',
    'Like': 'Užitečná odpověď',
    'Dislike': 'Neužitečná odpověď',
    'Previous': 'Předchozí',
    'Next': 'Další',
    'Unmute microphone': 'Zapnout mikrofon',
    'Mute or unmute microphone': 'Vypnout nebo zapnout mikrofon',
    'Voice mode': 'Hlasový režim',
    'Talk to a person': 'Spojit s pracovníkem',
    'Download transcript': 'Stáhnout přepis konverzace',
  },
  // visible English text inside buttons that our CSS does not translate
  texts: {
    'Restart conversation': 'Začít nový chat',
    'Download transcript': 'Stáhnout přepis konverzace',
    'Submit': 'Potvrdit',
    'Privacy policy': 'Zásady ochrany osobních údajů',
  },
  scrollToBottom: 'Přejít na nejnovější zprávu',
  messageInput: 'Napište zprávu',
  fileInput: 'Přiložit soubor',
  headerFallback: 'Ztlumit nebo zapnout zvuk chatu',
};

const EN = {
  names: {},
  texts: {},
  scrollToBottom: 'Scroll to the latest message',
  messageInput: 'Type a message',
  fileInput: 'Add attachment',
  headerFallback: 'Mute or unmute chat',
};

// Icons, recognised by the start of their SVG path
// (taken from the widget-next icon set, bundle 2.211.0).
const ICONS = {
  reset: 'M5.75 5C',
  close: 'M17.7478 7.31915',
  more: 'M4 12C4 11.1716',
  mute: 'M12.376 6.434',      // shown while the chat is muted
  minus: 'M15 8a.84',
  copy: 'M14 5.5C15.069',
  checkmark: 'M18.7221 7.16573',
  attachment: 'M12.3818 5.13473',
  thumbsUp: 'M5.29398 20.4966',
  arrowLeft: 'M14.25 7.281a',
  arrowRight: 'M16.75 20C',
  microphone: 'M8.56574 7.41994',
  microphoneMuted: 'M6.25535 15.2499',
  handoff: 'M6.0968 9.59334',
  send: 'M12.5 16.25C12.5 16',
  download: 'M12 4C16.4183 4 20',
};
const ICON_NAMES = {
  reset: 'Restart chat', close: 'Close', more: 'More options', mute: 'Unmute chat',
  minus: 'Close chat', copy: 'Copy', checkmark: 'Copied', attachment: 'Add attachment',
  microphone: 'Start dictation', microphoneMuted: 'Unmute microphone', handoff: 'Talk to a person',
  send: 'Send',
};
// buttons recognised by their widget class
const CLASS_NAMES = [
  ['vfrc-chat-input__mute-microphone', 'Mute or unmute microphone'],
  ['vfrc-chat-input__voice-mode', 'Voice mode'],
  ['vfrc-chat-input__handoff', 'Talk to a person'],
  ['vfrc-voice-error__buttons-close', 'Close'],
  ['vfrc-voice-error__buttons-copy', 'Copy'],
  ['vfrc-footer__start-button', 'Start new chat'],
];

function iconOf(btn) {
  const path = btn.querySelector('svg path');
  const d = path ? path.getAttribute('d') || '' : '';
  return Object.keys(ICONS).find((k) => d.startsWith(ICONS[k])) || '';
}

function lang() {
  const l = (document.documentElement.getAttribute('lang') || 'cs').toLowerCase();
  return l.startsWith('en') ? EN : CS;
}

function tr(L, english) {
  if (!english) return '';
  const key = english.trim();
  return L.names[key] || (L === EN ? key : '');
}

function setAttr(el, name, value) {
  if (value && el.getAttribute(name) !== value) el.setAttribute(name, value);
}

function hideIcons(el) {
  el.querySelectorAll('svg').forEach((svg) => {
    setAttr(svg, 'aria-hidden', 'true');
    setAttr(svg, 'focusable', 'false');
  });
}

function visibleText(el) {
  return (el.textContent || '').replace(/\s+/g, ' ').trim();
}

function headerName(L, btn) {
  const icon = iconOf(btn);
  if (icon === 'close' || icon === 'minus') return tr(L, 'Close chat');
  if (icon && ICON_NAMES[icon]) return tr(L, ICON_NAMES[icon]);
  // the only header icon we cannot fingerprint is "volume" (= Mute chat)
  return L.headerFallback;
}

// icon-only buttons inside messages: feedback thumbs, carousel arrows, copy ...
function contentName(L, btn) {
  const cls = typeof btn.className === 'string' ? btn.className : '';
  const byClass = CLASS_NAMES.find(([c]) => cls.includes(c));
  if (byClass) return tr(L, byClass[1]);
  const icon = iconOf(btn);
  const feedback = btn.closest('.vfrc-feedback');
  if (feedback) {
    // thumbs up, then thumbs down (the same icon, rotated)
    const buttons = [...feedback.querySelectorAll('button')].filter((x) => !visibleText(x));
    return tr(L, buttons.indexOf(btn) === 1 ? 'Dislike' : 'Like');
  }
  if (icon === 'arrowLeft' || icon === 'arrowRight' || btn.closest('.vfrc-carousel')) {
    const box = btn.closest('.vfrc-carousel') || btn.parentElement;
    if (box && box !== btn) {
      const b = btn.getBoundingClientRect();
      const c = box.getBoundingClientRect();
      if (b.width && c.width) return tr(L, b.left + b.width / 2 < c.left + c.width / 2 ? 'Previous' : 'Next');
    }
    return tr(L, icon === 'arrowRight' ? 'Next' : 'Previous');
  }
  if (icon && ICON_NAMES[icon]) return tr(L, ICON_NAMES[icon]);
  return '';
}

function translateTexts(L, btn) {
  if (L === EN || btn.hasAttribute('label')) return; // label=... is styled by our CSS
  const walker = document.createTreeWalker(btn, NodeFilter.SHOW_TEXT);
  let node;
  while ((node = walker.nextNode())) {
    const t = node.nodeValue.trim();
    if (L.texts[t]) node.nodeValue = node.nodeValue.replace(t, L.texts[t]);
  }
}

function labelButton(L, btn) {
  const cls = btn.className && typeof btn.className === 'string' ? btn.className : '';
  const title = btn.getAttribute('title');
  const aria = btn.getAttribute('aria-label');
  const label = btn.getAttribute('label');
  let name = '';
  let setTitle = true;

  if (cls.includes('vfrc-launcher')) {
    // CSS selects the launcher by its English title -> leave title alone
    name = tr(L, title) || tr(L, aria);
    setTitle = false;
  } else if (cls.includes('vfrc-header--button')) {
    name = tr(L, title) || tr(L, aria) || headerName(L, btn);
  } else if (cls.includes('vfrc-footer__content-scroll-to-bottom-button')) {
    name = L.scrollToBottom;
  } else if (label) {
    // "Start new chat" / "Cancel" dialog buttons; CSS selects them by label
    name = tr(L, label);
    setTitle = false;
  } else {
    translateTexts(L, btn);
    const text = visibleText(btn);
    if (aria) name = tr(L, aria);
    else if (title) name = tr(L, title);
    if (!name && text && L.names[text]) name = L.names[text];
    if (!name && !text) name = contentName(L, btn);
    if (!name && !text && !aria && !title) {
      const svgTitle = btn.querySelector('svg title');
      name = svgTitle ? tr(L, svgTitle.textContent) : '';
      if (!name && !reported.has(btn)) { reported.add(btn); console.debug('[HD a11y] unlabeled button', btn); }
    }
    // buttons with their own visible text keep it as the name (WCAG 2.5.3)
    if (text && !L.names[text]) { name = ''; }
  }

  if (name) {
    setAttr(btn, 'aria-label', name);
    if (setTitle && title !== null) setAttr(btn, 'title', name);
    else if (setTitle && !visibleText(btn)) setAttr(btn, 'title', name);
  }
  if (btn.getAttribute('aria-label') || !visibleText(btn)) hideIcons(btn);
}

function labelField(L, el) {
  if (el.getAttribute('aria-label') || el.getAttribute('aria-labelledby')) return;
  if (el.tagName === 'TEXTAREA' || el.classList.contains('vfrc-chat-input')) {
    setAttr(el, 'aria-label', L.messageInput);
  } else if (el.type === 'file') {
    setAttr(el, 'aria-label', L.fileInput);
  } else if (el.placeholder) {
    setAttr(el, 'aria-label', el.placeholder);
  }
}

function pass(root) {
  try {
    const L = lang();
    root.querySelectorAll('button, [role="button"]').forEach((b) => labelButton(L, b));
    root.querySelectorAll('textarea, input:not([type="hidden"])').forEach((f) => labelField(L, f));
    root.querySelectorAll('[aria-label]').forEach((el) => {
      if (el.tagName === 'BUTTON') return;
      const cz = tr(L, el.getAttribute('aria-label'));
      if (cz) setAttr(el, 'aria-label', cz);
    });
  } catch (e) {
    console.debug('[HD a11y] pass failed', e);
  }
}

function watch(host) {
  const root = host.shadowRoot;
  if (!root || root.__hdA11y) return;
  root.__hdA11y = true;
  let queued = false;
  const schedule = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; pass(root); });
  };
  new MutationObserver(schedule).observe(root, {
    childList: true,
    subtree: true,
    characterData: true,
    attributes: true,
    attributeFilter: ['title', 'aria-label', 'label', 'class'],
  });
  pass(root);
}

function start() {
  const find = () => {
    const host = document.getElementById('voiceflow-chat');
    if (host && host.shadowRoot) watch(host);
  };
  find();
  // the widget mounts after chat.load(); it can also be destroyed and re-created
  new MutationObserver(find).observe(document.documentElement, { childList: true, subtree: false });
  if (document.body) new MutationObserver(find).observe(document.body, { childList: true });
  let tries = 0;
  const timer = setInterval(() => {
    find();
    if (++tries > 600) clearInterval(timer); // 5 minutes
  }, 500);
}

try {
  if (typeof window !== 'undefined' && typeof document !== 'undefined' && !window[FLAG]) {
    window[FLAG] = true;
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
    else start();
  }
} catch (e) {
  console.debug('[HD a11y] init failed', e);
}

export const VoiceflowA11y = { pass, watch };
