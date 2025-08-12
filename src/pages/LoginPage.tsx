import React, { useState } from 'react';
import { useLocalAuth } from '../contexts/LocalAuthContext';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { Alert, AlertDescription } from '../components/ui/alert';
import { Loader2, Shield } from 'lucide-react';

interface LoginPageProps {
  onSuccess?: () => void;
}

function LoginPage({ onSuccess }: LoginPageProps) {
  const { signIn, verifyOTP, loading } = useLocalAuth();
  const [mode, setMode] = useState<'otp-login' | 'otp-verify'>('otp-login');

  // shared state
  const [name, setName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [otp, setOtp] = useState('');
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);
    const result = await signIn(phoneNumber, name || '');
    if (result.success) {
      setMessage({ type: 'success', text: result.message });
      setMode('otp-verify');
    } else {
      setMessage({ type: 'error', text: result.message });
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);
    const result = await verifyOTP(phoneNumber, otp, name);
    if (result.success) {
      setMessage({ type: 'success', text: result.message });
      onSuccess?.();
    } else {
      setMessage({ type: 'error', text: result.message });
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-900 dark:to-gray-800 p-4">
      <Card className="w-full max-w-md shadow-xl">
        <CardHeader className="text-center space-y-2">
          <div className="mx-auto w-12 h-12 bg-indigo-100 dark:bg-indigo-900 rounded-full flex items-center justify-center">
            <Shield className="w-6 h-6 text-indigo-600 dark:text-indigo-400" />
          </div>
          <CardTitle className="text-2xl font-bold text-gray-900 dark:text-white">
            Welcome maninfini
          </CardTitle>
          <CardDescription className="text-gray-600 dark:text-gray-400">
            {mode === 'otp-login' && 'Enter your name and phone to receive OTP'}
            {mode === 'otp-verify' && 'Enter the OTP sent to your phone'}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {message && (
            <Alert className={message.type === 'error' ? 'border-red-200 bg-red-50' : 'border-green-200 bg-green-50'}>
              <AlertDescription className={message.type === 'error' ? 'text-red-800' : 'text-green-800'}>
                {message.text}
              </AlertDescription>
            </Alert>
          )}

          {mode === 'otp-login' && (
            <form onSubmit={handleSendOtp} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="otp-name">Full Name</Label>
                <Input id="otp-name" type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="Your full name" required disabled={loading} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="phone">Phone Number</Label>
                <Input id="phone" type="tel" value={phoneNumber} onChange={(e) => setPhoneNumber(e.target.value)} placeholder="10-digit phone" required disabled={loading} />
              </div>
              <Button type="submit" className="w-full bg-indigo-600 hover:bg-indigo-700 text-white" disabled={loading}>
                {loading ? (<><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Sending OTP...</>) : 'Send OTP'}
              </Button>
            </form>
          )}

          {mode === 'otp-verify' && (
            <form onSubmit={handleVerifyOtp} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="otp">Verification Code</Label>
                <Input id="otp" type="text" value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))} maxLength={6} required disabled={loading} />
              </div>
              <Button type="submit" className="w-full bg-indigo-600 hover:bg-indigo-700 text-white" disabled={loading}>
                {loading ? (<><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Verifying...</>) : 'Verify & Login'}
              </Button>
              <div className="text-sm text-center text-gray-600">
                <button type="button" className="underline" onClick={() => setMode('otp-login')}>Back</button>
              </div>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export default LoginPage;
