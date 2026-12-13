const toggle = document.querySelector('.menu-toggle');
const navigation = document.querySelector('#site-nav');

function setMenu(open) {
  toggle.setAttribute('aria-expanded', String(open));
  toggle.querySelector('span').textContent = open ? 'Close' : 'Menu';
  navigation.classList.toggle('is-open', open);
}

document.documentElement.classList.add('js');
toggle.hidden = false;
toggle.addEventListener('click', () => {
  const open = toggle.getAttribute('aria-expanded') !== 'true';
  setMenu(open);
  if (open) navigation.querySelector('a').focus();
});

document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && navigation.classList.contains('is-open')) {
    setMenu(false);
    toggle.focus();
  }
});

document.addEventListener('click', event => {
  if (navigation.classList.contains('is-open') && !toggle.contains(event.target) &&
      (!navigation.contains(event.target) || event.target.closest('a'))) {
    setMenu(false);
  }
});

matchMedia('(max-width: 1170px)').addEventListener('change', () => setMenu(false));

const valentineBanner = document.querySelector('[data-valentine-banner]');
if (valentineBanner) {
  const date = new Date();
  valentineBanner.hidden = !(date.getMonth() === 0 || (date.getMonth() === 1 && date.getDate() <= 14));
}
