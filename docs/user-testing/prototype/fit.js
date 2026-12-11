// Scales the fixed-size screen to fill the browser window, so the same file works on a laptop and a phone.
function fitStage() {
  const stage = document.querySelector('.stage');
  const scale = Math.min(window.innerWidth / stage.offsetWidth, window.innerHeight / stage.offsetHeight);
  stage.style.transform = 'scale(' + scale + ')';
}
window.addEventListener('resize', fitStage);
window.addEventListener('load', fitStage);
fitStage();

// A short buzz on phones that support it, like the real controller.
function buzz() {
  if (navigator.vibrate) navigator.vibrate(30);
}
