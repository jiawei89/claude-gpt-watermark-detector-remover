import LegalDoc from "./LegalDoc";
import type { NativeRouteProps } from "./registry";

// Privacy Policy — the legal reading layout, the policy's own order.
export default function PrivacyPage(props: NativeRouteProps) {
  return <LegalDoc {...props} />;
}
