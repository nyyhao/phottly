import type { HumanVerification } from '../../application/ports';
export function createLocalHumanVerification(): HumanVerification {
  return {
    async verify() {
      return true;
    },
  };
}
