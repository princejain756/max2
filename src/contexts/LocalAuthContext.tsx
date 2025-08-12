import React, { createContext, useContext, useEffect, useState } from 'react';
import { LocalAuthService, AuthResult, LocalUser } from '../services/auth/LocalAuthService';

interface LocalAuthContextType {
  user: LocalUser | null;
  loading: boolean;
  signIn: (phoneNumber: string, name: string) => Promise<AuthResult>;
  verifyOTP: (phoneNumber: string, otp: string, name?: string) => Promise<AuthResult>;
  signOut: () => Promise<void>;
  sendOTP: (phoneNumber: string, name: string) => Promise<AuthResult>;
}

const LocalAuthContext = createContext<LocalAuthContextType | null>(null);

export const useLocalAuth = () => {
  const context = useContext(LocalAuthContext);
  if (!context) {
    throw new Error('useLocalAuth must be used within a LocalAuthProvider');
  }
  return context;
};

export const LocalAuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<LocalUser | null>(null);
  const [loading, setLoading] = useState(true);
  const authService = new LocalAuthService();

  useEffect(() => {
    // Check if user is already authenticated on app start
    const checkAuthState = async () => {
      try {
        const currentUser = await authService.getCurrentUser();
        setUser(currentUser);
      } catch (error) {
        console.error('Error checking auth state:', error);
      } finally {
        setLoading(false);
      }
    };

    checkAuthState();
  }, []);

  const signIn = async (phoneNumber: string, name: string): Promise<AuthResult> => {
    try {
      setLoading(true);
      const result = await authService.sendOTP(phoneNumber, name);
      return result;
    } catch (error) {
      console.error('Error in sign in:', error);
      return {
        success: false,
        message: 'An error occurred. Please try again.'
      };
    } finally {
      setLoading(false);
    }
  };

  const sendOTP = async (phoneNumber: string, name: string): Promise<AuthResult> => {
    return signIn(phoneNumber, name);
  };

  const verifyOTP = async (phoneNumber: string, otp: string, name?: string): Promise<AuthResult> => {
    try {
      setLoading(true);
      const result = await authService.verifyOTP(phoneNumber, otp, name);
      
      if (result.success && result.user) {
        setUser(result.user);
      }
      
      return result;
    } catch (error) {
      console.error('Error verifying OTP:', error);
      return {
        success: false,
        message: 'An error occurred during verification. Please try again.'
      };
    } finally {
      setLoading(false);
    }
  };

  const signOut = async () => {
    try {
      setLoading(true);
      await authService.signOut();
      setUser(null);
    } catch (error) {
      console.error('Error signing out:', error);
    } finally {
      setLoading(false);
    }
  };

  const signup = async (
    _email: string,
    _password: string,
    _name?: string,
    _phoneNumber?: string,
  ): Promise<AuthResult> => ({ success: false, message: 'Email/password signup is disabled' });

  const login = async (_email: string, _password: string): Promise<AuthResult> => ({ success: false, message: 'Email/password login is disabled' });

  const value = {
    user,
    loading,
    signIn,
    verifyOTP,
    signOut,
    sendOTP,
  };

  return (
    <LocalAuthContext.Provider value={value}>
      {children}
    </LocalAuthContext.Provider>
  );
};
