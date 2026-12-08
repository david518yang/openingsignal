export interface MobileListObserverOptions {
  hasMoreCards: boolean;
  onLoadMore: () => void;
  root?: Element | null;
}

/**
 * Use the list container as the IntersectionObserver root when it is the
 * overflow scroll box so rootMargin triggers before the bottom edge.
 */
export function resolveScrollObserverRoot(container: Element | null): Element | null {
  if (!container) return null;

  return container.scrollHeight > container.clientHeight ? container : null;
}

/**
 * Attach an IntersectionObserver to the mobile list sentinel once mounted.
 */
export function observeMobileListSentinel(
  sentinel: Element | null,
  options: MobileListObserverOptions,
  ObserverCtor: typeof IntersectionObserver | undefined =
    typeof IntersectionObserver !== "undefined" ? IntersectionObserver : undefined
): () => void {
  if (!sentinel || !options.hasMoreCards || !ObserverCtor) return () => {};

  const observer = new ObserverCtor(
    (entries) => {
      if (entries[0]?.isIntersecting && options.hasMoreCards) {
        options.onLoadMore();
      }
    },
    {
      root: options.root ?? null,
      rootMargin: "200px",
    }
  );

  observer.observe(sentinel);

  return () => observer.disconnect();
}
