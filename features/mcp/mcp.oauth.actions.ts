"use server";

import { redirect } from "next/navigation";
import { requireAccess } from "@/features/auth";
import { revalidatePath } from "next/cache";
import { checkAuthorize, redirectWith } from "./mcp.authorize";
import { origin } from "./mcp.oauth.handlers";
import { scopeString } from "./mcp.oauth.rules";
import { createCode, listConnections, revokeFamily } from "./mcp.oauth.store";

// The member's answer on the consent page, and the list of connected apps. Developer only while the chat and its doors are a beta.

const text = (form: FormData, name: string) => {
  const value = form.get(name);
  return typeof value === "string" ? value : undefined;
};

/** Allow or deny. Everything the page showed is checked again here: a hidden field is the client's word, not ours. */
export async function decideConnection(form: FormData): Promise<void> {
  const user = await requireAccess("developer");
  const request = await checkAuthorize({
    response_type: "code",
    client_id: text(form, "client_id"),
    redirect_uri: text(form, "redirect_uri"),
    code_challenge: text(form, "code_challenge"),
    code_challenge_method: text(form, "code_challenge_method"),
    state: text(form, "state"),
    resource: text(form, "resource"),
  });
  const issuer = origin();
  if (!request || !issuer) redirect("/dashboard");
  if (text(form, "decision") !== "allow") redirect(redirectWith(request.redirectUri, { error: "access_denied", state: request.state }, issuer));
  const code = await createCode({
    clientId: request.client.clientId,
    userId: user.id,
    redirectUri: request.redirectUri,
    challenge: request.challenge,
    scope: scopeString(form.get("write") === "on"),
    resource: request.resource,
  });
  redirect(redirectWith(request.redirectUri, { code, state: request.state }, issuer));
}

/** Disconnects an app: its tokens stop working at once. A Developer can disconnect any member's, since they see them all. */
export async function disconnectApp(form: FormData): Promise<void> {
  await requireAccess("developer");
  const family = text(form, "family");
  if (family && (await listConnections()).some((c) => c.family === family)) await revokeFamily(family);
  revalidatePath("/settings");
}
