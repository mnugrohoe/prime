"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getCurrentUser, requireAccess } from "@/features/auth";
import { defaultLocale, hasLocale, localizePath } from "@/lib/i18n/config";
import { canAccess } from "@/lib/roles";
import { deleteSession, readSessionCookie } from "@/lib/session";
import { revokeSessions } from "@/lib/sessions";
import { checkAuthorize, redirectWith } from "./mcp.authorize";
import { origin } from "./mcp.oauth.handlers";
import { AUTHORIZE_PARAMS, authorizePath, scopeString, type AuthorizeParams } from "./mcp.oauth.rules";
import { createCode, listConnections, revokeFamily } from "./mcp.oauth.store";

// The member's answer on the consent page, the switch to another account there, and the list of connected apps.
// Connecting is Developer only while the chat and its doors are a beta.

const text = (form: FormData, name: string) => {
  const value = form.get(name);
  return typeof value === "string" ? value : undefined;
};

/** The request the page showed, from its hidden fields: the client's word, so it is checked again here. */
function paramsOf(form: FormData): AuthorizeParams {
  const params: AuthorizeParams = {};
  for (const name of AUTHORIZE_PARAMS) {
    const value = text(form, name);
    if (name !== "prompt" && value !== undefined) params[name] = value;
  }
  return params;
}

/** The consent page again, for this request, in the page's language (a server action has no [locale] segment). */
function pageOf(form: FormData, params: AuthorizeParams): string {
  const locale = text(form, "locale");
  return localizePath(hasLocale(locale) ? locale : defaultLocale, authorizePath(params));
}

/**
 * Connect or Cancel. Cancel needs no session: the client hears access_denied either way. Connect needs a live session, checked
 * against the database now; a dead one goes back to the page, which asks the member to sign in and keeps the request.
 */
export async function decideConnection(form: FormData): Promise<void> {
  const params = paramsOf(form);
  const [request, issuer] = [await checkAuthorize(params), origin()];
  // a bad request goes back to Prime's own page, never to the client (S6)
  if (request.kind !== "ok" || !issuer) redirect(pageOf(form, params));
  if (text(form, "decision") !== "allow") redirect(redirectWith(request.redirectUri, { error: "access_denied", state: request.state }, issuer));
  const user = await getCurrentUser();
  if (!user) redirect(pageOf(form, params));
  if (!canAccess(user.role, "developer")) redirect(redirectWith(request.redirectUri, { error: "access_denied", error_description: "This member cannot connect apps.", state: request.state }, issuer));
  const code = await createCode({
    clientId: request.client.clientId,
    userId: user.id,
    redirectUri: request.redirectUri,
    challenge: request.challenge,
    scope: scopeString(form.get("write") === "on"),
    resource: request.resource,
  }, (await readSessionCookie())?.sid);
  // the session ended meanwhile (a sign-out everywhere): no code, the page asks to sign in again (Cloudflare audit C2)
  if (!code) redirect(pageOf(form, params));
  redirect(redirectWith(request.redirectUri, { code, state: request.state }, issuer));
}

/** "Use another account": ends this browser's session (only this one) and shows the page again, which now asks to sign in. */
export async function switchAccount(form: FormData): Promise<void> {
  const params = paramsOf(form);
  const session = await readSessionCookie();
  if (session) await revokeSessions(session.userId, { id: session.sid }).catch(() => false);
  await deleteSession();
  redirect(pageOf(form, params));
}

/** Disconnects an app: its tokens stop working at once. A Developer can disconnect any member's, since they see them all. */
export async function disconnectApp(form: FormData): Promise<void> {
  // a member ends their own connections; a Developer any (owner 2026-12-17)
  const user = await requireAccess("member");
  const family = text(form, "family");
  const mine = canAccess(user.role, "developer") ? undefined : user.id;
  if (family && (await listConnections(mine)).some((c) => c.family === family)) await revokeFamily(family);
  revalidatePath("/settings");
}
