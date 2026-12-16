// Public interface of the `auth` vertical. Import auth from "@/auth", never
// reach into its internals (e.g. @/auth/AuthProvider) from outside — enforced by
// eslint-plugin-boundaries. useAuthContext stays private to the vertical;
// useAuth is the ergonomic consumer hook.
export { AuthProvider } from "@/auth/AuthProvider";
export { useAuth } from "@/auth/use-auth";
export {
  createSession,
  deleteSession,
  sendPasswordReset,
  signIn,
  signOut,
  signUp,
} from "@/auth/service";
