// The only file that talks to Amazon Cognito (through aws-amplify).
import { Amplify } from "aws-amplify";
import {
  confirmResetPassword, confirmSignUp, fetchAuthSession, getCurrentUser, resendSignUpCode, resetPassword,
  signIn, signOut, signUp,
} from "aws-amplify/auth";

const userPoolId = import.meta.env.VITE_USER_POOL_ID ?? "";
const userPoolClientId = import.meta.env.VITE_USER_POOL_CLIENT_ID ?? "";
export const isConfigured = Boolean(import.meta.env.VITE_API_URL && userPoolId && userPoolClientId);

if (isConfigured) Amplify.configure({ Auth: { Cognito: { userPoolId, userPoolClientId } } });

/** The API needs the ID token. Amplify refreshes it when it gets old. */
export async function getIdToken(): Promise<string> {
  const token = (await fetchAuthSession()).tokens?.idToken?.toString();
  if (!token) throw new Error("Not signed in");
  return token;
}

export interface User { id: string; email: string }

export async function currentUser(): Promise<User | null> {
  try {
    const { userId } = await getCurrentUser();
    const email = (await fetchAuthSession()).tokens?.idToken?.payload.email;
    return { id: userId, email: typeof email === "string" ? email : "" };
  } catch {
    return null;
  }
}

export const register = (email: string, password: string) =>
  signUp({ username: email, password, options: { userAttributes: { email } } });
export const confirm = (email: string, code: string) => confirmSignUp({ username: email, confirmationCode: code });
export const resendCode = (email: string) => resendSignUpCode({ username: email });
export async function login(email: string, password: string): Promise<"done" | "confirm"> {
  const { nextStep } = await signIn({ username: email, password });
  if (nextStep.signInStep === "DONE") return "done";
  if (nextStep.signInStep === "CONFIRM_SIGN_UP") return "confirm";
  throw new Error("This account needs an extra sign-in step that Sancognito does not support.");
}
export const logout = () => signOut();
export const forgotPassword = (email: string) => resetPassword({ username: email });
export const setNewPassword = (email: string, code: string, newPassword: string) =>
  confirmResetPassword({ username: email, confirmationCode: code, newPassword });

export function authMessage(err: unknown): string {
  const name = err instanceof Error ? err.name : "";
  switch (name) {
    case "NotAuthorizedException":
    case "UserNotFoundException": return "That email and password do not match.";
    case "UsernameExistsException": return "There is already an account with this email. Log in instead.";
    case "CodeMismatchException": return "That code is not right. Check your latest email and try again.";
    case "ExpiredCodeException": return "That code has expired. Ask for a new one.";
    case "InvalidPasswordException": return "Use at least 8 characters with a lowercase letter and a number.";
    case "LimitExceededException":
    case "TooManyRequestsException":
    case "TooManyFailedAttemptsException": return "Too many tries. Wait a few minutes and try again.";
    case "NetworkError": return "We could not connect. Check your internet and try again.";
    default: return err instanceof Error && err.message ? err.message : "Something went wrong. Please try again.";
  }
}
