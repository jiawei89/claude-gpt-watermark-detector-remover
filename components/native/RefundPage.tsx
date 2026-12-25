import LegalDoc from "./LegalDoc";
import type { NativeRouteProps } from "./registry";

// Refund Policy — the legal reading layout, the policy's own order
// (the refundable-plans table renders inside it).
export default function RefundPage(props: NativeRouteProps) {
  return <LegalDoc {...props} />;
}
