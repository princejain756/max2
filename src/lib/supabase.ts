import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_PROJECT_URL || 'https://wldeyxexvsyklazdvane.supabase.co'
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_API_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6IndsZGV5eGV4dnN5a2xhemR2YW5lIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTQ3Mjc4ODEsImV4cCI6MjA3MDMwMzg4MX0.tXRpHM5QNKZ--7IKdlXNiYY_WYBmmuS60otmI-E6eoE'

export const supabase = createClient(supabaseUrl, supabaseAnonKey)

export interface User {
  id: string
  phone_number: string
  name: string
  created_at: string
  updated_at: string
  is_verified: boolean
}

export interface Website {
  id: string
  user_id: string
  name: string
  url: string
  description?: string
  status: 'active' | 'inactive'
  created_at: string
  updated_at: string
}

export interface OTPSession {
  id: string
  phone_number: string
  otp: string
  expires_at: string
  is_used: boolean
  created_at: string
}
