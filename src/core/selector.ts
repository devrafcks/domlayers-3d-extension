/** Seletor curto e legível; único no documento sempre que possível. */
export function selectorFor(element: Element, maxDepth = 4): string {
  const root = element.getRootNode() as Document | ShadowRoot;
  const parts: string[] = [];
  let node: Element | null = element;

  while (node && parts.length < maxDepth) {
    const own = segment(node, parts.length === 0);
    parts.unshift(own);
    const candidate = parts.join(' > ');
    if (own.startsWith('#') || matchesOnly(root, candidate, element)) return candidate;
    node = node.parentElement;
  }
  return parts.join(' > ');
}

function segment(element: Element, isTarget: boolean): string {
  if (element.id) return `#${CSS.escape(element.id)}`;
  const tag = element.localName;
  const classes = [...element.classList].slice(0, 2).map((c) => `.${CSS.escape(c)}`);
  if (classes.length > 0) return isTarget && classes.length > 1 ? classes.join('') : `${tag}${classes[0] ?? ''}`;
  const siblings = element.parentElement
    ? [...element.parentElement.children].filter((c) => c.localName === tag)
    : [];
  return siblings.length > 1 ? `${tag}:nth-of-type(${siblings.indexOf(element) + 1})` : tag;
}

function matchesOnly(root: Document | ShadowRoot, selector: string, element: Element): boolean {
  try {
    const found = root.querySelectorAll(selector);
    return found.length === 1 && found[0] === element;
  } catch {
    return false;
  }
}
