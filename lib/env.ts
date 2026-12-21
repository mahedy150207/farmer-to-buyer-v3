function required(name: string) {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`Missing required environment variable: ${name}`);
  return value;
}

export const env = {
  get mongodbUri() { return required("MONGODB_URI"); },
  get jwtSecret() {
    const secret = process.env.JWT_SECRET?.trim() || process.env.AUTH_SECRETKEY?.trim();
    if (!secret) throw new Error("Missing required environment variable: JWT_SECRET (or AUTH_SECRETKEY)");
    if (secret.length < 32) throw new Error("JWT_SECRET must contain at least 32 characters");
    return secret;
  },
};
