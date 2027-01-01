// The shop page. Put the address of the store's checkout page between the quotes and every Buy button goes there.
const STORE = '';

document.querySelectorAll('[data-buy]').forEach(a => {
  if (STORE) { a.href = STORE; return; }
  a.textContent = 'On sale soon: $8'; a.classList.add('soon'); a.setAttribute('role', 'link'); a.setAttribute('aria-disabled', 'true');
});

const FLEET = ['c172', 'cub', 'dhc2', 'a124', 'b703', 'c919', 'f16', 'sr71', 'b2', 'spit', 'p51', 'lanc', 'cj1', 'c130', 'dc3', 'a3st'];
document.querySelector('.fleet ul').innerHTML = FLEET.map(f => `<li><img src="img/planes/${f}.webp" width="480" height="270" loading="lazy" alt=""></li>`).join('');
