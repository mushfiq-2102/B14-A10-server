import { fromNodeHeaders } from "better-auth/node";
import type { Request, Response } from "express";

import { auth } from "../../lib/auth.ts";
import { sendError } from "../../lib/http-error.ts";
import { accessTokenTtlSeconds, signAccessToken } from "../../lib/token.ts";

/**
 * Exchanges a valid Better Auth session cookie for a short-lived JWT access
 * token. Private API routes accept only this token.
 */
const issueToken = async (req: Request, res: Response) => {
  const session = await auth.api.getSession({
    headers: fromNodeHeaders(req.headers),
  });

  if (!session?.user?.id) {
    sendError(res, 401, "UNAUTHENTICATED", "Authentication required.");
    return;
  }

  const token = await signAccessToken(session.user.id);

  res.setHeader("Cache-Control", "no-store");
  res.json({ token, expiresIn: accessTokenTtlSeconds });
};

export default { issueToken };
