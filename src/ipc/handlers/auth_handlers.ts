import { ipcMain } from "electron";
import { AuthenticationService } from "../../services/auth/AuthenticationService";
import { setCurrentSessionToken, clearCurrentSessionToken } from "../../lib/sessionManager";

const authService = AuthenticationService.getInstance();

// Firebase phone authentication will be handled in the renderer process
// This handler just manages the OTP verification with Supabase
async function handlePhoneVerification(phoneNumber: string, firebaseUid: string): Promise<boolean> {
  try {
    console.log(`📱 Processing phone verification for Firebase UID: ${firebaseUid}`);
    console.log(`📱 Phone number: ${phoneNumber}`);
    
    // Here we can store the Firebase UID in Supabase or link it to our user system
    // For now, we'll just log it as the phone verification is handled by Firebase
    
    console.log('✅ Phone verification processed successfully');
    return true;
    
  } catch (error) {
    console.error('❌ Error processing phone verification:', error);
    return false;
  }
}

export function registerAuthHandlers() {
  console.log("🔐 Registering Supabase auth IPC handlers...");

  // Send OTP handler
  ipcMain.handle('auth:send-otp', async (event, { phoneNumber, name }: { phoneNumber: string; name?: string }) => {
    console.log("📱 Send OTP handler called for:", phoneNumber);
    
    try {
      return await authService.sendOtp({ phoneNumber, name });
    } catch (error) {
      console.error("Error sending OTP:", error);
      return {
        success: false,
        message: 'An unexpected error occurred. Please try again.'
      };
    }
  });

  // Verify OTP handler
  ipcMain.handle('auth:verify-otp', async (event, { phoneNumber, otp }: { phoneNumber: string; otp: string }) => {
    console.log("� Verify OTP handler called for:", phoneNumber);
    
    try {
      const result = await authService.verifyOtp({ phoneNumber, otp });
      
      // Store session token globally for app creation checks
      if (result.success && result.sessionToken) {
        setCurrentSessionToken(result.sessionToken);
      }
      
      return result;
    } catch (error) {
      console.error("Error verifying OTP:", error);
      return {
        success: false,
        message: 'An unexpected error occurred during verification.'
      };
    }
  });

  // Validate session handler
  ipcMain.handle('auth:validate-session', async (event, { sessionToken }: { sessionToken: string }) => {
    try {
      const user = await authService.validateSession(sessionToken);
      
      // Update global session token if valid
      if (user) {
        setCurrentSessionToken(sessionToken);
        return { success: true, user };
      } else {
        return { success: false, user: null };
      }
    } catch (error) {
      console.error("Error validating session:", error);
      return { success: false, user: null };
    }
  });

  // Logout handler
  ipcMain.handle('auth:logout', async (event, { sessionToken }: { sessionToken: string }) => {
    try {
      const result = await authService.logout(sessionToken);
      
      // Clear global session token
      clearCurrentSessionToken();
      
      return { success: result };
    } catch (error) {
      console.error("Error during logout:", error);
      return { success: false };
    }
  });

  // Check website creation limit
  ipcMain.handle('auth:can-create-website', async (event, { userId }: { userId: string }) => {
    try {
      const canCreate = await authService.canCreateWebsite(userId);
      return { success: true, canCreate };
    } catch (error) {
      console.error("Error checking website creation limit:", error);
      return { success: false, canCreate: false };
    }
  });

  // Increment website count
  ipcMain.handle('auth:increment-website-count', async (event, { userId }: { userId: string }) => {
    try {
      const success = await authService.incrementWebsiteCount(userId);
      return { success };
    } catch (error) {
      console.error("Error incrementing website count:", error);
      return { success: false };
    }
  });

  console.log("🔐 Authentication handlers registered successfully!");
}