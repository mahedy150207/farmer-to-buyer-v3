import{NextResponse,type NextRequest}from"next/server";// Presence check only; verify JWT and role in handlers/actions.
export function proxy(request:NextRequest){if(!request.cookies.has("ftb_session")){const login=new URL("/login",request.url);login.searchParams.set("next",request.nextUrl.pathname);return NextResponse.redirect(login)}return NextResponse.next()}
export const config={matcher:["/dashboard/:path*"]}
