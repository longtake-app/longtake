export function isVoter(voter: unknown): boolean
export function makePass(voter: string, minutes: number, secret: string): Promise<string>
export function voterOf(pass: string | null | undefined, secret: string): Promise<string | null>
