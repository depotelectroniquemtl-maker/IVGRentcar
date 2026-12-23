import createMiddleware from "next-intl/middleware";
import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { routing } from "./i18n/routing";

const intlMiddleware = createMiddleware(routing);

// Le back-office (/admin) n'est pas multilingue (outil interne) : on le sort du routage
// de locale, mais toutes les routes passent par le rafraîchissement de session Supabase
// ci-dessous (nécessaire pour que l'auth SSR reste valide dans les Server Components).
export default async function middleware(request: NextRequest) {
  const isAdminRoute = request.nextUrl.pathname.startsWith("/admin");
  const response = isAdminRoute ? NextResponse.next() : permanentIfLocalized(request, intlMiddleware(request));

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (
          cookiesToSet: { name: string; value: string; options: CookieOptions }[],
        ) => {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  // IMPORTANT : getUser() (pas getSession()) — revalide le token auprès de Supabase
  // plutôt que de faire confiance à un cookie non vérifié.
  await supabase.auth.getUser();

  return response;
}

// next-intl redirige en 307 (temporaire). Une adresse qui porte déjà sa langue (/es/flotte/quads,
// ancienne adresse espagnole) a déménagé pour de bon : 308, pour que Google transfère son
// classement à la nouvelle adresse. Les redirections sans langue (/ -> /es selon le navigateur)
// restent temporaires.
function permanentIfLocalized(request: NextRequest, response: NextResponse): NextResponse {
  const location = response.headers.get("location");
  if (response.status !== 307 || !location) return response;
  const path = request.nextUrl.pathname;
  const hasLocale = routing.locales.some((l) => path === `/${l}` || path.startsWith(`/${l}/`));
  if (!hasLocale) return response;
  const permanent = NextResponse.redirect(location, 308);
  response.headers.forEach((value, key) => {
    if (key.toLowerCase() !== "location") permanent.headers.append(key, value);
  });
  return permanent;
}

export const config = {
  matcher: ["/((?!api|_next|_vercel|.*\\..*).*)"],
};
