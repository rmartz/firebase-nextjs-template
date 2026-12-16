export const FORGOT_PASSWORD_COPY = {
  description: "Enter your email and we'll send you a reset link.",
  emailLabel: "Email",
  emailPlaceholder: "you@example.com",
  errors: {
    "auth/invalid-email": "Please enter a valid email address.",
    "auth/user-not-found": "No account found with that email.",
    default: "Something went wrong. Please try again.",
  },
  signInLink: "Back to sign in",
  submitButton: "Send reset link",
  successMessage: "Check your email for a password reset link.",
  title: "Reset your password",
} as const;
