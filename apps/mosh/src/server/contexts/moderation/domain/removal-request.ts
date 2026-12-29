import {
  URGENT_REMOVAL_REASONS,
  type RemovalReason,
  type RemovalRelationship,
  type RemovalRequestStatus,
} from './vocabulary';
export type RemovalRequest = {
  readonly id: string;
  readonly reason: RemovalReason;
  readonly relationship: RemovalRelationship;
  readonly requesterName: string;
  readonly requesterEmail: string;
  readonly contentLocations: readonly string[];
  readonly description: string;
  readonly accountHint: string | null;
  readonly signature: string;
  readonly status: RemovalRequestStatus;
  readonly createdAt: Date;
};
export function isUrgentRemovalReason(reason: RemovalReason): boolean {
  return (URGENT_REMOVAL_REASONS as readonly RemovalReason[]).includes(reason);
}
