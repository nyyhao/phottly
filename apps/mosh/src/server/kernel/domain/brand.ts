declare const brand: unique symbol;
export type Brand<Value, Name extends string> = Value & {
  readonly [brand]: Name;
};
export type UserId = Brand<string, 'UserId'>;
export type AssetId = Brand<string, 'AssetId'>;
export type PersonaId = Brand<string, 'PersonaId'>;
export type RunId = Brand<string, 'RunId'>;
export type LedgerEntryId = Brand<string, 'LedgerEntryId'>;
export type WorkflowId = Brand<string, 'WorkflowId'>;
export type WorkflowRunId = Brand<string, 'WorkflowRunId'>;
