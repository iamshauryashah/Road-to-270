'use strict';
(() => {
  const button = document.getElementById('helpButton');
  const dialog = document.getElementById('helpDialog');
  button.addEventListener('click', () => {
    if (!dialog.open) { dialog.showModal(); dialog.scrollTop = 0; }
  });
  dialog.addEventListener('close', () => button.focus());
})();
