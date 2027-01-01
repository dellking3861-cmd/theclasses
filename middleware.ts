import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { ROLE_DASHBOARD_PATHS, type UserRole } from "@/lib/constants";

const PUBLIC_ROUTES = [
  "/home",
  "/about",
  "/courses",
  "/admissions",
  "/contact",
  "/blog",
  "/learn",
  "/walkthroughs",
  "/labs",
  "/ai-learning-programs",
  "/login",
  "/register",
  "/forgot-password",
  "/reset-password",
  "/api",
  "/robots.txt",
  "/sitemap.xml",
];

const AUTH_ROUTES = ["/login", "/register", "/forgot-password"];
const DASHBOARD_PREFIX = "/dashboard";

function isPublicRoute(pathname: string): boolean {
  return (
    pathname === "/" ||
    PUBLIC_ROUTES.some((route) => pathname === route || pathname.startsWith(`${route}/`))
  );
}

function isAuthRoute(pathname: string): boolean {
  return AUTH_ROUTES.some((route) => pathname.startsWith(route));
}

function isDashboardRoute(pathname: string): boolean {
  return pathname.startsWith(DASHBOARD_PREFIX);
}

function getRequiredRole(pathname: string): UserRole | null {
  if (pathname.startsWith("/dashboard/admin")) return "admin";
  if (pathname.startsWith("/dashboard/teacher")) return "teacher";
  if (pathname.startsWith("/dashboard/student")) return "student";
  if (pathname.startsWith("/dashboard/parent")) return "parent";
  return null;
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname === "/") {
    // Permanent, so search engines treat /home as the home page
    return NextResponse.redirect(new URL("/home", request.url), 308);
  }
  if (!isPublicRoute(pathname) && !isDashboardRoute(pathname) && !isAuthRoute(pathname)) {
    return NextResponse.redirect(new URL("/home", request.url));
  }
  // Public pages never wait on Supabase, so the site stays up if Supabase is slow or paused
  if (!isDashboardRoute(pathname) && !isAuthRoute(pathname)) return NextResponse.next();

  // Create Supabase client with cookie handling
  const response = NextResponse.next();
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      // Fail fast instead of hitting Vercel's middleware timeout (504) when Supabase doesn't answer
      global: { fetch: (input, init) => fetch(input, { ...init, signal: AbortSignal.timeout(8000) }) },
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) => {
            response.cookies.set(name, value, options);
          });
        },
      },
    }
  );

  // Get authenticated user
  const { data: { user } } = await supabase.auth.getUser();

  // Role and status, for the redirects below
  const { data: profile } =
    user
      ? await supabase.from("users").select("role, is_active").eq("id", user.id).single()
      : { data: null };

  // Signed-in, active users skip login/register and go straight to their own dashboard.
  // Inactive ones stay, otherwise /login and the dashboard would redirect to each other forever.
  if (isAuthRoute(pathname) && profile?.is_active) {
    return NextResponse.redirect(new URL(ROLE_DASHBOARD_PATHS[profile.role as UserRole] || "/home", request.url));
  }

  if (isDashboardRoute(pathname)) {
    if (!user) {
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("redirect", pathname);
      return NextResponse.redirect(loginUrl);
    }

    if (!profile?.is_active) {
      return NextResponse.redirect(new URL("/login?error=inactive", request.url));
    }

    const requiredRole = getRequiredRole(pathname);
    // Also sends a bare /dashboard to the user's own dashboard
    if (profile.role !== requiredRole) {
      const correctDashboard = ROLE_DASHBOARD_PATHS[profile.role as UserRole] || "/home";
      return NextResponse.redirect(new URL(correctDashboard, request.url));
    }
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};