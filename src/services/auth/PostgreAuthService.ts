import { Pool } from 'pg';

interface AuthUser {
  id: number;
  phone_number: string;
  otp: string | null;
  otp_expires_at: Date | null;
  is_verified: boolean;
  created_at: Date;
  updated_at: Date;
}

interface OTPData {
  otp: string;
  expires_at: Date;
}

export class PostgreAuthService {
  private pool: Pool;
  private static instance: PostgreAuthService | null = null;

  private constructor() {
    this.pool = new Pool({
      user: 'postgres',
      host: 'localhost',
      database: 'postgres',
      password: '1234',
      port: 5433,
    });
    
    this.initializeDatabase();
  }

  public static getInstance(): PostgreAuthService {
    if (!PostgreAuthService.instance) {
      PostgreAuthService.instance = new PostgreAuthService();
    }
    return PostgreAuthService.instance;
  }

  private async initializeDatabase() {
    try {
      // Create users table if it doesn't exist
      await this.pool.query(`
        CREATE TABLE IF NOT EXISTS auth_users (
          id SERIAL PRIMARY KEY,
          phone_number VARCHAR(15) UNIQUE NOT NULL,
          otp VARCHAR(6),
          otp_expires_at TIMESTAMP,
          is_verified BOOLEAN DEFAULT FALSE,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
      `);
      
      console.log('PostgreSQL auth database initialized successfully');
    } catch (error) {
      console.error('Failed to initialize auth database:', error);
    }
  }

  public async sendOTP(phoneNumber: string): Promise<{ success: boolean; message: string }> {
    try {
      // Validate phone number
      if (!this.validatePhoneNumber(phoneNumber)) {
        return {
          success: false,
          message: 'Invalid phone number format. Please enter a valid 10-digit number.'
        };
      }

      // Generate OTP
      const otp = Math.floor(100000 + Math.random() * 900000).toString();
      const expiresAt = new Date(Date.now() + 5 * 60 * 1000); // 5 minutes

      // Store OTP in database
      const query = `
        INSERT INTO auth_users (phone_number, otp, otp_expires_at, is_verified)
        VALUES ($1, $2, $3, FALSE)
        ON CONFLICT (phone_number)
        DO UPDATE SET 
          otp = $2,
          otp_expires_at = $3,
          is_verified = FALSE,
          updated_at = CURRENT_TIMESTAMP
      `;
      
      await this.pool.query(query, [phoneNumber, otp, expiresAt]);

      // Send OTP via WhatsApp Blue Tick API
      const success = await this.sendWhatsAppOTP(phoneNumber, otp);
      
      if (success) {
        return {
          success: true,
          message: 'OTP sent successfully via WhatsApp!'
        };
      } else {
        return {
          success: false,
          message: 'Failed to send OTP. Please try again.'
        };
      }
    } catch (error) {
      console.error('Error sending OTP:', error);
      return {
        success: false,
        message: 'An error occurred while sending OTP. Please try again.'
      };
    }
  }

  public async verifyOTP(phoneNumber: string, otp: string): Promise<{ success: boolean; message: string }> {
    try {
      const query = `
        SELECT otp, otp_expires_at
        FROM auth_users
        WHERE phone_number = $1
      `;
      
      const result = await this.pool.query(query, [phoneNumber]);
      
      if (result.rows.length === 0) {
        return {
          success: false,
          message: 'No OTP found for this phone number. Please request a new OTP.'
        };
      }

      const userData = result.rows[0];
      
      // Check if OTP has expired
      if (new Date() > new Date(userData.otp_expires_at)) {
        return {
          success: false,
          message: 'OTP has expired. Please request a new one.'
        };
      }

      // Verify OTP
      if (userData.otp !== otp) {
        return {
          success: false,
          message: 'Invalid OTP. Please try again.'
        };
      }

      // Mark as verified
      const updateQuery = `
        UPDATE auth_users
        SET is_verified = TRUE, updated_at = CURRENT_TIMESTAMP
        WHERE phone_number = $1
      `;
      
      await this.pool.query(updateQuery, [phoneNumber]);

      return {
        success: true,
        message: 'Phone number verified successfully!'
      };
    } catch (error) {
      console.error('Error verifying OTP:', error);
      return {
        success: false,
        message: 'An error occurred while verifying OTP. Please try again.'
      };
    }
  }

  public async checkAuthentication(phoneNumber: string): Promise<{ authenticated: boolean }> {
    try {
      const query = `
        SELECT is_verified
        FROM auth_users
        WHERE phone_number = $1
      `;
      
      const result = await this.pool.query(query, [phoneNumber]);
      
      if (result.rows.length === 0) {
        return { authenticated: false };
      }

      return { authenticated: result.rows[0].is_verified };
    } catch (error) {
      console.error('Error checking authentication:', error);
      return { authenticated: false };
    }
  }

  public async getAllUsers(): Promise<AuthUser[]> {
    try {
      const query = `
        SELECT * FROM auth_users
        ORDER BY created_at DESC
      `;
      
      const result = await this.pool.query(query);
      return result.rows;
    } catch (error) {
      console.error('Error fetching users:', error);
      return [];
    }
  }

  public async deleteUser(phoneNumber: string): Promise<{ success: boolean; message: string }> {
    try {
      const query = `
        DELETE FROM auth_users
        WHERE phone_number = $1
      `;
      
      const result = await this.pool.query(query, [phoneNumber]);
      
      if (result.rowCount === 0) {
        return {
          success: false,
          message: 'User not found.'
        };
      }

      return {
        success: true,
        message: 'User deleted successfully.'
      };
    } catch (error) {
      console.error('Error deleting user:', error);
      return {
        success: false,
        message: 'An error occurred while deleting user.'
      };
    }
  }

  private async sendWhatsAppOTP(phoneNumber: string, otp: string): Promise<boolean> {
    try {
      // Import form-data dynamically
      const FormData = (await import('form-data')).default;
      const fetch = (await import('node-fetch')).default;

      const formData = new FormData();
      formData.append('userid', 'Maninfinwa');
      formData.append('apikey', '43880477afc831236063dbad1c74097417b28f4b');
      formData.append('mobile', phoneNumber);
      formData.append('message', `Your Maninfini verification code is: ${otp}. This code will expire in 5 minutes.`);

      const response = await fetch('https://api.bluetick.ai/api/v1/whatsapp/send-message', {
        method: 'POST',
        body: formData
      });

      const result = await response.json();
      
      if (response.ok) {
        console.log('WhatsApp OTP sent successfully:', result);
        return true;
      } else {
        console.error('Failed to send WhatsApp OTP:', result);
        return false;
      }
    } catch (error) {
      console.error('Error sending WhatsApp OTP:', error);
      return false;
    }
  }

  private validatePhoneNumber(phoneNumber: string): boolean {
    // Remove any non-digit characters
    const cleanNumber = phoneNumber.replace(/\D/g, '');
    
    // Check if it's a valid Indian mobile number (10 digits starting with 6-9)
    return /^[6-9]\d{9}$/.test(cleanNumber);
  }

  public async close(): Promise<void> {
    await this.pool.end();
  }
}
