/**
 * WhatsApp OTP Service for Blue Tick API integration
 * This service now uses IPC communication with the main process
 */

import { IpcClient } from "@/ipc/ipc_client";

export interface WhatsAppOTPResponse {
  success: boolean;
  message: string;
  data?: any;
}

export class WhatsAppOTPService {
  /**
   * Sends OTP via WhatsApp using IPC communication
   */
  static async sendOTP(phoneNumber: string): Promise<{ success: boolean; otp?: string; message: string }> {
    try {
      const ipcClient = IpcClient.getInstance();
      const result = await ipcClient.sendOTP(phoneNumber);
      
      return {
        success: result.success,
        message: result.message,
        // Note: OTP is handled securely on the backend, not returned to frontend
      };
    } catch (error) {
      console.error('Error sending OTP:', error);
      return {
        success: false,
        message: 'Network error. Please check your connection and try again.'
      };
    }
  }

  /**
   * Verifies OTP using IPC communication
   */
  static async verifyOTP(phoneNumber: string, otp: string): Promise<{ success: boolean; message: string }> {
    try {
      const ipcClient = IpcClient.getInstance();
      const result = await ipcClient.verifyOTP(phoneNumber, otp);
      
      return {
        success: result.success,
        message: result.message
      };
    } catch (error) {
      console.error('Error verifying OTP:', error);
      return {
        success: false,
        message: 'Network error. Please check your connection and try again.'
      };
    }
  }

  /**
   * Checks authentication status using IPC communication
   */
  static async checkAuthStatus(phoneNumber: string): Promise<{ isAuthenticated: boolean; phoneNumber?: string }> {
    try {
      const ipcClient = IpcClient.getInstance();
      return await ipcClient.checkAuthStatus(phoneNumber);
    } catch (error) {
      console.error('Error checking auth status:', error);
      return { isAuthenticated: false };
    }
  }

  /**
   * Logs out user using IPC communication
   */
  static async logout(phoneNumber: string): Promise<{ success: boolean }> {
    try {
      const ipcClient = IpcClient.getInstance();
      return await ipcClient.logout(phoneNumber);
    } catch (error) {
      console.error('Error logging out:', error);
      return { success: false };
    }
  }

  /**
   * Validates OTP format
   */
  static validateOTP(otp: string): boolean {
    return /^\d{6}$/.test(otp);
  }

  /**
   * Validates Indian phone number format
   */
  static validatePhoneNumber(phoneNumber: string): boolean {
    return /^[6-9]\d{9}$/.test(phoneNumber);
  }
}
