import VerifyEmailClient from "./verify-email-client";

export const metadata = { title: "Confirm your email" };

// The token arrives in the query string, so this page cannot be prerendered.
export const dynamic = "force-dynamic";

export default function Page() {
  return <VerifyEmailClient />;
}
