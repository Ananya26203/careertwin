import { createApiApp } from "../server/_core/app";

// Vercel invokes this app; the original /api/... URL is preserved by the rewrite.
export default createApiApp();
