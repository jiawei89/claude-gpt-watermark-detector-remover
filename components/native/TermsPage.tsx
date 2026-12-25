import LegalDoc from "./LegalDoc";
import type { NativeRouteProps } from "./registry";

// Terms of Service — the legal reading layout, the policy's own order.
export default function TermsPage(props: NativeRouteProps) {
  return <LegalDoc {...props} />;
}
