import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["imapflow", "nodemailer", "bcryptjs", "@libsql/client", "unpdf", "mammoth"],
};

export default nextConfig;
