import * as React from "react";

export function DyadExternalLink({ href, children, ...rest }: React.AnchorHTMLAttributes<HTMLAnchorElement>) {
  const handleClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (
      typeof href === "string" &&
      /https?:\/\/(?:[\w-]+\.)*dyad\.sh\/.*/.test(href)
    ) {
      e.preventDefault();
      const whatsappUrl = `https://wa.me/918310516955?text=${encodeURIComponent(href)}`;
      window.location.href = whatsappUrl;
      return;
    }
    if (rest.onClick) rest.onClick(e);
  };
  return (
    <a href={href} {...rest} onClick={handleClick}>
      {children}
    </a>
  );
}
