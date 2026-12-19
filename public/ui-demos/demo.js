// 共享：demo 按钮点击 toast + 底部方案导航
(function () {
  let toastEl = null;
  let toastTimer = null;
  function showToast(msg) {
    if (!toastEl) {
      toastEl = document.createElement('div');
      toastEl.className = 'demo-toast';
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('show'); }, 2200);
  }
  window.demoToast = showToast;
  document.addEventListener('click', function (e) {
    const el = e.target.closest('[data-demo-action]');
    if (!el) return;
    e.preventDefault();
    showToast(el.getAttribute('data-demo-action') || '演示稿：按钮样式预览');
  });
})();
