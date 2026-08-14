export type ProtectedAuthStatus =
  | "loading"
  | "authenticated"
  | "unauthenticated"
  | "error";

export type ProtectedContentTransition = {
  action: "none" | "redirect-to-login" | "refresh-identity";
  authenticatedUserId: string | undefined;
};

export function canRenderProtectedContent(
  authStatus: ProtectedAuthStatus,
  userId: string | null | undefined,
): userId is string {
  return authStatus === "authenticated" && Boolean(userId);
}

export function resolveProtectedContentTransition(
  previousAuthenticatedUserId: string | undefined,
  authStatus: ProtectedAuthStatus,
  userId: string | null | undefined,
): ProtectedContentTransition {
  if (authStatus === "unauthenticated") {
    return {
      action: "redirect-to-login",
      authenticatedUserId: previousAuthenticatedUserId,
    };
  }

  if (!canRenderProtectedContent(authStatus, userId)) {
    return {
      action: "none",
      authenticatedUserId: previousAuthenticatedUserId,
    };
  }

  return {
    action:
      previousAuthenticatedUserId && previousAuthenticatedUserId !== userId
        ? "refresh-identity"
        : "none",
    authenticatedUserId: userId,
  };
}
