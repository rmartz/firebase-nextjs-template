export const SIGN_IN_COPY = {
  emailLabel: "Email",
  emailPlaceholder: "you@example.com",
  errors: {
    "auth/invalid-credential": "Invalid email or password.",
    "auth/too-many-requests": "Too many attempts. Please try again later.",
    "auth/user-not-found": "Invalid email or password.",
    "auth/wrong-password": "Invalid email or password.",
    default: "Something went wrong. Please try again.",
  },
  forgotPasswordLink: "Forgot password?",
  passwordLabel: "Password",
  signUpLink: "Sign up",
  signUpPrompt: "Don't have an account?",
  submitButton: "Sign in",
  title: "Sign in",
} as const;
