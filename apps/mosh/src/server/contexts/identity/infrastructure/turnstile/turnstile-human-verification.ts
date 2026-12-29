import type { HumanVerification } from '../../application/ports';
export type FetchLike = typeof fetch;
export type TurnstileHumanVerificationDeps = {
  readonly fetch: FetchLike;
  readonly secretKey: string | undefined;
};
const SITEVERIFY_ENDPOINT = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
type SiteverifyResponse = {
  readonly success?: boolean;
};
export function createTurnstileHumanVerification(deps: TurnstileHumanVerificationDeps): HumanVerification {
  return {
    async verify({ token, remoteIp }) {
      if (!token || !deps.secretKey) return false;
      const body = new URLSearchParams({ secret: deps.secretKey, response: token });
      if (remoteIp) body.set('remoteip', remoteIp);
      let response: Response;
      try {
        response = await deps.fetch(SITEVERIFY_ENDPOINT, { method: 'POST', body });
      } catch {
        return false;
      }
      if (!response.ok) return false;
      const result = (await response.json().catch(() => null)) as SiteverifyResponse | null;
      return result?.success === true;
    },
  };
}
