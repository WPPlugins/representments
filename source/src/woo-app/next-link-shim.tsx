// next/link outside Next: the screens' links are hashes in WP admin.
// forwardRef, because the plugin runs on WordPress's React 18, which passes no
// ref to a plain function component (BrandLockup's brand ref; Item 4 fix 5).
import { forwardRef, type AnchorHTMLAttributes } from "react";
const Link = forwardRef<HTMLAnchorElement, AnchorHTMLAttributes<HTMLAnchorElement> & { href: string; prefetch?: boolean }>(function Link({ href, ...rest }, ref) {
  const { prefetch: _ignored, ...anchor } = rest as typeof rest & { prefetch?: boolean };
  return <a ref={ref} href={href} {...anchor} />;
});
export default Link;
