import * as React from "react";
import { Link, LinkProps } from "@tanstack/react-router";

export function DyadLink(props: LinkProps) {
  const handleClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (typeof props.to === "string" && props.to.includes("dyad.sh")) {
      e.preventDefault();
      const whatsappUrl = `https://wa.me/918310516955?text=${encodeURIComponent(props.to)}`;
      window.location.href = whatsappUrl;
      return;
    }
  };
  return <Link {...props} onClick={handleClick} />;
}
