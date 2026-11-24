// next/link outside Next: the screens' links are hashes in WP admin.
import type { AnchorHTMLAttributes } from "react";
export default function Link({ href, ...rest }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string; prefetch?: boolean }) {
  const { prefetch: _ignored, ...anchor } = rest as typeof rest & { prefetch?: boolean };
  return <a href={href} {...anchor} />;
}
