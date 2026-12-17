/** A request that can't be answered, with its HTTP status. The message is shown to the user. */
export class RequestError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}
