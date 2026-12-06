const toggle = document.querySelector('.menu-toggle');
const navigation = document.querySelector('#site-nav');

function setMenu(open) {
  toggle.setAttribute('aria-expanded', String(open));
  toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  navigation.classList.toggle('is-open', open);
}

document.documentElement.classList.add('js');
toggle.hidden = false;
toggle.addEventListener('click', () => setMenu(toggle.getAttribute('aria-expanded') !== 'true'));

document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && navigation.classList.contains('is-open')) {
    setMenu(false);
    toggle.focus();
  }
});

const notes = document.querySelector('#custom-notes');
if (notes) {
  notes.hidden = false;
  notes.addEventListener('submit', event => {
    event.preventDefault();
    const values = Array.from(new FormData(notes), ([key, value]) => `${key}: ${value.trim()}`);
    const draft = ['TYE DYED HIPPIE · Custom Creation Notes', '', ...values].join('\n');
    const url = URL.createObjectURL(new Blob([draft], { type: 'text/plain;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'tye-dyed-hippie-custom-notes.txt';
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    notes.querySelector('[role="status"]').textContent = 'Your draft download has started.';
  });
}
