/** Hash routes: #/ · #/g/<game> · #/g/<game>/<level> */
export type Route = { name: 'catalog' } | { name: 'map'; game: string } | { name: 'level'; game: string; level: string };

function parse(hash: string): Route {
  const parts = hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
  if (parts[0] === 'g' && parts[1]) {
    return parts[2] ? { name: 'level', game: parts[1], level: parts[2] } : { name: 'map', game: parts[1] };
  }
  return { name: 'catalog' };
}

export const route = $state<{ current: Route }>({ current: parse(location.hash) });

window.addEventListener('hashchange', () => {
  route.current = parse(location.hash);
  window.scrollTo(0, 0);
});

export function href(r: Route): string {
  if (r.name === 'map') return `#/g/${r.game}`;
  if (r.name === 'level') return `#/g/${r.game}/${r.level}`;
  return '#/';
}

export function go(r: Route) {
  location.hash = href(r);
}
