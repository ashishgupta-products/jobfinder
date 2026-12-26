import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: [
    "imapflow",
    "nodemailer",
    "bcryptjs",
    "pg",
    "unpdf",
    "mammoth",
  ],
};

export default nextConfig;
