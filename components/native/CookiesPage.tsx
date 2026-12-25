import LegalDoc from "./LegalDoc";
import type { NativeRouteProps } from "./registry";

// Cookie Policy — the legal reading layout, the policy's own order.
export default function CookiesPage(props: NativeRouteProps) {
  return <LegalDoc {...props} />;
}
