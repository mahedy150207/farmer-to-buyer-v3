export type EmailContent = { html: string; text: string };
type TemplateInput = { preheader: string; title: string; greeting?: string; paragraphs: string[]; buttonText?: string; buttonUrl?: string; footer?: string };

const esc = (value: string) => value.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" })[char]!);

function template(input: TemplateInput): EmailContent {
  const greeting = input.greeting ? `<p style="margin:0 0 18px;color:#24352b;font-size:16px;line-height:1.7">${esc(input.greeting)}</p>` : "";
  const paragraphs = input.paragraphs.map((line) => `<p style="margin:0 0 15px;color:#526258;font-size:15px;line-height:1.8">${esc(line)}</p>`).join("");
  const button = input.buttonText && input.buttonUrl ? `<div style="margin:26px 0 8px"><a href="${esc(input.buttonUrl)}" style="display:inline-block;background:#23764a;color:#fff;text-decoration:none;padding:13px 22px;border-radius:8px;font-weight:700">${esc(input.buttonText)}</a></div>` : "";
  const html = `<!doctype html><html lang="bn"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"></head><body style="margin:0;background:#f2f6f1;font-family:Arial,'Noto Sans Bengali',sans-serif"><div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(input.preheader)}</div><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f2f6f1;padding:34px 12px"><tr><td align="center"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background:#fff;border:1px solid #e1e9df;border-radius:14px;overflow:hidden"><tr><td style="background:#185c3a;padding:22px 30px;color:#fff"><div style="font-size:20px;font-weight:700">কৃষি সরাসরি</div><div style="font-size:12px;opacity:.82;margin-top:5px">বিশ্বস্ত কৃষিপণ্যের বাজার</div></td></tr><tr><td style="padding:30px"><h1 style="margin:0 0 22px;color:#193d29;font-size:23px;line-height:1.4">${esc(input.title)}</h1>${greeting}${paragraphs}${button}<p style="margin:24px 0 0;color:#7a887e;font-size:12px;line-height:1.7">${esc(input.footer ?? "আপনার অ্যাকাউন্টের নিরাপত্তার জন্য এই বার্তাটি পাঠানো হয়েছে।")}</p></td></tr><tr><td style="border-top:1px solid #edf1ec;padding:16px 30px;color:#89948b;font-size:12px">কৃষি সরাসরি · বাংলাদেশের কৃষি বাজার</td></tr></table></td></tr></table></body></html>`;
  const text = [input.title, input.greeting, ...input.paragraphs, input.buttonText && input.buttonUrl ? `${input.buttonText}: ${input.buttonUrl}` : "", input.footer].filter(Boolean).join("\n\n");
  return { html, text };
}

export function managedEmailTemplate(title: string, body: string, buttonText?: string, buttonUrl?: string): EmailContent {
  return template({ preheader: title, title, paragraphs: body.split(/\n{2,}/).filter(Boolean), ...(buttonText && buttonUrl ? { buttonText, buttonUrl } : {}) });
}

export const welcomeEmail = (name: string, url: string, accountType = "") => template({
  preheader: "কৃষি সরাসরি প্ল্যাটফর্মে আপনাকে স্বাগতম।",
  title: "কৃষি সরাসরি প্ল্যাটফর্মে স্বাগতম",
  greeting: `প্রিয় ${name},`,
  paragraphs: [
    `আপনার অ্যাকাউন্টের ধরন: ${accountType || "ব্যবহারকারী"}`,
    "আপনার অ্যাকাউন্ট তৈরি হয়েছে। ইমেইল যাচাইয়ের নির্দেশনা অনুযায়ী অ্যাকাউন্ট যাচাই করুন।",
    "যাচাই সম্পন্ন হলে কৃষি সরাসরি-এর বাজার ও সেবাগুলো ব্যবহার করতে পারবেন।",
  ],
  buttonText: "অ্যাকাউন্টে যান",
  buttonUrl: url,
});
export const verificationEmail = (name: string, url: string) => template({ preheader: "আপনার ইমেইল ঠিকানা যাচাই করুন।", title: "ইমেইল ঠিকানা যাচাই করুন", greeting: `প্রিয় ${name},`, paragraphs: ["আপনার ইমেইল ঠিকানা নিশ্চিত করতে নিচের বোতামে চাপ দিন। এই লিংকটি ৩০ মিনিটের মধ্যে ব্যবহার করতে হবে।", "আপনি অ্যাকাউন্ট তৈরি না করে থাকলে এই বার্তাটি উপেক্ষা করুন।"], buttonText: "ইমেইল যাচাই করুন", buttonUrl: url });
export const testEmail = (name: string) => template({ preheader: "SMTP কনফিগারেশন পরীক্ষা।", title: "SMTP পরীক্ষা সফল", greeting: `প্রিয় ${name},`, paragraphs: ["কৃষি সরাসরি ইমেইল সিস্টেমের মাধ্যমে এই পরীক্ষামূলক বার্তা সফলভাবে পাঠানো হয়েছে।"] });
export const passwordResetEmail = (name: string, url: string) => template({ preheader: "আপনার পাসওয়ার্ড পরিবর্তনের অনুরোধ পেয়েছি।", title: "পাসওয়ার্ড নতুন করে সেট করুন", greeting: `প্রিয় ${name},`, paragraphs: ["আপনার অ্যাকাউন্টের পাসওয়ার্ড পরিবর্তনের অনুরোধ পেয়েছি। নিচের নিরাপদ লিংকটি ৩০ মিনিটের মধ্যে ব্যবহার করুন।", "আপনি এই অনুরোধ না করে থাকলে কোনো পদক্ষেপের দরকার নেই।"], buttonText: "নতুন পাসওয়ার্ড সেট করুন", buttonUrl: url });
export const passwordChangedEmail = (name: string) => template({ preheader: "আপনার অ্যাকাউন্টের পাসওয়ার্ড পরিবর্তিত হয়েছে।", title: "পাসওয়ার্ড পরিবর্তন নিশ্চিতকরণ", greeting: `প্রিয় ${name},`, paragraphs: ["আপনার অ্যাকাউন্টের পাসওয়ার্ড সফলভাবে পরিবর্তন করা হয়েছে।", "আপনি এই পরিবর্তন না করে থাকলে দ্রুত সহায়তা দলের সঙ্গে যোগাযোগ করুন।"] });
export const orderConfirmationEmail = (name: string, orderNumber: string, total: string, url: string) => template({ preheader: `অর্ডার ${orderNumber} গ্রহণ করা হয়েছে।`, title: "আপনার অর্ডার নিশ্চিত হয়েছে", greeting: `প্রিয় ${name},`, paragraphs: [`অর্ডার নম্বর: ${orderNumber}`, `মোট মূল্য: ${total}`, "কৃষক অর্ডারটি নিশ্চিত করলে আমরা আপনাকে জানাব।"], buttonText: "অর্ডারের বিস্তারিত দেখুন", buttonUrl: url });
const orderStatusLabels: Record<string, string> = { pending: "অপেক্ষমাণ", accepted: "কৃষক গ্রহণ করেছেন", rejected: "প্রত্যাখ্যাত", negotiating: "দরদাম চলছে", confirmed: "নিশ্চিত", processing: "প্রস্তুত হচ্ছে", shipped: "পাঠানো হয়েছে", delivered: "পৌঁছে দেওয়া হয়েছে", cancelled: "বাতিল" };
export const orderStatusEmail = (name: string, orderNumber: string, status: string, url: string) => template({ preheader: `অর্ডার ${orderNumber}-এর অবস্থা হালনাগাদ হয়েছে।`, title: "অর্ডারের অবস্থা পরিবর্তিত হয়েছে", greeting: `প্রিয় ${name},`, paragraphs: [`অর্ডার নম্বর: ${orderNumber}`, `নতুন অবস্থা: ${orderStatusLabels[status] ?? "হালনাগাদ"}`], buttonText: "অর্ডার দেখুন", buttonUrl: url });
export const buyerInquiryEmail = (name: string, buyer: string, product: string, message: string, url: string) => template({ preheader: `${buyer} আপনার পণ্য সম্পর্কে জানতে চেয়েছেন।`, title: "আপনার পণ্যে নতুন ক্রেতার আগ্রহ", greeting: `প্রিয় ${name},`, paragraphs: [`ক্রেতা: ${buyer}`, `পণ্য: ${product}`, `বার্তা: ${message}`], buttonText: "বার্তার উত্তর দিন", buttonUrl: url });
export const farmerMessageEmail = (name: string, farmer: string, message: string, url: string) => template({ preheader: `${farmer} আপনাকে একটি বার্তা পাঠিয়েছেন।`, title: "কৃষকের কাছ থেকে নতুন বার্তা", greeting: `প্রিয় ${name},`, paragraphs: [`প্রেরক: ${farmer}`, `বার্তা: ${message}`], buttonText: "কথোপকথন খুলুন", buttonUrl: url });
export const adminNotificationEmail = (name: string, title: string, details: string, url: string) => template({ preheader: title, title, greeting: `প্রিয় ${name},`, paragraphs: [details], buttonText: "অ্যাডমিন প্যানেল খুলুন", buttonUrl: url });
