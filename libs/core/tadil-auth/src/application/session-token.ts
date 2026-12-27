export function sessionTokenClaims(user: {
  id: string;
  phone: string;
  role: string;
}) {
  return {
    sub: user.id,
    phone: user.phone,
    role: user.role,
    // Millisecond issue time so logout can revoke this token immediately,
    // including when the user signs in again later in the same second.
    authTimeMs: Date.now(),
  };
}
