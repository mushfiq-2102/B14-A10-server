import 'dotenv/config';
import { SignJWT, jwtVerify } from 'jose';

const ISSUER = 'blood-donation-api';
const TOKEN_TTL_SECONDS = 15 * 60;

const secretKey = () => {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('JWT_SECRET must be set.');
  }
  return new TextEncoder().encode(secret);
};

export const accessTokenTtlSeconds = TOKEN_TTL_SECONDS;

/** Signs a short-lived access token. It carries only the user id. */
export async function signAccessToken(userId: string): Promise<string> {
  return new SignJWT({})
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(userId)
    .setIssuer(ISSUER)
    .setIssuedAt()
    .setExpirationTime(`${TOKEN_TTL_SECONDS}s`)
    .sign(secretKey());
}

/** Returns the user id from a valid token, or `null` when it is invalid. */
export async function verifyAccessToken(token: string): Promise<string | null> {
  try {
    const { payload } = await jwtVerify(token, secretKey(), {
      issuer: ISSUER,
      algorithms: ['HS256'],
    });
    return typeof payload.sub === 'string' ? payload.sub : null;
  } catch {
    return null;
  }
}
