import React, { createContext, useContext, useEffect, useState } from 'react'
import { supabase, User } from '@/lib/supabase'
import { Session } from '@supabase/supabase-js'

interface AuthContextType {
  session: Session | null
  user: User | null
  loading: boolean
  signIn: (phoneNumber: string, name: string) => Promise<{ success: boolean; message: string }>
  verifyOTP: (phoneNumber: string, otp: string) => Promise<{ success: boolean; message: string; user?: User }>
  signOut: () => Promise<void>
  sendOTP: (phoneNumber: string) => Promise<{ success: boolean; message: string }>
}

const AuthContext = createContext<AuthContextType | null>(null)

export const useAuth = () => {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [session, setSession] = useState<Session | null>(null)
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    // Get initial session
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session)
      if (session?.user) {
        fetchUserData(session.user.id)
      }
      setLoading(false)
    })

    // Listen for auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
      setSession(session)
      if (session?.user) {
        await fetchUserData(session.user.id)
      } else {
        setUser(null)
      }
      setLoading(false)
    })

    return () => subscription.unsubscribe()
  }, [])

  const fetchUserData = async (userId: string) => {
    try {
      const { data, error } = await supabase
        .from('users')
        .select('*')
        .eq('id', userId)
        .single()

      if (error) {
        console.error('Error fetching user data:', error)
        return
      }

      setUser(data)
    } catch (error) {
      console.error('Error fetching user data:', error)
    }
  }

  const sendOTP = async (phoneNumber: string): Promise<{ success: boolean; message: string }> => {
    try {
      const cleanPhoneNumber = phoneNumber.replace(/\D/g, '')
      
      if (!/^[6-9]\d{9}$/.test(cleanPhoneNumber)) {
        return {
          success: false,
          message: 'Please enter a valid 10-digit Indian mobile number'
        }
      }

      // Generate 6-digit OTP
      const otp = Math.floor(100000 + Math.random() * 900000).toString()
      const expiresAt = new Date(Date.now() + 5 * 60 * 1000).toISOString() // 5 minutes

      // Store OTP in database
      const { error: otpError } = await supabase
        .from('otp_sessions')
        .insert({
          phone_number: cleanPhoneNumber,
          otp,
          expires_at: expiresAt
        })

      if (otpError) {
        console.error('Error storing OTP:', otpError)
        return {
          success: false,
          message: 'Failed to generate OTP. Please try again.'
        }
      }

      // Send OTP via WhatsApp
      const success = await sendWhatsAppOTP(cleanPhoneNumber, otp)
      
      if (success) {
        return {
          success: true,
          message: 'OTP sent successfully to your WhatsApp!'
        }
      } else {
        return {
          success: false,
          message: 'Failed to send OTP via WhatsApp. Please try again.'
        }
      }
    } catch (error) {
      console.error('Error sending OTP:', error)
      return {
        success: false,
        message: 'An error occurred. Please try again.'
      }
    }
  }

  const sendWhatsAppOTP = async (phoneNumber: string, otp: string): Promise<boolean> => {
    try {
      const instanceId = '6073f600695b4779453e7510'
      const message = `Your Dyad verification code is: ${otp}. This code will expire in 5 minutes. Do not share this code with anyone.`
      
      const response = await fetch(`https://twha.inosms.com/api/sendText?token=${instanceId}&phone=${phoneNumber}&message=${encodeURIComponent(message)}`)
      
      const result = await response.text()
      console.log('WhatsApp API response:', result)
      
      return response.ok
    } catch (error) {
      console.error('Error sending WhatsApp OTP:', error)
      return false
    }
  }

  const signIn = async (phoneNumber: string, name: string): Promise<{ success: boolean; message: string }> => {
    try {
      const cleanPhoneNumber = phoneNumber.replace(/\D/g, '')
      
      // Check if user exists
      const { data: existingUser } = await supabase
        .from('users')
        .select('*')
        .eq('phone_number', cleanPhoneNumber)
        .single()

      if (!existingUser) {
        // Create new user record
        const { error: userError } = await supabase
          .from('users')
          .insert({
            phone_number: cleanPhoneNumber,
            name: name.trim()
          })

        if (userError) {
          console.error('Error creating user:', userError)
          return {
            success: false,
            message: 'Failed to create user account. Please try again.'
          }
        }
      }

      // Send OTP
      return await sendOTP(cleanPhoneNumber)
    } catch (error) {
      console.error('Error in sign in:', error)
      return {
        success: false,
        message: 'An error occurred. Please try again.'
      }
    }
  }

  const verifyOTP = async (phoneNumber: string, otp: string): Promise<{ success: boolean; message: string; user?: User }> => {
    try {
      const cleanPhoneNumber = phoneNumber.replace(/\D/g, '')

      // Verify OTP
      const { data: otpSession, error: otpError } = await supabase
        .from('otp_sessions')
        .select('*')
        .eq('phone_number', cleanPhoneNumber)
        .eq('otp', otp)
        .eq('is_used', false)
        .gte('expires_at', new Date().toISOString())
        .order('created_at', { ascending: false })
        .limit(1)
        .single()

      if (otpError || !otpSession) {
        return {
          success: false,
          message: 'Invalid or expired OTP. Please try again.'
        }
      }

      // Mark OTP as used
      await supabase
        .from('otp_sessions')
        .update({ is_used: true })
        .eq('id', otpSession.id)

      // Get user data
      const { data: userData, error: userError } = await supabase
        .from('users')
        .select('*')
        .eq('phone_number', cleanPhoneNumber)
        .single()

      if (userError || !userData) {
        return {
          success: false,
          message: 'User not found. Please register first.'
        }
      }

      // Mark user as verified
      const { data: updatedUser, error: updateError } = await supabase
        .from('users')
        .update({ is_verified: true })
        .eq('id', userData.id)
        .select('*')
        .single()

      if (updateError) {
        console.error('Error updating user verification:', updateError)
      }

      // Sign in with Supabase Auth using phone
      const { error: authError } = await supabase.auth.signInWithOtp({
        phone: `+91${cleanPhoneNumber}`,
        options: {
          data: {
            user_id: userData.id,
            phone_number: cleanPhoneNumber,
            name: userData.name
          }
        }
      })

      if (authError) {
        console.error('Auth error:', authError)
        // Continue anyway since we verified the OTP manually
      }

      // Create a session manually if Supabase auth fails
      setUser(updatedUser || userData)

      return {
        success: true,
        message: 'Phone number verified successfully!',
        user: updatedUser || userData
      }
    } catch (error) {
      console.error('Error verifying OTP:', error)
      return {
        success: false,
        message: 'An error occurred during verification. Please try again.'
      }
    }
  }

  const signOut = async () => {
    await supabase.auth.signOut()
    setUser(null)
    setSession(null)
  }

  const value = {
    session,
    user,
    loading,
    signIn,
    verifyOTP,
    signOut,
    sendOTP
  }

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  )
}
