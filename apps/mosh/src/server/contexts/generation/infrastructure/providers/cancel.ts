import type { ProviderTaskCancelPort } from '../../application/ports';
export function createProviderTaskCancel(): ProviderTaskCancelPort {
  return {
    cancel: async () => 'unsupported',
  };
}
