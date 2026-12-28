export class StudioError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export function invalid(message: string): never {
  throw new StudioError(400, message);
}
export function upstream(
  message = 'The provider could not complete this request. Check your provider dashboard.',
): never {
  throw new StudioError(502, message);
}

export function safeMessage(error: unknown) {
  return error instanceof StudioError
    ? error.message
    : 'Something went wrong. Check the studio server and try again.';
}
