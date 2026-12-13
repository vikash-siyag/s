export const segs = () => location.hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
export const href = (...p) => '#/' + p.map(encodeURIComponent).join('/');
export const onRoute = (fn) => { addEventListener('hashchange', fn); fn(); };
