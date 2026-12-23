"use client";

import { useEffect, useState } from "react";

const translations: Record<string, string> = {
  "হোম": "Home", "ফসল বাজার": "Marketplace", "বাজারদর": "Market Prices", "কৃষক": "Farmers", "আমাদের কথা": "About Us",
  "ড্যাশবোর্ড": "Dashboard", "প্রোফাইল": "Profile", "সেটিংস": "Settings", "লগআউট": "Logout",
  "আমার পণ্য": "My Products", "নতুন পণ্য": "New Product", "নতুন পণ্য যোগ করুন": "Add New Product",
  "ক্রেতার আগ্রহ": "Buyer Interests", "অর্ডার": "Orders", "বার্তা": "Messages", "নোটিফিকেশন": "Notifications",
  "কৃষক ড্যাশবোর্ড": "Farmer Dashboard", "ক্রেতা ড্যাশবোর্ড": "Buyer Dashboard",
  "কৃষক পোর্টাল": "Farmer Portal", "ক্রেতা পোর্টাল": "Buyer Portal",
  "পণ্যের নাম": "Product Name", "বিভাগ": "Category", "একক": "Unit", "পণ্যের বিবরণ": "Product Description",
  "মোট পরিমাণ": "Total Quantity", "বিক্রির জন্য উপলব্ধ": "Available for Sale", "প্রত্যাশিত দাম (প্রতি একক)": "Expected Price (per unit)",
  "জেলা": "District", "উপজেলা": "Upazila", "ফসল তোলার তারিখ": "Harvest Date", "পণ্যের অবস্থা": "Product Status",
  "বিক্রির জন্য সক্রিয়": "Active for Sale", "সাময়িক বন্ধ": "Temporarily Closed",
  "পণ্যের ছবি": "Product Photos", "সর্বোচ্চ ৮টি ছবি": "Maximum 8 photos", "সংরক্ষণ": "Save",
  "ফিরে যান": "Back", "পরিবর্তন সংরক্ষণ": "Save Changes", "পণ্য যোগ করুন": "Add Product",
  "কৃষক প্রোফাইল": "Farmer Profile", "ক্রেতা প্রোফাইল": "Buyer Profile", "প্রোফাইলের ছবি": "Profile Photo",
  "প্রোফাইল সংরক্ষণ": "Save Profile", "ছবি আপলোড করুন": "Upload Photo",
  "ফসল বাজারে যান": "Go to Marketplace", "পণ্য খুঁজুন": "Search Products", "সব বিভাগ": "All Categories",
  "সব জেলা": "All Districts", "অর্ডার করুন": "Order", "মজুত": "Stock", "পিস": "Piece",
  "আপনার কর্মক্ষেত্র": "Your Workspace", "ক্রেতার দৃষ্টিতে বাজার": "Marketplace View",
  "বার্তা ও দরদাম": "Messages and Negotiations", "স্বাগতম": "Welcome",
  "আপনার ব্যবসার এক নজর": "Your business at a glance", "মোট পণ্য": "Total Products", "সক্রিয় পণ্য": "Active Products",
  "মোট বিক্রয়": "Total Sales", "নতুন অর্ডার": "New Orders", "ক্রেতার আগ্রহ": "Buyer Interest", "মোট বার্তা": "Total Messages",
  "সাম্প্রতিক অর্ডার": "Recent Orders", "সর্বশেষ ক্রেতার অনুরোধ": "Latest buyer requests", "সব অর্ডার": "All Orders",
  "বিক্রয় প্রতিবেদন": "Sales Report", "তালিকা ও মজুত": "Listings and Stock", "সম্পাদনা": "Edit", "বিক্রি বন্ধ": "Stop Sale", "বিক্রি চালু": "Start Sale", "মুছুন": "Delete",
  "ক্রেতা": "Buyer", "কৃষক": "Farmer", "তারিখ": "Date", "মোট": "Total", "অবস্থা": "Status",
  "পণ্যের অবস্থা": "Product Status", "ছবি আপলোড করুন": "Upload Photo",
  "খামারের নাম": "Farm Name", "কৃষিকাজের অভিজ্ঞতা (বছর)": "Farming Experience (years)",
  "খামারের ঠিকানা": "Farm Address", "আপনার খামার সম্পর্কে": "About your farm",
  "ব্যবসা বা প্রতিষ্ঠানের নাম": "Business or Organization Name", "ব্যবসার ধরন": "Business Type", "ব্যবসার ঠিকানা": "Business Address", "ফোন": "Phone",
  "প্রিন্ট": "Print", "পাঠান": "Send", "পাসওয়ার্ড পরিবর্তন": "Change Password", "বর্তমান পাসওয়ার্ড": "Current Password", "নতুন পাসওয়ার্ড": "New Password",
  "পছন্দের পণ্য": "Favorite Products", "আমার অর্ডার": "My Orders", "নোটিফিকেশন": "Notifications", "পাসওয়ার্ড পরিবর্তন": "Change Password",
  "ছবি এখানে টেনে আনুন": "Drag photos here", "JPEG, PNG, WebP বা AVIF · প্রতিটি সর্বোচ্চ ৫ MB": "JPEG, PNG, WebP or AVIF · 5 MB maximum each",
  "ফাইল বেছে নিন": "Choose File", "আপলোড হচ্ছে": "Uploading",
};

function applyLanguage(language: string) {
  document.documentElement.lang = language === "en" ? "en" : "bn";
  if (language !== "en") return;
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const nodes: Text[] = [];
  for (let node = walker.nextNode(); node; node = walker.nextNode()) nodes.push(node as Text);
  for (const node of nodes) {
    const parent = node.parentElement;
    if (!parent || parent.closest("script,style,noscript")) continue;
    const value = node.textContent?.trim();
    if (!value) continue;
    if (translations[value]) {
      node.textContent = node.textContent!.replace(value, translations[value]);
      continue;
    }
    for (const [bengali, english] of Object.entries(translations)) {
      if (node.textContent?.includes(bengali)) node.textContent = node.textContent!.replace(bengali, english);
    }
  }
  document.querySelectorAll("input[placeholder]").forEach((element) => {
    const input = element as HTMLInputElement;
    const value = input.placeholder.trim();
    if (translations[value]) input.placeholder = translations[value];
  });
}

export default function LanguageSwitcher() {
  const [language] = useState(() => typeof window !== "undefined" && localStorage.getItem("language") === "en" ? "en" : "bn");
  useEffect(() => {
    const stored = localStorage.getItem("language") === "en" ? "en" : "bn";
    applyLanguage(stored);
  }, []);

  function switchLanguage() {
    const next = language === "bn" ? "en" : "bn";
    localStorage.setItem("language", next);
    window.location.reload();
  }

  return <button type="button" onClick={switchLanguage} style={{ position: "fixed", right: 16, bottom: 16, zIndex: 1000, border: "1px solid #d8dfd6", borderRadius: 999, background: "#fff", padding: "8px 12px", fontWeight: 700, cursor: "pointer" }} aria-label="Switch language">
    {language === "bn" ? "English" : "বাংলা"}
  </button>;
}
