import { Suspense } from "react";
import { requireRoleOrRedirect } from "@/lib/authorization";
import CommunicationCenter from "@/components/communication/communication-center";

export const metadata = { title: "বার্তা ও দরদাম | কৃষিবন্ধু", description: "কৃষক ও ক্রেতার ব্যক্তিগত কথোপকথন এবং দর প্রস্তাব।" };

async function CommunicationData({ searchParams }: { searchParams: Promise<{ product?: string | string[]; conversation?: string | string[] }> }) {
  const user = await requireRoleOrRedirect("buyer", "farmer", "admin"); const query = await searchParams;
  const productId = typeof query.product === "string" ? query.product : "";
  const conversationId = typeof query.conversation === "string" ? query.conversation : "";
  return <CommunicationCenter key={`${conversationId}|${productId}`} user={{ id: user.id, name: user.name, role: user.role }} productId={productId} conversationId={conversationId} />;
}
export default function MessagesPage({ searchParams }: { searchParams: Promise<{ product?: string | string[]; conversation?: string | string[] }> }) {
  return <Suspense fallback={<main className="communication-loading">বার্তা লোড হচ্ছে…</main>}><CommunicationData searchParams={searchParams} /></Suspense>;
}
