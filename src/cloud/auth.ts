/** The login screen's two steps: a code by email, then the code typed in */
import { getClient } from './client'

export type AuthError = 'notInvited' | 'badCode' | 'tooMany' | 'offline' | 'unknown'

function classify(error: { code?: string; status?: number; message?: string; name?: string }): AuthError {
  const message = error.message ?? ''
  if (error.code === 'otp_disabled' || error.code === 'signup_disabled' || /signups? not allowed/i.test(message)) {
    return 'notInvited'
  }
  if (error.code === 'otp_expired' || /expired|invalid/i.test(message)) return 'badCode'
  if (error.status === 429 || error.code === 'over_email_send_rate_limit' || /rate limit/i.test(message)) return 'tooMany'
  if (error.name === 'AuthRetryableFetchError' || error.status === 0 || (typeof navigator !== 'undefined' && !navigator.onLine)) {
    return 'offline'
  }
  return 'unknown'
}

/** Sends the code; only to the emails added to the project (no sign-up from the app) */
export async function sendCode(email: string): Promise<AuthError | null> {
  try {
    const client = await getClient()
    const { error } = await client.auth.signInWithOtp({ email, options: { shouldCreateUser: false } })
    return error ? classify(error) : null
  } catch (e) {
    return classify(e as Error)
  }
}

/** Signs in with the code from the email */
export async function verifyCode(email: string, token: string): Promise<AuthError | null> {
  try {
    const client = await getClient()
    const { error } = await client.auth.verifyOtp({ email, token, type: 'email' })
    return error ? classify(error) : null
  } catch (e) {
    return classify(e as Error)
  }
}
