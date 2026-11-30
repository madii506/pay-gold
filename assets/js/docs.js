import { $$, boot } from './core.js?v=3';
boot();
const links = $$('#toc a'), map = new Map(links.map(a => [a.getAttribute('href').slice(1), a]));
const o = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) links.forEach(a => a.classList.toggle('on', a === map.get(e.target.id))); }), { rootMargin: '-20% 0px -70% 0px' });
map.forEach((a, id) => { const s = document.getElementById(id); if (s) o.observe(s); });
