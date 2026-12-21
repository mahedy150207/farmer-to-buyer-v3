import { registerRoute } from "@/services/auth-http";
export const POST = (request: Request) => registerRoute(request, "farmer");
