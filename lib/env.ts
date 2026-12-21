function required(n:string){const v=process.env[n]?.trim();if(!v)throw new Error(`Missing required environment variable: ${n}`);return v}
export const env={get mongodbUri(){return required("MONGODB_URI")},get jwtSecret(){const s=required("JWT_SECRET");if(s.length<32)throw new Error("JWT_SECRET must contain at least 32 characters");return s}}
