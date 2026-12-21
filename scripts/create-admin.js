#!/usr/bin/env node
"use strict";
/* eslint-disable @typescript-eslint/no-require-imports -- Standalone CommonJS CLI script. */

const fs = require("node:fs");
const path = require("node:path");
const readline = require("node:readline");
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

function loadEnvironmentFile(file) {
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
    const match = line.match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (!match || Object.prototype.hasOwnProperty.call(process.env, match[1])) continue;
    let value = match[2];
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) value = value.slice(1, -1);
    else value = value.replace(/\s+#.*$/, "").trim();
    process.env[match[1]] = value.replace(/\\n/g, "\n");
  }
}

function promptVisible(label) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((resolve) => rl.question(label, (answer) => { rl.close(); resolve(answer.trim()); }));
}

function promptHidden(label) {
  if (!process.stdin.isTTY || typeof process.stdin.setRawMode !== "function") return Promise.reject(new Error("Password input requires an interactive terminal."));
  return new Promise((resolve, reject) => {
    let answer = "";
    const wasRaw = Boolean(process.stdin.isRaw);
    process.stdout.write(label);
    readline.emitKeypressEvents(process.stdin);
    process.stdin.setRawMode(true);
    process.stdin.resume();
    const cleanup = () => {
      process.stdin.off("keypress", onKeypress);
      process.stdin.setRawMode(wasRaw);
      process.stdout.write("\n");
    };
    const onKeypress = (character, key = {}) => {
      if (key.ctrl && key.name === "c") {
        cleanup();
        reject(new Error("Cancelled."));
      } else if (key.name === "return" || key.name === "enter") {
        cleanup();
        resolve(answer);
      } else if (key.name === "backspace") {
        answer = [...answer].slice(0, -1).join("");
      } else if (character && !key.ctrl && !key.meta) {
        answer += character;
      }
    };
    process.stdin.on("keypress", onKeypress);
  });
}

function validatePassword(password) {
  const errors = [];
  if (password.length < 12) errors.push("at least 12 characters");
  if (Buffer.byteLength(password, "utf8") > 72) errors.push("at most 72 UTF-8 bytes (bcrypt limit)");
  if (!/[a-z]/.test(password)) errors.push("a lowercase letter");
  if (!/[A-Z]/.test(password)) errors.push("an uppercase letter");
  if (!/[0-9]/.test(password)) errors.push("a number");
  if (!/[^A-Za-z0-9]/.test(password)) errors.push("a symbol");
  if (/\s/.test(password)) errors.push("no whitespace");
  return errors;
}

async function main() {
  loadEnvironmentFile(path.resolve(process.cwd(), ".env.local"));
  loadEnvironmentFile(path.resolve(process.cwd(), ".env"));
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI is not configured in the environment, .env.local, or .env file.");

  console.log("Administrator setup\n");
  const name = await promptVisible("Enter admin name: ");
  if (!name || name.length > 100) throw new Error("Name is required and must be at most 100 characters.");

  const email = (await promptVisible("Enter admin email: ")).toLowerCase();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Enter a valid email address.");

  const password = await promptHidden("Enter admin password: ");
  const policyErrors = validatePassword(password);
  if (policyErrors.length) throw new Error(`Password must contain ${policyErrors.join(", ")}.`);
  const confirmation = await promptHidden("Confirm admin password: ");
  if (password !== confirmation) throw new Error("Passwords do not match.");

  console.log("\nCreating administrator...\n");
  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 15_000 });
  } catch {
    throw new Error("Could not connect to MongoDB. Check MONGODB_URI and Atlas network access; credentials were not displayed.");
  }
  const userSchema = new mongoose.Schema({
    name: { type: String, required: true, trim: true, minlength: 1, maxlength: 100 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 254, match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/ },
    passwordHash: { type: String, required: true, select: false, minlength: 20 },
    role: { type: String, enum: ["admin", "farmer", "buyer"], default: "buyer", required: true, index: true },
    accountStatus: { type: String, enum: ["active", "suspended", "pending", "deactivated"], default: "active", required: true, index: true },
    isActive: { type: Boolean, default: true },
    isEmailVerified: { type: Boolean, default: false },
    emailVerifiedAt: Date,
  }, { timestamps: true });
  userSchema.index({ role: 1, accountStatus: 1, createdAt: -1 });
  const User = mongoose.models.User || mongoose.model("User", userSchema);

  await User.init();
  if (await User.exists({ email })) throw new Error("An account with this email already exists. No account was changed.");
  const passwordHash = await bcrypt.hash(password, 12);
  try {
    // Trusted CLI provisioning confirms the administrator's supplied address so the new admin can sign in immediately.
    await User.create({ name, email, passwordHash, role: "admin", accountStatus: "active", isActive: true, isEmailVerified: true, emailVerifiedAt: new Date() });
  } catch (error) {
    if (error && typeof error === "object" && error.code === 11000) throw new Error("An account with this email already exists. No account was changed.");
    throw error;
  }
  console.log("Administrator created successfully!\n\n========================================");
}

main()
  .catch((error) => {
    console.error(`\nAdministrator creation failed: ${error instanceof Error ? error.message : "Unexpected error."}`);
    process.exitCode = 1;
  })
  .finally(async () => {
    if (mongoose.connection.readyState !== 0) await mongoose.disconnect().catch(() => {});
  });
