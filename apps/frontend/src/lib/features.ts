// Public build-time flag; backend and messenger enforce their own server-side flag.
export const smsEnabled = process.env.NEXT_PUBLIC_FEATURE_SMS_ENABLED === "true";
