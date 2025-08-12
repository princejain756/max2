import express from 'express';
import cors from 'cors';

interface AuthUser {
  id: number;
  phone_number: string;
  otp: string | null;
  otp_expires_at: Date | null;
  is_verified: boolean;
  created_at: Date;
  updated_at: Date;
}

export class AuthServer {
  private pool: any;
  private app: express.Application;
  private server: any;
  private static instance: AuthServer | null = null;

  private constructor() {
    this.app = express();
    this.setupMiddleware();
    this.setupRoutes();
    this.initializeDatabase();
  }

  public static getInstance(): AuthServer {
    if (!AuthServer.instance) {
      AuthServer.instance = new AuthServer();
    }
    return AuthServer.instance;
  }

  private async initializePostgreSQL() {
    try {
      const { Pool } = await import('pg');
      this.pool = new Pool({
        user: 'postgres',
        host: 'localhost',
        database: 'postgres',
        password: '1234',
        port: 5433,
      });
      console.log('PostgreSQL connection initialized');
    } catch (error) {
      console.error('Failed to initialize PostgreSQL:', error);
    }
  }

  private setupMiddleware() {
    this.app.use(cors());
    this.app.use(express.json());
  }

  private setupRoutes() {
    // Send OTP endpoint
    this.app.post('/api/auth/send-otp', async (req: any, res: any) => {
      try {
        // Ensure PostgreSQL connection is ready
        if (!this.pool) {
          await this.initializePostgreSQL();
        }
        
        const { phoneNumber } = req.body;
        
        if (!this.validatePhoneNumber(phoneNumber)) {
          return res.status(400).json({
            success: false,
            message: 'Invalid phone number format. Please enter a valid 10-digit number.'
          });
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
          res.json({
            success: true,
            message: 'OTP sent successfully via WhatsApp!'
          });
        } else {
          res.status(500).json({
            success: false,
            message: 'Failed to send OTP. Please try again.'
          });
        }
      } catch (error) {
        console.error('Error sending OTP:', error);
        res.status(500).json({
          success: false,
          message: 'An error occurred while sending OTP. Please try again.'
        });
      }
    });

    // Verify OTP endpoint
    this.app.post('/api/auth/verify-otp', async (req: any, res: any) => {
      try {
        // Ensure PostgreSQL connection is ready
        if (!this.pool) {
          await this.initializePostgreSQL();
        }
        
        const { phoneNumber, otp } = req.body;
        
        const query = `
          SELECT otp, otp_expires_at
          FROM auth_users
          WHERE phone_number = $1
        `;
        
        const result = await this.pool.query(query, [phoneNumber]);
        
        if (result.rows.length === 0) {
          return res.status(404).json({
            success: false,
            message: 'No OTP found for this phone number. Please request a new OTP.'
          });
        }

        const userData = result.rows[0];
        
        // Check if OTP has expired
        if (new Date() > new Date(userData.otp_expires_at)) {
          return res.status(400).json({
            success: false,
            message: 'OTP has expired. Please request a new one.'
          });
        }

        // Verify OTP
        if (userData.otp !== otp) {
          return res.status(400).json({
            success: false,
            message: 'Invalid OTP. Please try again.'
          });
        }

        // Mark as verified
        const updateQuery = `
          UPDATE auth_users
          SET is_verified = TRUE, updated_at = CURRENT_TIMESTAMP
          WHERE phone_number = $1
        `;
        
        await this.pool.query(updateQuery, [phoneNumber]);

        res.json({
          success: true,
          message: 'Phone number verified successfully!'
        });
      } catch (error) {
        console.error('Error verifying OTP:', error);
        res.status(500).json({
          success: false,
          message: 'An error occurred while verifying OTP. Please try again.'
        });
      }
    });

    // Check authentication endpoint
    this.app.get('/api/auth/check/:phoneNumber', async (req: any, res: any) => {
      try {
        // Ensure PostgreSQL connection is ready
        if (!this.pool) {
          await this.initializePostgreSQL();
        }
        
        const { phoneNumber } = req.params;
        
        const query = `
          SELECT is_verified
          FROM auth_users
          WHERE phone_number = $1
        `;
        
        const result = await this.pool.query(query, [phoneNumber]);
        
        if (result.rows.length === 0) {
          return res.json({ authenticated: false });
        }

        res.json({ authenticated: result.rows[0].is_verified });
      } catch (error) {
        console.error('Error checking authentication:', error);
        res.json({ authenticated: false });
      }
    });
  }

  private async initializeDatabase() {
    try {
      // Ensure PostgreSQL connection is ready
      if (!this.pool) {
        await this.initializePostgreSQL();
      }
      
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

  public async start(port: number = 3001): Promise<void> {
    // Initialize PostgreSQL connection first
    await this.initializePostgreSQL();
    
    return new Promise((resolve) => {
      this.server = this.app.listen(port, () => {
        console.log(`Auth server running on port ${port}`);
        resolve();
      });
    });
  }

  public async stop(): Promise<void> {
    return new Promise((resolve) => {
      if (this.server) {
        this.server.close(() => {
          console.log('Auth server stopped');
          resolve();
        });
      } else {
        resolve();
      }
    });
  }

  public async close(): Promise<void> {
    await this.stop();
    if (this.pool) {
      await this.pool.end();
    }
  }
}
