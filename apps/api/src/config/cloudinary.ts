
export type CloudinaryConfig = {
  cloudName: string;
  apiKey: string;
  apiSecret: string;
  environment: "development" | "production";
};

export function getCloudinaryConfig(): CloudinaryConfig | null {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;
  const environment = process.env.CLOUDINARY_ENVIRONMENT;

  if (
    !cloudName?.trim() ||
    !apiKey?.trim() ||
    !apiSecret?.trim() ||
    (environment !== "development" && environment !== "production")
  ) {
    return null;
  }

  return {
    cloudName,
    apiKey,
    apiSecret,
    environment,
  };
}
