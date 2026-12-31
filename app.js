// Ancienne adresse du programme : une page gardée en mémoire se recharge, une seule fois.
if (!sessionStorage.neuf) { sessionStorage.neuf = 1; fetch(location.href, { cache: 'reload' }).then(() => location.reload()) }
