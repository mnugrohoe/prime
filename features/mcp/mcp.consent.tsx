import { ShieldCheckIcon, TriangleAlertIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { getMessages } from "@/lib/i18n/dictionaries";
import { requireAccess } from "@/features/auth";
import { checkAuthorize, type AuthorizeParams } from "./mcp.authorize";
import { decideConnection } from "./mcp.oauth.actions";

// The consent page of the OAuth door (C8, Q128): another AI app asks to use Prime as the signed-in member. A client that
// registered itself is shown as not verified; write access is a separate switch, off by default.

const fill = (template: string, values: Record<string, string>) => Object.entries(values).reduce((text, [name, value]) => text.replaceAll(`{${name}}`, value), template);

export async function ConsentScreen({ params }: { params: AuthorizeParams }) {
  const user = await requireAccess("developer");
  const { oauth: t } = await getMessages();
  const request = await checkAuthorize(params);
  if (!request) {
    return (
      <div className="mx-auto flex w-full max-w-md flex-col gap-4 p-6">
        <p role="alert" className="text-sm text-destructive">{t.invalid}</p>
      </div>
    );
  }
  const host = new URL(request.redirectUri).host;
  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-4 p-4 md:p-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ShieldCheckIcon aria-hidden /> {t.title}
          </CardTitle>
          <CardDescription>{fill(t.intro, { client: request.client.name, name: user.name })}</CardDescription>
        </CardHeader>
        <form action={decideConnection}>
          <CardContent className="flex flex-col gap-4">
            <p role="note" className="flex gap-2 rounded-lg bg-muted p-3 text-sm">
              <TriangleAlertIcon className="mt-0.5 size-4 shrink-0" aria-hidden />
              <span>{t.unverified}</span>
            </p>
            <p className="text-sm">{t.reads}</p>
            <label className="flex items-start gap-3 text-sm">
              <input type="checkbox" name="write" defaultChecked={false} className="mt-1 size-5 accent-primary" />
              <span className="flex flex-col gap-0.5">
                <span className="font-medium">{t.writeLabel}</span>
                <span className="text-muted-foreground">{t.writeHint}</span>
              </span>
            </label>
            <p className="text-xs text-muted-foreground">{fill(t.returnTo, { host })}</p>
            <input type="hidden" name="client_id" value={request.client.clientId} />
            <input type="hidden" name="redirect_uri" value={request.redirectUri} />
            <input type="hidden" name="code_challenge" value={request.challenge} />
            <input type="hidden" name="code_challenge_method" value="S256" />
            <input type="hidden" name="resource" value={request.resource} />
            {request.state !== null && <input type="hidden" name="state" value={request.state} />}
          </CardContent>
          <CardFooter className="justify-end gap-2">
            <Button type="submit" name="decision" value="deny" variant="outline" className="min-h-11 md:min-h-8">
              {t.deny}
            </Button>
            <Button type="submit" name="decision" value="allow" className="min-h-11 md:min-h-8">
              {t.allow}
            </Button>
          </CardFooter>
        </form>
      </Card>
    </div>
  );
}
