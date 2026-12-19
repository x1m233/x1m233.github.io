// 独立 Demo：按窗口宽度 / 移动 UA 切换竖屏布局（与游戏内 layout 逻辑近似）
(function () {
  var device = document.querySelector('.device');
  if (!device) return;
  function sync() {
    var portrait = /Android|iPhone|iPod|Mobile|HarmonyOS|OpenHarmony/i.test(navigator.userAgent || '') || window.innerWidth <= 720;
    device.classList.toggle('layout-portrait', portrait);
    device.classList.toggle('layout-landscape', !portrait);
  }
  sync();
  window.addEventListener('resize', sync);
})();
