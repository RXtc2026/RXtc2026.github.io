(() => {
  'use strict';

  function init() {
    const post = document.getElementById('post');
    const article = document.getElementById('article-container');
    if (!post || !article) return;
    if (document.querySelector('.rxtc-share')) return;

    const titleElement = post.querySelector('.post-title');
    const title = titleElement
      ? titleElement.textContent.trim()
      : document.title.split('|')[0].trim();
    const descriptionMeta = document.querySelector('meta[name="description"]');
    const description = descriptionMeta ? (descriptionMeta.getAttribute('content') || '') : '';
    const url = location.href.split('#')[0];

    const section = document.createElement('section');
    section.className = 'rxtc-share';
    section.setAttribute('aria-label', '分享这篇文章');

    const head = document.createElement('div');
    head.className = 'rxtc-share-head';

    const heading = document.createElement('span');
    heading.className = 'rxtc-share-title';
    heading.textContent = '分享这篇文章';

    const sub = document.createElement('span');
    sub.className = 'rxtc-share-sub';
    sub.textContent = '如果对你有帮助，欢迎转发';

    head.appendChild(heading);
    head.appendChild(sub);
    section.appendChild(head);

    const actions = document.createElement('div');
    actions.className = 'rxtc-share-actions';

    const copyButton = createButton('复制链接', copyLink);
    copyButton.classList.add('is-primary');
    actions.appendChild(copyButton);

    if (navigator.share) {
      actions.appendChild(createButton('系统分享', nativeShare));
    }

    actions.appendChild(createLink(
      '微博',
      'https://service.weibo.com/share/share.php?url=' + encodeURIComponent(url)
        + '&title=' + encodeURIComponent(title)
    ));
    actions.appendChild(createLink(
      'QQ',
      'https://connect.qq.com/widget/shareqq/index.html?url=' + encodeURIComponent(url)
        + '&title=' + encodeURIComponent(title)
        + '&summary=' + encodeURIComponent(description)
    ));
    actions.appendChild(createButton('微信', openWechat));
    actions.appendChild(createLink(
      'X',
      'https://twitter.com/intent/tweet?url=' + encodeURIComponent(url)
        + '&text=' + encodeURIComponent(title)
    ));

    section.appendChild(actions);
    article.insertAdjacentElement('afterend', section);

    const modal = document.createElement('div');
    modal.className = 'rxtc-share-modal';
    modal.hidden = true;

    const backdrop = document.createElement('div');
    backdrop.className = 'rxtc-share-backdrop';

    const dialog = document.createElement('div');
    dialog.className = 'rxtc-share-dialog';
    dialog.setAttribute('role', 'dialog');
    dialog.setAttribute('aria-modal', 'true');
    dialog.setAttribute('aria-label', '微信扫码分享');

    const closeButton = document.createElement('button');
    closeButton.type = 'button';
    closeButton.className = 'rxtc-share-close';
    closeButton.setAttribute('aria-label', '关闭');
    closeButton.textContent = '×';

    const modalTitle = document.createElement('h3');
    modalTitle.textContent = '微信扫码打开';

    const qrBox = document.createElement('div');
    qrBox.className = 'rxtc-share-qr';
    qrBox.textContent = '正在生成二维码…';

    const hint = document.createElement('p');
    hint.className = 'rxtc-share-hint';
    hint.textContent = '打开微信，扫一扫';

    const copyAgain = document.createElement('button');
    copyAgain.type = 'button';
    copyAgain.className = 'rxtc-share-copy';
    copyAgain.textContent = '复制链接';
    copyAgain.addEventListener('click', copyLink);

    dialog.appendChild(closeButton);
    dialog.appendChild(modalTitle);
    dialog.appendChild(qrBox);
    dialog.appendChild(hint);
    dialog.appendChild(copyAgain);
    modal.appendChild(backdrop);
    modal.appendChild(dialog);
    document.body.appendChild(modal);

    closeButton.addEventListener('click', closeWechat);
    backdrop.addEventListener('click', closeWechat);
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && !modal.hidden) closeWechat();
    });

    let qrLoaded = false;

    function openWechat() {
      modal.hidden = false;
      if (qrLoaded) return;

      qrBox.textContent = '正在生成二维码…';
      loadQrcode()
        .then(() => {
          if (typeof window.qrcode !== 'function') {
            throw new Error('qrcode unavailable');
          }
          const qr = window.qrcode(0, 'M');
          qr.addData(url);
          qr.make();
          qrBox.innerHTML = qr.createSvgTag(4, 8);
          qrLoaded = true;
        })
        .catch(() => {
          qrBox.textContent = '二维码生成失败，请复制链接后在微信中打开。';
        });
    }

    function closeWechat() {
      modal.hidden = true;
    }

    function copyLink() {
      copyText(url).then((ok) => {
        toast(ok ? '链接已复制' : '复制失败，请手动复制地址栏');
      });
    }

    async function nativeShare() {
      try {
        await navigator.share({
          title,
          text: description || title,
          url
        });
      } catch (error) {
        if (error && error.name === 'AbortError') return;
        const ok = await copyText(url);
        toast(ok ? '分享失败，链接已复制' : '分享失败，请手动复制地址栏');
      }
    }
  }

  function createButton(label, onClick) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'rxtc-share-btn';
    button.textContent = label;
    button.addEventListener('click', onClick);
    return button;
  }

  function createLink(label, href) {
    const link = document.createElement('a');
    link.className = 'rxtc-share-btn';
    link.href = href;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = label;
    return link;
  }

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text)
        .then(() => true)
        .catch(() => fallbackCopy(text));
    }
    return Promise.resolve(fallbackCopy(text));
  }

  function fallbackCopy(text) {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '-1000px';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();

    let ok = false;
    try { ok = document.execCommand('copy'); } catch (_) { /* 忽略 */ }
    textarea.remove();
    return ok;
  }

  let toastElement = null;
  let toastTimer = 0;

  function toast(message) {
    if (!toastElement) {
      toastElement = document.createElement('div');
      toastElement.className = 'rxtc-share-toast';
      toastElement.hidden = true;
      document.body.appendChild(toastElement);
    }

    window.clearTimeout(toastTimer);
    toastElement.textContent = message;
    toastElement.hidden = false;
    toastTimer = window.setTimeout(() => {
      toastElement.hidden = true;
    }, 2200);
  }

  let qrcodePromise = null;

  function loadQrcode() {
    if (window.qrcode) return Promise.resolve();
    if (qrcodePromise) return qrcodePromise;

    qrcodePromise = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = '/js/qrcode.js';
      script.onload = () => resolve();
      script.onerror = () => {
        qrcodePromise = null;
        reject(new Error('load failed'));
      };
      document.head.appendChild(script);
    });

    return qrcodePromise;
  }

  function start() {
    init();
    window.addEventListener('pjax:complete', init);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
})();
