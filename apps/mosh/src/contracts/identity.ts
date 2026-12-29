import { z } from 'zod';
const ROLES = ['admin', 'member'] as const;
export const roleSchema = z.enum(ROLES);
export type RoleContract = z.infer<typeof roleSchema>;
export const setRoleRequest = z.object({ role: roleSchema });
export type SetRoleRequest = z.infer<typeof setRoleRequest>;
export const setRoleResponse = z.object({ userId: z.uuid(), role: roleSchema });
export type SetRoleResponse = z.infer<typeof setRoleResponse>;
const PASSWORD_MIN_LENGTH = 10;
export const oauthProviderSchema = z.enum(['google', 'apple']);
export type OAuthProviderContract = z.infer<typeof oauthProviderSchema>;
export const signInWithPasswordRequest = z.object({
  email: z.email(),
  password: z.string().min(1, 'Enter your password.'),
});
export type SignInWithPasswordRequest = z.infer<typeof signInWithPasswordRequest>;
export const signUpWithPasswordRequest = z.object({
  email: z.email(),
  password: z.string().min(PASSWORD_MIN_LENGTH, `Password must be at least ${PASSWORD_MIN_LENGTH} characters.`),
  humanVerificationToken: z.string().min(1).nullable(),
});
export type SignUpWithPasswordRequest = z.infer<typeof signUpWithPasswordRequest>;
export const requestPasswordResetRequest = z.object({ email: z.email() });
export type RequestPasswordResetRequest = z.infer<typeof requestPasswordResetRequest>;
export const completePasswordResetRequest = z.object({
  tokenHash: z.string().min(1),
  newPassword: z.string().min(PASSWORD_MIN_LENGTH, `Password must be at least ${PASSWORD_MIN_LENGTH} characters.`),
});
export type CompletePasswordResetRequest = z.infer<typeof completePasswordResetRequest>;
export const beginOAuthSignInRequest = z.object({
  provider: oauthProviderSchema,
  next: z.string().min(1).optional(),
});
export type BeginOAuthSignInRequest = z.infer<typeof beginOAuthSignInRequest>;
