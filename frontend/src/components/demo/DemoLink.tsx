"use client";

import { forwardRef, useEffect, type AnchorHTMLAttributes, type MouseEvent } from "react";
import { preloadDemoWhenIdle } from "@/lib/demo-booking/availability-client";
import { DEMO_PATH, openDemoModal } from "@/lib/demo-booking/navigation";

type DemoLinkProps = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "target"> & { href?: string };

/** A real link to /demo that opens the booking modal over the current page. */
const DemoLink = forwardRef<HTMLAnchorElement, DemoLinkProps>(
  ({ href = DEMO_PATH, onClick, children, ...props }, ref) => {
    useEffect(preloadDemoWhenIdle, []);

    const handleClick = (event: MouseEvent<HTMLAnchorElement>) => {
      onClick?.(event);

      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

      event.preventDefault();
      openDemoModal(href);
    };

    return (
      <a ref={ref} href={href} onClick={handleClick} {...props}>
        {children}
      </a>
    );
  },
);

DemoLink.displayName = "DemoLink";

export default DemoLink;
