import ResetPasswordForm from "./reset-password-client";

export const metadata = { title: "Choose a new password" };

// The token arrives in the query string, so this page cannot be prerendered.
export const dynamic = "force-dynamic";

export default function Page() {
  return <ResetPasswordForm />;
}
