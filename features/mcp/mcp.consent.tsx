import Image from "next/image";
import { redirect } from "next/navigation";
import { ShieldCheckIcon, TriangleAlertIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader } from "@/components/ui/card";
import { getLocale, getMessages } from "@/lib/i18n/dictionaries";
import { canAccess } from "@/lib/roles";
import { getCurrentUser, LoginForm } from "@/features/auth";
import { checkAuthorize, redirectWith } from "./mcp.authorize";
import { origin } from "./mcp.oauth.handlers";
import { decideConnection, switchAccount } from "./mcp.oauth.actions";
import { AUTHORIZE_PARAMS, authorizeParamsOf, authorizePath, silentAnswer, type AuthorizeParams } from "./mcp.oauth.rules";

// The sign-in and consent page of the OAuth door (C8, Q128): another AI app asks to use Prime as a member. It stands outside the
// app shell and never takes the browser's cookie on trust: it checks the session against the database, signs the member in on the
// page when there is none (the request is kept), names the account it will connect, and offers another one. A client that
// registered itself is shown as not verified; write access is a separate switch, off by default.

const fill = (template: string, values: Record<string, string>) => Object.entries(values).reduce((text, [name, value]) => text.replaceAll(`{${name}}`, value), template);

/** The request travels with every form on the page as hidden fields; the actions check it again. */
function RequestFields({ params, locale }: { params: AuthorizeParams; locale: string }) {
  return (
    <>
      <input type="hidden" name="locale" value={locale} />
      {AUTHORIZE_PARAMS.filter((name) => name !== "prompt" && params[name] !== undefined).map((name) => (
        <input key={name} type="hidden" name={name} value={params[name]} />
      ))}
    </>
  );
}

function Frame({ title, description, children, appName }: { title: string; description?: string; children: React.ReactNode; appName: string }) {
  return (
    <main className="flex min-h-svh items-center justify-center bg-muted/40 p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="items-center gap-4 text-center">
          <Image src="/img/prime-logo-horizontal.avif" alt={appName} width={145} height={40} priority className="mx-auto" />
          <div className="flex flex-col gap-1">
            <h1 className="flex items-center justify-center gap-2 font-heading text-xl font-semibold">
              <ShieldCheckIcon aria-hidden className="size-5" /> {title}
            </h1>
            {description && <CardDescription>{description}</CardDescription>}
          </div>
        </CardHeader>
        {children}
      </Card>
    </main>
  );
}

function Unverified({ text }: { text: string }) {
  return (
    <p role="note" className="flex gap-2 rounded-lg bg-muted p-3 text-sm">
      <TriangleAlertIcon className="mt-0.5 size-4 shrink-0" aria-hidden />
      <span>{text}</span>
    </p>
  );
}

export async function ConsentScreen({ search }: { search: Record<string, string | string[] | undefined> }) {
  const params = authorizeParamsOf(search);
  const [locale, { oauth: t, auth, common, app }, request, user] = await Promise.all([getLocale(), getMessages(), checkAuthorize(params), getCurrentUser()]);
  const issuer = origin();

  if (request.kind === "fatal" || !issuer) {
    return (
      <Frame title={t.title} appName={app.name}>
        <CardContent>
          <p role="alert" className="text-sm text-destructive">{t.invalid}</p>
        </CardContent>
      </Frame>
    );
  }
  if (request.kind === "error") redirect(redirectWith(request.redirectUri, { error: request.error, error_description: request.description, state: request.state }, issuer));
  if (request.prompt.has("none")) redirect(redirectWith(request.redirectUri, { error: silentAnswer(user !== null), state: request.state }, issuer));

  const client = request.client.name;
  const host = new URL(request.redirectUri).host;
  const cancel = (
    <form action={decideConnection}>
      <RequestFields params={params} locale={locale} />
      <Button type="submit" name="decision" value="deny" variant="outline" className="min-h-12 w-full md:min-h-8">
        {t.deny}
      </Button>
    </form>
  );
  const another = (
    <form action={switchAccount}>
      <RequestFields params={params} locale={locale} />
      <Button type="submit" variant="link" className="h-auto min-h-12 p-0 md:min-h-8">
        {t.switchAccount}
      </Button>
    </form>
  );

  // no live session (none, expired, signed out elsewhere), or the client asked to sign in again: sign in here, the request stays
  if (!user || request.prompt.has("login")) {
    return (
      <Frame title={fill(t.signInTitle, { client })} description={t.signInHint} appName={app.name}>
        <CardContent className="flex flex-col gap-4">
          <Unverified text={t.unverified} />
          {user && <p className="text-sm">{fill(t.reauth, { name: user.name })}</p>}
          <LoginForm locale={locale} messages={auth} toggle={common} next={authorizePath(params)} />
          {cancel}
        </CardContent>
      </Frame>
    );
  }

  if (!canAccess(user.role, "developer")) {
    return (
      <Frame title={t.title} appName={app.name}>
        <CardContent className="flex flex-col gap-4">
          <p role="alert" className="text-sm">{fill(t.forbidden, { name: user.name })}</p>
          {another}
        </CardContent>
        <CardFooter className="justify-end">{cancel}</CardFooter>
      </Frame>
    );
  }

  return (
    <Frame title={t.title} description={fill(t.intro, { client, name: user.name })} appName={app.name}>
      <CardContent className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-x-3 rounded-lg border p-3 text-sm">
          <span>{fill(t.signedInAs, { name: user.name })}</span>
          {another}
        </div>
        <Unverified text={t.unverified} />
      </CardContent>
      <form action={decideConnection} className="flex flex-col gap-4">
        <CardContent className="flex flex-col gap-4">
          <RequestFields params={params} locale={locale} />
          <p className="text-sm">{t.reads}</p>
          <label className="flex items-start gap-3 text-sm">
            <input type="checkbox" name="write" defaultChecked={false} className="mt-1 size-5 accent-primary" />
            <span className="flex flex-col gap-0.5">
              <span className="font-medium">{t.writeLabel}</span>
              <span className="text-muted-foreground">{t.writeHint}</span>
            </span>
          </label>
          <p className="text-xs text-muted-foreground">{fill(t.returnTo, { host })}</p>
        </CardContent>
        <CardFooter className="justify-end gap-2">
          <Button type="submit" name="decision" value="deny" variant="outline" className="min-h-12 md:min-h-8">
            {t.deny}
          </Button>
          <Button type="submit" name="decision" value="allow" className="min-h-12 md:min-h-8">
            {t.allow}
          </Button>
        </CardFooter>
      </form>
    </Frame>
  );
}
