import type { ServerProblem } from "@cv-guider/core";

interface RefusalOptions extends ErrorOptions {
  retryAfterSeconds?: number;
}

// The server's answer when it can't do what was asked. The app puts the code into words.
export class Refusal extends Error {
  override readonly name = "Refusal";
  readonly status: number;
  readonly code: ServerProblem;
  readonly retryAfterSeconds: number | undefined;

  constructor(
    status: number,
    code: ServerProblem,
    { retryAfterSeconds, ...options }: RefusalOptions = {},
  ) {
    super(code, options);
    this.status = status;
    this.code = code;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}
