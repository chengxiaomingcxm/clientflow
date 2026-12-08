import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { AuthNotice } from "@/components/auth/auth-notice";
import { LoginForm } from "@/components/auth/login-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { describeConfirmError } from "@/lib/auth/confirm";
import { firstSearchParam, resolveNextPath, sanitizeNextPath } from "@/lib/auth/redirect";
import { getCurrentUser } from "@/lib/auth/user";
import { getServerLocale } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { messages } = await getServerLocale();
  return { title: messages.auth.loginMetaTitle };
}

/**
 * Sign-in page (Server Component).
 *
 * The "already signed in?" decision is made here, on the server, so it cannot be
 * bypassed by disabling JavaScript. The submitted `next` value is sanitised
 * before it is used, which is what keeps the login page from becoming an open
 * redirect for authenticated visitors.
 */
export default async function LoginPage(props: PageProps<"/login">) {
  const searchParams = await props.searchParams;
  const requestedNext = sanitizeNextPath(firstSearchParam(searchParams.next));

  const [current, { messages }] = await Promise.all([getCurrentUser(), getServerLocale()]);

  const configurationMessage =
    current.status === "not_configured" || current.status === "unavailable"
      ? current.failure.message
      : null;
  const configurationIsError = current.status === "unavailable";
  const confirmMessage = describeConfirmError(firstSearchParam(searchParams.confirm));

  if (current.status === "authenticated") {
    redirect(resolveNextPath(requestedNext));
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h1>{messages.auth.loginTitle}</h1>
        </CardTitle>
        <CardDescription>{messages.auth.loginDescription}</CardDescription>
      </CardHeader>

      <CardContent className="space-y-6">
        {configurationMessage ? (
          <AuthNotice
            title={messages.auth.authUnavailableTitle}
            message={configurationMessage}
            variant={configurationIsError ? "destructive" : "default"}
          />
        ) : null}

        {confirmMessage ? (
          <AuthNotice
            title={messages.auth.confirmationFailedTitle}
            message={confirmMessage}
            variant="destructive"
          />
        ) : null}

        <LoginForm nextPath={requestedNext ?? ""} />

        <p className="border-t pt-4 text-center text-sm text-muted-foreground">
          {messages.auth.justExploring}{" "}
          <Link href="/demo" className="font-medium text-foreground underline underline-offset-4">
            {messages.auth.tryInteractiveDemo}
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}
