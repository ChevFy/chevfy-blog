declare global {
  interface CloudflareEnv {
    BLOG_R2?: R2Bucket;
    ADMIN_EMAIL?: string;
    CF_R2_PUBLIC_URL?: string;
    MAX_UPLOAD_BYTES?: string;
  }
}

export {};
