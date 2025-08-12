import React, { useState, useEffect } from 'react';
import { X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { showSuccess, showError } from '@/lib/toast';
import { useAuth } from '@/contexts/AuthContext';

interface OtpVerificationModalProps {
  isOpen: boolean;
  onClose: () => void;
  phoneNumber: string;
  onVerificationSuccess: () => void;
  onResendOtp: () => void;
}

export const OtpVerificationModal: React.FC<OtpVerificationModalProps> = ({
  isOpen,
  onClose,
  phoneNumber,
  onVerificationSuccess,
  onResendOtp,
}) => {
  const [otp, setOtp] = useState('');
  const [isVerifying, setIsVerifying] = useState(false);
  const [timer, setTimer] = useState(40);
  const [canResend, setCanResend] = useState(false);
  const { verifyOTP } = useAuth();

  // Timer countdown effect
  useEffect(() => {
    if (isOpen && timer > 0) {
      const interval = setInterval(() => {
        setTimer((prev) => {
          if (prev <= 1) {
            setCanResend(true);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
      return () => clearInterval(interval);
    }
    return undefined;
  }, [isOpen, timer]);

  // Reset state when modal opens
  useEffect(() => {
    if (isOpen) {
      setOtp('');
      setTimer(40);
      setCanResend(false);
      setIsVerifying(false);
    }
  }, [isOpen]);

  const handleVerifyOtp = async () => {
    if (otp.length !== 6) {
      showError("Please enter a 6-digit OTP");
      return;
    }

    setIsVerifying(true);
    
    try {
      const result = await verifyOTP(phoneNumber, otp);

      if (result.success) {
        showSuccess("OTP verified successfully!");
        onVerificationSuccess();
      } else {
        showError(result.message || "Invalid OTP. Please try again.");
      }
    } catch (error) {
      console.error('Error verifying OTP:', error);
      showError("Network error. Please try again.");
    } finally {
      setIsVerifying(false);
    }
  };

  const handleResendOtp = () => {
    setTimer(40);
    setCanResend(false);
    setOtp('');
    onResendOtp();
  };

  const handleOtpChange = (value: string) => {
    // Only allow digits and limit to 6 characters
    const numericValue = value.replace(/\D/g, '').slice(0, 6);
    setOtp(numericValue);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      {/* Backdrop */}
      <div 
        className="absolute inset-0 bg-black/50 backdrop-blur-sm"
        onClick={onClose}
      />
      
      {/* Modal */}
      <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-md mx-4 p-6 animate-in fade-in-0 zoom-in-95 duration-300">
        {/* Close button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-2 hover:bg-gray-100 rounded-full transition-colors"
        >
          <X className="h-5 w-5 text-gray-500" />
        </button>

        {/* Header */}
        <div className="text-center mb-6">
          <div className="flex justify-center mb-4">
            <img 
              src="/assets/manlogo.png" 
              alt="Company Logo" 
              className="h-12 w-auto"
            />
          </div>
          <h2 className="text-2xl font-semibold text-gray-900 mb-2">
            Verify Your Phone Number
          </h2>
          <p className="text-gray-600 text-sm">
            We've sent a 6-digit OTP to your WhatsApp. Please enter it below to continue.
          </p>
        </div>

        {/* Phone number display */}
        <div className="bg-gray-50 rounded-lg p-3 mb-6 text-center">
          <p className="text-sm text-gray-600">OTP sent to</p>
          <p className="font-medium text-gray-900">+91 {phoneNumber}</p>
        </div>

        {/* OTP Input */}
        <div className="mb-6">
          <label className="block text-sm font-medium text-gray-700 mb-3">
            Enter OTP
          </label>
          <div className="flex justify-center">
            <Input
              type="text"
              placeholder="000000"
              value={otp}
              onChange={(e) => handleOtpChange(e.target.value)}
              className="text-center text-2xl font-mono tracking-widest w-48"
              maxLength={6}
            />
          </div>
        </div>

        {/* Timer and Resend */}
        <div className="text-center mb-6">
          <p className="text-sm text-gray-600 mb-2">
            OTP sent to your WhatsApp
          </p>
          {!canResend ? (
            <p className="text-sm text-gray-500">
              Resend in {timer}s
            </p>
          ) : (
            <button
              onClick={handleResendOtp}
              className="text-sm text-blue-600 hover:text-blue-700 font-medium"
            >
              Resend OTP
            </button>
          )}
        </div>

        {/* Action Buttons */}
        <div className="flex gap-3">
          <Button
            variant="outline"
            onClick={onClose}
            className="flex-1"
            disabled={isVerifying}
          >
            Cancel
          </Button>
          <Button
            onClick={handleVerifyOtp}
            disabled={otp.length !== 6 || isVerifying}
            className="flex-1 bg-blue-600 hover:bg-blue-700"
          >
            {isVerifying ? 'Verifying...' : 'Verify & Continue'}
          </Button>
        </div>

        {/* Success indicator */}
        {otp.length === 6 && (
          <div className="mt-4 text-center">
            <div className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800">
              ✓ Ready to verify
            </div>
          </div>
        )}
      </div>
    </div>
  );
};