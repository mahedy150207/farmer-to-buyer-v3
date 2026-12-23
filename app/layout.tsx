import type { Metadata } from "next";
import LanguageSwitcher from "@/components/shared/language-switcher";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "কৃষিবন্ধু | কৃষক ও ক্রেতার সরাসরি বাজার", template: "%s | কৃষিবন্ধু" },
  description: "বাংলাদেশের কৃষক ও ক্রেতাকে যুক্ত করে তাজা কৃষিপণ্যের স্বচ্ছ ও ন্যায্য বাজার। খেত থেকে সরাসরি ফসল কিনুন কিংবা বিক্রি করুন।",
  keywords: ["কৃষক বাজার", "তাজা ফসল", "বাংলাদেশ কৃষি", "কৃষিপণ্য", "বাজারদর", "কৃষক থেকে ক্রেতা"],
  openGraph: { type: "website", locale: "bn_BD", siteName: "কৃষিবন্ধু", title: "কৃষিবন্ধু | কৃষক ও ক্রেতার সরাসরি বাজার", description: "খেতের তাজা ফসল, কৃষকের ন্যায্য দাম—বাংলাদেশের কৃষি বাজারকে যুক্ত করি এক ছাদের নিচে।" },
  twitter: { card: "summary_large_image", title: "কৃষিবন্ধু | কৃষক ও ক্রেতার সরাসরি বাজার", description: "বাংলাদেশের কৃষক ও ক্রেতার জন্য তাজা ফসলের সরাসরি বাজার।" },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="bn" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}<LanguageSwitcher /></body>
    </html>
  );
}
