// Shared by the launcher and the Node importer. An invalid URL must never
// silently turn an external game into a local route.
export function launchLink(game) {
  if (game.url === undefined) {
    if (game.openInNewTab !== undefined) throw Error('openInNewTab needs a URL for ' + game.id);
    return {href:'./' + game.id + '/'};
  }
  if (game.openInNewTab !== undefined && typeof game.openInNewTab !== 'boolean') {
    throw Error('Expected a boolean openInNewTab for ' + game.id);
  }
  const {url} = game;
  let parsed;
  try { parsed = new URL(url); } catch { /* Report the game ID below. */ }
  if (typeof url !== 'string' || !/^https:\/\/[^/?#]/i.test(url) || /[\\\s\x00-\x1f\x7f]/.test(url) ||
      parsed?.protocol !== 'https:' || !parsed.hostname || parsed.username || parsed.password) {
    throw Error('Expected an absolute HTTPS URL without credentials for ' + game.id);
  }
  return {href:parsed.href, target:game.openInNewTab === false ? '_self' : '_blank', rel:'noopener noreferrer'};
}

export function localFile(name) {
  return typeof name === 'string' && !/[\\:?#%\x00-\x1f]/.test(name) &&
    name.split('/').every(part => part && part !== '.' && part !== '..');
}

// A game can stay visible and favouritable even when it cannot be launched.
export function cardState(game, {favourites, onlyFavourites, query, online}) {
  const saved = favourites.has(game.id);
  const matches = (game.title + ' ' + game.category).toLowerCase().includes(query.trim().toLowerCase());
  const visible = matches && (!onlyFavourites || saved);
  const offline = game.url !== undefined && !online;
  return {saved, visible, offline};
}
