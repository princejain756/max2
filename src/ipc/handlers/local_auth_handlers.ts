// Avoid importing 'electron' types directly in bundler TS mode
// eslint-disable-next-line @typescript-eslint/no-var-requires
const { ipcMain } = require('electron');
import { db } from '../../db';
import { authSessions, otpSessions, accounts, passwordSessions } from '../../db/schema';
import { eq, and, gt, sql } from 'drizzle-orm';
import FormData from 'form-data';

interface OtpRequest {
  phoneNumber: string;
  otp: string;
  name?: string;
}

// Email/password flows are disabled in OTP-only mode; related types/helpers removed

export function registerLocalAuthHandlers() {
  console.log('🔐 Registering local auth IPC handlers...');

  // Store OTP in local database
  ipcMain.handle('local-auth:store-otp', async (_event: unknown, data: OtpRequest) => {
    try {
      const { phoneNumber, otp } = data;
      console.log('🔐 Storing OTP for phone:', phoneNumber);
      // Drizzle timestamp columns expect Date objects
      const expiresAt = new Date(Date.now() + 5 * 60 * 1000);
      await db.delete(otpSessions).where(eq(otpSessions.phoneNumber, phoneNumber));
      await db.insert(otpSessions).values({ phoneNumber, otp, isUsed: false, expiresAt });
      try {
        await db.insert(authSessions).values({ phoneNumber, isAuthenticated: false });
      } catch {
        await db.update(authSessions).set({ isAuthenticated: false }).where(eq(authSessions.phoneNumber, phoneNumber));
      }

      // Send WhatsApp OTP via Blue Tick API
      const apiUrl = process.env.WA_API_URL || 'http://theultimate.io/WAApi/send';
      const apikey = process.env.WA_APIKEY || '43880477afc831236063dbad1c74097417b28f4b';
      const userid = process.env.WA_USERID || 'Maninfinwa';
      const wabaNumber = process.env.WA_WABA || '918310516955';
      const recipient = data.phoneNumber.startsWith('91') ? data.phoneNumber : `91${data.phoneNumber}`;
      const msg = `${otp} is your verification code. For your security, do not share this code.`;

      // Try multipart first (per provider examples)
      let sentOk = false;
      try {
        const form = new FormData();
        form.append('userid', userid);
        form.append('msg', msg);
        form.append('wabaNumber', wabaNumber);
        form.append('output', 'json');
        form.append('mobile', recipient);
        form.append('sendMethod', 'quick');
        form.append('msgType', 'text');
        form.append('templateName', 'otp_template');

        const res = await fetch(apiUrl, {
          method: 'POST',
          headers: { apikey, ...(form as unknown as { getHeaders?: () => Record<string, string> }).getHeaders?.() },
          body: form as unknown as BodyInit,
        });
        const text = await res.text();
        console.log('📨 WhatsApp API (multipart) status', res.status, 'body:', text);
        sentOk = res.ok;
        if (!res.ok) {
          // Fallback to x-www-form-urlencoded (some Tomcat handlers expect this)
          const params = new URLSearchParams();
          params.set('userid', userid);
          params.set('msg', msg);
          params.set('wabaNumber', wabaNumber);
          params.set('output', 'json');
          params.set('mobile', recipient);
          params.set('sendMethod', 'quick');
          params.set('msgType', 'text');
          params.set('templateName', 'otp_template');
          const res2 = await fetch(apiUrl, {
            method: 'POST',
            headers: { apikey, 'Content-Type': 'application/x-www-form-urlencoded' },
            body: params.toString(),
          });
          const text2 = await res2.text();
          console.log('📨 WhatsApp API (urlencoded) status', res2.status, 'body:', text2);
          sentOk = res2.ok;
        }
      } catch (err: unknown) {
        console.error('❌ WhatsApp OTP send failed:', err);
      }

      return { success: true, message: sentOk ? 'OTP sent via WhatsApp!' : 'OTP generated; WhatsApp send may have failed. Use the code shown in console.' };
    } catch (error) {
      console.error('🔐 Error storing OTP:', error);
      return { success: false, message: 'Failed to store OTP' };
    }
  });

  // Verify OTP
  ipcMain.handle('local-auth:verify-otp', async (_event: unknown, data: OtpRequest) => {
    try {
      const { phoneNumber, otp, name } = data;
      console.log('🔐 Verifying OTP for phone:', phoneNumber);
      const otpRecord = await db
        .select()
        .from(otpSessions)
        .where(
          and(
            eq(otpSessions.phoneNumber, phoneNumber),
            eq(otpSessions.otp, otp),
            eq(otpSessions.isUsed, false),
            gt(otpSessions.expiresAt, new Date())
          )
        )
        .limit(1);
      if (otpRecord.length === 0) {
        return { success: false, message: 'Invalid or expired OTP. Please try again.' };
      }
      await db.update(otpSessions).set({ isUsed: true }).where(eq(otpSessions.id, otpRecord[0].id));
      const now = new Date();
      await db
        .update(authSessions)
        .set({ isAuthenticated: true, lastLoginAt: now })
        .where(eq(authSessions.phoneNumber, phoneNumber));

      // Ensure an account exists for this phone, and persist provided name if not present
      const existingAccount = await db
        .select({ id: accounts.id, name: accounts.name })
        .from(accounts)
        .where(eq(accounts.phoneNumber, phoneNumber))
        .limit(1);

      if (existingAccount.length === 0) {
        await db.insert(accounts).values({
          email: `${phoneNumber}@local`,
          phoneNumber,
          name: name && name.trim() ? name.trim() : `User ${phoneNumber}`,
          passwordHash: 'otp-only',
        });
      } else if (name && name.trim() && !existingAccount[0].name) {
        // Backfill name if missing
        await db
          .update(accounts)
          .set({ name: name.trim() })
          .where(eq(accounts.id, (existingAccount[0] as { id: number }).id));
      }

      const userSession = await db
        .select({ id: authSessions.id, phoneNumber: authSessions.phoneNumber, lastLoginAt: authSessions.lastLoginAt })
        .from(authSessions)
        .where(eq(authSessions.phoneNumber, phoneNumber))
        .limit(1);
      if (userSession.length === 0) return { success: false, message: 'User session not found' };

      // Return the account name if available
      const accountRow = (
        await db
          .select({ name: accounts.name })
          .from(accounts)
          .where(eq(accounts.phoneNumber, phoneNumber))
          .limit(1)
      )[0];
      const displayName = (accountRow?.name ?? undefined) || (name && name.trim()) || `User ${phoneNumber}`;
      const user = { id: userSession[0].id, phoneNumber: userSession[0].phoneNumber, name: displayName, isAuthenticated: true, lastLoginAt: userSession[0].lastLoginAt };
      return { success: true, message: 'Phone number verified successfully!', user };
    } catch (error) {
      console.error('🔐 Error verifying OTP:', error);
      return { success: false, message: 'Failed to verify OTP' };
    }
  });

  // Password-based signup/login are disabled in OTP-only mode
  ipcMain.handle('local-auth:signup', async () => ({ success: false, message: 'Email/password signup is disabled' }));
  ipcMain.handle('local-auth:login', async () => ({ success: false, message: 'Email/password login is disabled' }));

  // Get current authenticated user via password session (best-effort)
  ipcMain.handle('local-auth:get-current-user', async () => {
    try {
      // Skip password-session path (disabled)

      // Fallback to OTP auth session
      const otpUser = await db
        .select()
        .from(authSessions)
        .where(eq(authSessions.isAuthenticated, true))
        .orderBy(sql`${authSessions.lastLoginAt} DESC`)
        .limit(1);
      if (otpUser.length > 0) {
        const row = otpUser[0] as { id: number; phoneNumber: string; lastLoginAt: Date };
        const user = {
          id: row.id,
          phoneNumber: row.phoneNumber,
          name: `User ${row.phoneNumber}`,
          isAuthenticated: true,
          lastLoginAt: row.lastLoginAt,
        };
        return { user };
      }

      return { user: null };
    } catch (error) {
      console.error('🔐 Error getting current user:', error);
      return { user: null };
    }
  });

  // Sign out
  ipcMain.handle('local-auth:sign-out', async () => {
    try {
      await db.update(authSessions).set({ isAuthenticated: false });
      // Clear password sessions
      await db.delete(passwordSessions);
      console.log('🔐 User signed out successfully');
      return { success: true };
    } catch (error) {
      console.error('🔐 Error signing out:', error);
      return { success: false };
    }
  });

  console.log('🔐 Local auth handlers registered successfully!');
}
