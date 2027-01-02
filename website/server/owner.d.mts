export function isOwner(
  request: Request,
  environment: { ACCESS_TEAM?: string; ACCESS_AUDIENCE?: string },
): Promise<boolean>
