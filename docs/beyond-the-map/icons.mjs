import { portrait } from './illustration.mjs';

export function decorate(root = document) {
  for (const el of root.querySelectorAll('[data-icon]:empty')) {
    const image = portrait(el.dataset.icon);
    if (image) el.append(image);
    el.setAttribute('aria-hidden','true');
  }
}
