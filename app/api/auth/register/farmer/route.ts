import { registerRoute } from "@/services/auth-http";
export const runtime = "nodejs";
export const POST = (request: Request) => registerRoute(request, "farmer");
