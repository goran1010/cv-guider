import type { ServerProblem } from "@cv-guider/core";

// The server's answer when it can't do what was asked. The app puts the code into words.
export class Refusal extends Error {
  override readonly name = "Refusal";
  readonly status: number;
  readonly code: ServerProblem;

  constructor(status: number, code: ServerProblem, options?: ErrorOptions) {
    super(code, options);
    this.status = status;
    this.code = code;
  }
}
