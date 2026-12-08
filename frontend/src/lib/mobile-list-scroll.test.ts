import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  observeMobileListSentinel,
  resolveScrollObserverRoot,
} from "./mobile-list-scroll";

describe("observeMobileListSentinel", () => {
  it("skips observing while the sentinel is unmounted (map view active) and attaches once mounted", () => {
    const observed: Array<{
      target: Element;
      options: IntersectionObserverInit | undefined;
      trigger: (isIntersecting: boolean) => void;
      disconnected: boolean;
    }> = [];

    class FakeIntersectionObserver {
      private callback: IntersectionObserverCallback;
      private options: IntersectionObserverInit | undefined;
      private record: (typeof observed)[number] | null = null;

      constructor(
        callback: IntersectionObserverCallback,
        options?: IntersectionObserverInit
      ) {
        this.callback = callback;
        this.options = options;
      }

      observe(target: Element) {
        this.record = {
          target,
          options: this.options,
          disconnected: false,
          trigger: (isIntersecting: boolean) => {
            this.callback(
              [{ isIntersecting, target } as IntersectionObserverEntry],
              this as unknown as IntersectionObserver
            );
          },
        };
        observed.push(this.record);
      }

      disconnect() {
        if (this.record) this.record.disconnected = true;
      }
    }

    let loadCount = 0;

    // Initial load while map is shown: sentinel is null.
    const cleanupNull = observeMobileListSentinel(
      null,
      { hasMoreCards: true, onLoadMore: () => { loadCount += 1; } },
      FakeIntersectionObserver as unknown as typeof IntersectionObserver
    );

    assert.equal(observed.length, 0);
    cleanupNull();

    // Switching to mobile list mounts the scroll container and sentinel while hasMoreCards stays true.
    const overflowingContainer = { scrollHeight: 2400, clientHeight: 600 } as unknown as Element;
    const sentinel = {} as Element;

    const cleanupMounted = observeMobileListSentinel(
      sentinel,
      {
        hasMoreCards: true,
        onLoadMore: () => { loadCount += 1; },
        root: resolveScrollObserverRoot(overflowingContainer),
      },
      FakeIntersectionObserver as unknown as typeof IntersectionObserver
    );

    assert.equal(observed.length, 1);
    assert.equal(observed[0].target, sentinel);
    assert.equal(observed[0].options?.root, overflowingContainer);
    assert.equal(observed[0].options?.rootMargin, "200px");

    observed[0].trigger(false);
    assert.equal(loadCount, 0);

    observed[0].trigger(true);
    assert.equal(loadCount, 1);

    cleanupMounted();
    assert.equal(observed[0].disconnected, true);
  });

  it("falls back to viewport root when the scroll container does not overflow", () => {
    const nonOverflowing = { scrollHeight: 600, clientHeight: 600 } as unknown as Element;

    assert.equal(resolveScrollObserverRoot(null), null);
    assert.equal(resolveScrollObserverRoot(nonOverflowing), null);
  });
});
