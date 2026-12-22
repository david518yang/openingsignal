"use client";

import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import { useVirtualizer } from "@tanstack/react-virtual";

/*
 * The desktop lead list renders only the cards near the screen. A territory
 * of 800 leads used to keep every card it had scrolled past in the page,
 * which froze scrolling for up to a quarter second at a time.
 */

// A compact card is 95 to 120 px tall; rows are measured after they render.
const ESTIMATED_CARD_HEIGHT = 105;
const CARD_GAP = 8;

// Cards rendered above and below the screen, so a fast scroll shows no gaps.
const OVERSCAN = 6;

// Ask the server for more leads when the last rendered card is this close.
const NEAR_END = 5;

// Only the first screen of cards slides in; cards reached by scrolling do not.
const ANIMATED_CARDS = 8;
const VISIBLE_IDS_DELAY_MS = 150;

export interface VirtualLeadListHandle {
  /** Scrolls the card into view; false when the id is not in the list. */
  scrollToId: (id: string) => boolean;
}

interface VirtualLeadListProps<T> {
  items: T[];
  getId: (item: T) => string;
  renderItem: (item: T) => ReactNode;
  /** The element that scrolls; the list may sit below a header inside it. */
  scrollRef: RefObject<HTMLElement>;
  /** Wraps each rendered card (hover prefetch, card refs). */
  itemProps?: (id: string) => Record<string, unknown>;
  /** The ids on screen, after scrolling settles. */
  onVisibleIdsChange?: (ids: string[]) => void;
  onNearEnd?: () => void;
}

function VirtualLeadListInner<T>(
  {
    items,
    getId,
    renderItem,
    scrollRef,
    itemProps,
    onVisibleIdsChange,
    onNearEnd,
  }: VirtualLeadListProps<T>,
  ref: React.ForwardedRef<VirtualLeadListHandle>
) {
  const listRef = useRef<HTMLDivElement | null>(null);
  const [scrollMargin, setScrollMargin] = useState(0);
  const animatedIds = useRef(new Set<string>());

  // The list's distance from the top of the scroll area (count header, padding).
  useLayoutEffect(() => {
    const list = listRef.current;
    const scroller = scrollRef.current;

    if (!list || !scroller) return;

    const measure = () => {
      const margin =
        list.getBoundingClientRect().top -
        scroller.getBoundingClientRect().top +
        scroller.scrollTop;

      setScrollMargin((prev) => (Math.abs(prev - margin) < 1 ? prev : margin));
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(scroller);

    if (list.parentElement) observer.observe(list.parentElement);

    return () => observer.disconnect();
  }, [scrollRef]);

  const virtualizer = useVirtualizer({
    count: items.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => ESTIMATED_CARD_HEIGHT,
    getItemKey: (index) => getId(items[index]),
    overscan: OVERSCAN,
    gap: CARD_GAP,
    scrollMargin,
  });

  const virtualItems = virtualizer.getVirtualItems();

  const lastIndex = virtualItems.length
    ? virtualItems[virtualItems.length - 1].index
    : -1;

  useEffect(() => {
    if (onNearEnd && lastIndex >= 0 && lastIndex >= items.length - NEAR_END) {
      onNearEnd();
    }
  }, [lastIndex, items.length, onNearEnd]);

  const visibleKey = virtualItems.map((row) => String(row.key)).join(",");
  useEffect(() => {
    if (!onVisibleIdsChange || !visibleKey) return;

    const timer = setTimeout(
      () => onVisibleIdsChange(visibleKey.split(",")),
      VISIBLE_IDS_DELAY_MS
    );

    return () => clearTimeout(timer);
  }, [visibleKey, onVisibleIdsChange]);

  // A card slides in once; scrolling back to it later shows it in place.
  useEffect(() => {
    virtualItems.forEach((row) => animatedIds.current.add(String(row.key)));
  }, [visibleKey]); // eslint-disable-line react-hooks/exhaustive-deps

  useImperativeHandle(
    ref,
    () => ({
      scrollToId: (id: string) => {
        const index = items.findIndex((item) => getId(item) === id);

        if (index < 0) return false;

        // A rendered card scrolls smoothly; a far one jumps (its height is
        // only an estimate until it renders).
        const rendered = listRef.current?.querySelector<HTMLElement>(
          `[data-lead-id="${CSS.escape(id)}"]`
        );

        if (rendered) {
          rendered.scrollIntoView({ behavior: "smooth", block: "center" });
        } else {
          virtualizer.scrollToIndex(index, { align: "center" });
        }

        return true;
      },
    }),
    [items, getId, virtualizer]
  );

  return (
    <div
      ref={listRef}
      style={{ height: virtualizer.getTotalSize(), position: "relative" }}
    >
      {virtualItems.map((row) => {
        const item = items[row.index];
        const id = String(row.key);
        const animate = row.index < ANIMATED_CARDS && !animatedIds.current.has(id);

        return (
          <div
            key={id}
            data-index={row.index}
            data-lead-id={id}
            ref={virtualizer.measureElement}
            {...itemProps?.(id)}
            className={animate ? "animate-slideInUp" : undefined}
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              width: "100%",
              transform: `translateY(${row.start - virtualizer.options.scrollMargin}px)`,
              animationDelay: animate ? `${row.index * 50}ms` : undefined,
            }}
          >
            {renderItem(item)}
          </div>
        );
      })}
    </div>
  );
}

export const VirtualLeadList = forwardRef(VirtualLeadListInner) as <T>(
  props: VirtualLeadListProps<T> & { ref?: React.Ref<VirtualLeadListHandle> }
) => ReturnType<typeof VirtualLeadListInner>;
