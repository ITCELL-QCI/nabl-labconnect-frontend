import { NextResponse, type NextRequest } from 'next/server';
import { DEV_ROLE_COOKIE, parseDevRole } from '@/lib/dev-session';
import { LOGIN_PATH, ROLE_HOME, requiredRole } from '@/lib/routes';

/**
 * Role-based navigation: sends each visitor to the area their role may open.
 * This is a convenience, not security; the API enforces the same rules.
 *
 * Phase F0: the role comes from the temporary dev cookie. Phase F1 reads the real session instead.
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const role = parseDevRole(request.cookies.get(DEV_ROLE_COOKIE)?.value);
  const redirect = (to: string) => NextResponse.redirect(new URL(to, request.url));

  if (pathname === '/') return redirect(role ? ROLE_HOME[role] : LOGIN_PATH);

  const needed = requiredRole(pathname);
  if (needed === null) return NextResponse.next();
  if (!role) return redirect(LOGIN_PATH);
  if (needed !== 'any' && needed !== role) return redirect(ROLE_HOME[role]);
  return NextResponse.next();
}

export const config = {
  // Everything except Next.js internals and static files.
  matcher: ['/((?!_next/|favicon.ico|.*\\.[a-z0-9]+$).*)'],
};
