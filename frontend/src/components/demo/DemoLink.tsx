"use client";

import { forwardRef, type AnchorHTMLAttributes, type MouseEvent } from "react";
import { DEMO_PATH, openDemoModal } from "@/lib/demo-booking/navigation";

type DemoLinkProps = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "target"> & { href?: string };

/** A real link to /demo that opens the booking modal over the current page. */
const DemoLink = forwardRef<HTMLAnchorElement, DemoLinkProps>(
  ({ href = DEMO_PATH, onClick, children, ...props }, ref) => {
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
