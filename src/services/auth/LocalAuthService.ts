import { IpcClient } from '../../ipc/ipc_client';

export interface AuthResult {
  success: boolean;
  message: string;
  user?: LocalUser;
  sessionToken?: string;
}

export interface LocalUser {
  id: number;
  phoneNumber: string;
  name: string;
  isAuthenticated: boolean;
  lastLoginAt?: Date;
}

export class LocalAuthService {
  private ipcClient: IpcClient;

  constructor() {
    this.ipcClient = IpcClient.getInstance();
  }

  async sendOTP(phoneNumber: string, name: string): Promise<AuthResult> {
    try {
      // Clean phone number (remove any formatting)
      const cleanPhoneNumber = phoneNumber.replace(/\D/g, '');
      
      if (!name || !name.trim()) {
        return {
          success: false,
          message: 'Full name is required'
        };
      }

      if (!/^[6-9]\d{9}$/.test(cleanPhoneNumber)) {
        return {
          success: false,
          message: 'Please enter a valid 10-digit Indian mobile number'
        };
      }

      // Generate 6-digit OTP
      const otp = Math.floor(100000 + Math.random() * 900000).toString();
      console.log('🔐 Generated OTP for testing:', otp); // For development only

      // Store OTP in local database
      const result = await this.ipcClient.localAuthStoreOtp({
        phoneNumber: cleanPhoneNumber,
        otp,
        name: name.trim(),
      });

      if (result.success) {
        // For development, we'll simulate sending OTP but actually just log it
        console.log(`📱 OTP for ${cleanPhoneNumber}: ${otp}`);
        return {
          success: true,
          message: 'OTP sent successfully! Check console for development OTP.'
        };
      } else {
        return {
          success: false,
          message: result.message || 'Failed to generate OTP. Please try again.'
        };
      }
    } catch (error) {
      console.error('Error sending OTP:', error);
      return {
        success: false,
        message: 'An error occurred. Please try again.'
      };
    }
  }

  async verifyOTP(phoneNumber: string, otp: string, name?: string): Promise<AuthResult> {
    try {
      const cleanPhoneNumber = phoneNumber.replace(/\D/g, '');

      const result = await this.ipcClient.localAuthVerifyOtp({
        phoneNumber: cleanPhoneNumber,
        otp,
        name: name?.trim(),
      });

      if (result.success) {
        return {
          success: true,
          message: 'Phone number verified successfully!',
          user: result.user
        };
      } else {
        return {
          success: false,
          message: result.message || 'Invalid or expired OTP. Please try again.'
        };
      }
    } catch (error) {
      console.error('Error verifying OTP:', error);
      return {
        success: false,
        message: 'An error occurred during verification. Please try again.'
      };
    }
  }

  async signup(params: { email: string; password: string; name?: string; phoneNumber?: string }): Promise<AuthResult> {
    return { success: false, message: 'Email/password signup is disabled' };
  }

  async login(params: { email: string; password: string }): Promise<AuthResult> {
    return { success: false, message: 'Email/password login is disabled' };
  }

  async getCurrentUser(): Promise<LocalUser | null> {
    try {
      const result = await this.ipcClient.localAuthGetCurrentUser();
      return result.user || null;
    } catch (error) {
      console.error('Error getting current user:', error);
      return null;
    }
  }

  async signOut(): Promise<void> {
    try {
      await this.ipcClient.localAuthSignOut();
    } catch (error) {
      console.error('Error signing out:', error);
    }
  }
}
