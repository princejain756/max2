import { supabase, User } from '../../lib/supabase';
import { readSettings } from '../../main/settings';
import { isProPhoneAllowlisted } from '../../lib/pro_allowlist';
import crypto from 'crypto';

export interface LoginRequest {
  phoneNumber: string;
  name?: string;
}

export interface VerifyOtpRequest {
  phoneNumber: string;
  otp: string;
}

export interface AuthResponse {
  success: boolean;
  message: string;
  user?: User;
  sessionToken?: string;
}

export class AuthenticationService {
  private static instance: AuthenticationService;

  public static getInstance(): AuthenticationService {
    if (!AuthenticationService.instance) {
      AuthenticationService.instance = new AuthenticationService();
    }
    return AuthenticationService.instance;
  }

  /**
   * Send OTP to user's WhatsApp
   */
  async sendOtp(request: LoginRequest): Promise<AuthResponse> {
    try {
      const { phoneNumber, name } = request;

      // Validate phone number format
      if (!this.validatePhoneNumber(phoneNumber)) {
        return {
          success: false,
          message: 'Invalid phone number format. Please enter a valid Indian mobile number.'
        };
      }

      // Generate 6-digit OTP
      const otp = Math.floor(100000 + Math.random() * 900000).toString();
      const expiresAt = new Date(Date.now() + 5 * 60 * 1000); // 5 minutes from now

      // Check if user exists, if not create them
      let user = await this.getUserByPhoneNumber(phoneNumber);
      if (!user && name) {
        user = await this.createUser(phoneNumber, name);
      }

      // Create OTP session
      const { error } = await supabase
        .from('otp_sessions')
        .insert({
          phone_number: phoneNumber,
          otp,
          expires_at: expiresAt.toISOString(),
          user_id: user?.id
        })
        .select()
        .single();

      if (error) {
        console.error('Error creating OTP session:', error);
        return {
          success: false,
          message: 'Failed to create OTP session. Please try again.'
        };
      }

      // Send OTP via Firebase (handled in frontend)
      // Firebase will handle the actual SMS sending
      console.log('🔥 OTP session created, Firebase will handle SMS sending');

      return {
        success: true,
        message: 'Ready for phone verification. Please complete the process in the app.'
      };

    } catch (error) {
      console.error('Error in sendOtp:', error);
      return {
        success: false,
        message: 'An unexpected error occurred. Please try again.'
      };
    }
  }

  /**
   * Verify OTP and create session
   */
  async verifyOtp(request: VerifyOtpRequest): Promise<AuthResponse> {
    try {
      const { phoneNumber, otp } = request;

      // Find valid OTP session
      const { data: otpSession, error } = await supabase
        .from('otp_sessions')
        .select('*')
        .eq('phone_number', phoneNumber)
        .eq('otp', otp)
        .eq('is_used', false)
        .gt('expires_at', new Date().toISOString())
        .order('created_at', { ascending: false })
        .limit(1)
        .single();

      if (error || !otpSession) {
        return {
          success: false,
          message: 'Invalid or expired OTP. Please request a new one.'
        };
      }

      // Mark OTP as used
      await supabase
        .from('otp_sessions')
        .update({ is_used: true })
        .eq('id', otpSession.id);

      // Get user
      const user = await this.getUserByPhoneNumber(phoneNumber);
      if (!user) {
        return {
          success: false,
          message: 'User not found. Please register first.'
        };
      }

      // Ensure Pro users have higher website limits (idempotent)
      try {
        if (this.isProUser(user)) {
          const { error: bumpError } = await supabase
            .from('users')
            .update({ max_websites: 10 })
            .lt('max_websites', 10 as any)
            .eq('id', user.id);
          if (bumpError) console.warn('Pro limit bump failed (non-fatal)', bumpError);
        }
      } catch (e) {
        // Non-fatal: log and continue
        console.warn('Failed to bump max_websites for Pro user', e);
      }

      // Update last login
      await supabase
        .from('users')
        .update({ last_login_at: new Date().toISOString() })
        .eq('id', user.id);

      // Create session token
      const sessionToken = this.generateSessionToken();
      const sessionExpiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours

      await supabase
        .from('auth_sessions')
        .insert({
          user_id: user.id,
          session_token: sessionToken,
          expires_at: sessionExpiresAt.toISOString()
        });

      return {
        success: true,
        message: 'Login successful!',
        user,
        sessionToken
      };

    } catch (error) {
      console.error('Error in verifyOtp:', error);
      if (error instanceof Error) {
        console.error('Error details:', {
          name: error.name,
          message: error.message,
          stack: error.stack,
        });
      }
      return {
        success: false,
        message: 'An unexpected error occurred during verification.'
      };
    }
  }

  /**
   * Validate session token
   */
  async validateSession(sessionToken: string): Promise<User | null> {
    try {
      const { data: session, error } = await supabase
        .from('auth_sessions')
        .select(`
          *,
          users:user_id (*)
        `)
        .eq('session_token', sessionToken)
        .gt('expires_at', new Date().toISOString())
        .single();

      if (error || !session) {
        return null;
      }

      // Update last accessed time
      await supabase
        .from('auth_sessions')
        .update({ last_accessed_at: new Date().toISOString() })
        .eq('id', session.id);

      return session.users as User;

    } catch (error) {
      console.error('Error validating session:', error);
      return null;
    }
  }

  /**
   * Logout user
   */
  async logout(sessionToken: string): Promise<boolean> {
    try {
      const { error } = await supabase
        .from('auth_sessions')
        .delete()
        .eq('session_token', sessionToken);

      return !error;
    } catch (error) {
      console.error('Error during logout:', error);
      return false;
    }
  }

  /**
   * Check if user can create more websites
   */
  async canCreateWebsite(userId: string): Promise<boolean> {
    try {
      const { data: user } = await supabase
        .from('users')
        .select('website_count, max_websites, phone_number, id')
        .eq('id', userId)
        .single();

      if (!user) return false;

      // If Pro, guarantee max_websites is at least 10 (idempotent)
      try {
        if (this.isProUser(user)) {
          const { error: bumpError } = await supabase
            .from('users')
            .update({ max_websites: 10 })
            .lt('max_websites', 10 as any)
            .eq('id', user.id);
          if (!bumpError && user.max_websites < 10) user.max_websites = 10;
          if (bumpError) console.warn('Pro limit enforcement failed (non-fatal)', bumpError);
        }
      } catch (e) {
        console.warn('Failed to enforce Pro website limit', e);
      }

      return user.website_count < user.max_websites;
    } catch (error) {
      console.error('Error checking website creation limit:', error);
      return false;
    }
  }

  /**
   * Increment user's website count
   */
  async incrementWebsiteCount(userId: string): Promise<boolean> {
    try {
      // First get the current count
      const { data: user, error: fetchError } = await supabase
        .from('users')
        .select('website_count')
        .eq('id', userId)
        .single();

      if (fetchError || !user) {
        console.error('Error fetching user for increment:', fetchError);
        return false;
      }

      // Increment and update
      const { error } = await supabase
        .from('users')
        .update({ website_count: user.website_count + 1 })
        .eq('id', userId);

      return !error;
    } catch (error) {
      console.error('Error incrementing website count:', error);
      return false;
    }
  }

  // Private helper methods

  private async getUserByPhoneNumber(phoneNumber: string): Promise<User | null> {
    try {
      const { data: user, error } = await supabase
        .from('users')
        .select('*')
        .eq('phone_number', phoneNumber)
        .single();

      if (error) return null;
      return user;
    } catch (error) {
      return null;
    }
  }

  private async createUser(phoneNumber: string, name: string): Promise<User> {
    const isPro = this.isProByPhone(phoneNumber);
    const { data: user, error } = await supabase
      .from('users')
      .insert({
        phone_number: phoneNumber,
        name,
        website_count: 0,
        max_websites: isPro ? 10 : 1
      })
      .select()
      .single();

    if (error) {
      throw new Error(`Failed to create user: ${error.message}`);
    }

    return user;
  }

  private isProUser(user: { phone_number?: string | null } | User): boolean {
    return this.isProByPhone((user as any)?.phone_number);
  }

  private isProByPhone(phone?: string | null): boolean {
    try {
      const settings = readSettings();
      const hasProKey = Boolean((settings as any)?.enableDyadPro);
      return hasProKey || isProPhoneAllowlisted(phone || undefined);
    } catch {
      return isProPhoneAllowlisted(phone || undefined);
    }
  }

  private validatePhoneNumber(phoneNumber: string): boolean {
    // Remove any non-digit characters
    const cleanNumber = phoneNumber.replace(/\D/g, '');
    
    // Check if it's a valid phone number format:
    // - Indian mobile number (10 digits starting with 6-9)
    // - US number (10 digits starting with 2-9)
    // - Or international format with country code
    return (
      /^[6-9]\d{9}$/.test(cleanNumber) || // Indian mobile (10 digits, starts 6-9)
      /^[2-9]\d{9}$/.test(cleanNumber) || // US number (10 digits, starts 2-9)
      /^91[6-9]\d{9}$/.test(cleanNumber) || // Indian with country code
      /^1[2-9]\d{9}$/.test(cleanNumber) // US with country code
    );
  }

  private generateSessionToken(): string {
    return crypto.randomBytes(32).toString('hex');
  }

  /**
   * Clean up expired OTP sessions and auth sessions
   */
  async cleanupExpiredSessions(): Promise<void> {
    try {
      const now = new Date().toISOString();
      
      // Clean up expired OTP sessions
      await supabase
        .from('otp_sessions')
        .delete()
        .lt('expires_at', now);

      // Clean up expired auth sessions
      await supabase
        .from('auth_sessions')
        .delete()
        .lt('expires_at', now);

    } catch (error) {
      console.error('Error cleaning up expired sessions:', error);
    }
  }
}
