import fs from 'fs';
import path from 'path';
import express from 'express';
import cors from 'cors';
// Electron types are not needed here; avoid importing 'electron' to satisfy TS in bundler mode
import { AuthenticationService } from './AuthenticationService';

export class AuthServer {
  private app: express.Application;
  private server: any;
  private authService: AuthenticationService;
  private static instance: AuthServer | null = null;

  private constructor() {
    this.app = express();
    this.authService = AuthenticationService.getInstance();
    this.setupMiddleware();
    this.setupRoutes();
  }

  public static getInstance(): AuthServer {
    if (!AuthServer.instance) {
      AuthServer.instance = new AuthServer();
    }
    return AuthServer.instance;
  }

  private setupMiddleware() {
    this.app.use(cors());
    this.app.use(express.json());
  }

  private setupRoutes() {
    // Send OTP endpoint
    this.app.post('/api/auth/send-otp', async (req: any, res: any) => {
      try {
        const { phoneNumber, name } = req.body;
        
        if (!phoneNumber || !name) {
          return res.status(400).json({
            success: false,
            message: 'Phone number and name are required.'
          });
        }

        const result = await this.authService.sendOtp({ phoneNumber, name });
        
        if (result.success) {
          res.json(result);
        } else {
          res.status(400).json(result);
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
        const { phoneNumber, otp } = req.body;
        
        if (!phoneNumber || !otp) {
          return res.status(400).json({
            success: false,
            message: 'Phone number and OTP are required.'
          });
        }

        const result = await this.authService.verifyOtp({ phoneNumber, otp });
        
        if (result.success) {
          res.json(result);
        } else {
          res.status(400).json(result);
        }
      } catch (error) {
        console.error('Error verifying OTP:', error);
        res.status(500).json({
          success: false,
          message: 'An error occurred while verifying OTP. Please try again.'
        });
      }
    });

    // Validate session endpoint
    this.app.post('/api/auth/validate-session', async (req: any, res: any) => {
      try {
        const { sessionToken } = req.body;
        
        if (!sessionToken) {
          return res.status(400).json({
            success: false,
            message: 'Session token is required.'
          });
        }

        const user = await this.authService.validateSession(sessionToken);
        
        if (user) {
          res.json({ success: true, user });
        } else {
          res.status(401).json({ success: false, message: 'Invalid session' });
        }
      } catch (error) {
        console.error('Error validating session:', error);
        res.status(500).json({
          success: false,
          message: 'An error occurred while validating session.'
        });
      }
    });

    // Logout endpoint
    this.app.post('/api/auth/logout', async (req: any, res: any) => {
      try {
        const { sessionToken } = req.body;
        
        if (!sessionToken) {
          return res.status(400).json({
            success: false,
            message: 'Session token is required.'
          });
        }

        const success = await this.authService.logout(sessionToken);
        
        res.json({ success });
      } catch (error) {
        console.error('Error during logout:', error);
        res.status(500).json({
          success: false,
          message: 'An error occurred during logout.'
        });
      }
    });

    // Check website creation limit
    this.app.post('/api/auth/can-create-website', async (req: any, res: any) => {
      try {
        const { userId } = req.body;
        
        if (!userId) {
          return res.status(400).json({
            success: false,
            message: 'User ID is required.'
          });
        }

        const canCreate = await this.authService.canCreateWebsite(userId);
        
        res.json({ success: true, canCreate });
      } catch (error) {
        console.error('Error checking website creation limit:', error);
        res.status(500).json({
          success: false,
          message: 'An error occurred while checking website creation limit.'
        });
      }
    });

    // Increment website count
    this.app.post('/api/auth/increment-website-count', async (req: any, res: any) => {
      try {
        const { userId } = req.body;
        
        if (!userId) {
          return res.status(400).json({
            success: false,
            message: 'User ID is required.'
          });
        }

        const success = await this.authService.incrementWebsiteCount(userId);
        
        res.json({ success });
      } catch (error) {
        console.error('Error incrementing website count:', error);
        res.status(500).json({
          success: false,
          message: 'An error occurred while incrementing website count.'
        });
      }
    });

    // Cleanup expired sessions (maintenance endpoint)
    this.app.post('/api/auth/cleanup', async (req: any, res: any) => {
      try {
        await this.authService.cleanupExpiredSessions();
        res.json({ success: true, message: 'Cleanup completed' });
      } catch (error) {
        console.error('Error during cleanup:', error);
        res.status(500).json({
          success: false,
          message: 'An error occurred during cleanup.'
        });
      }
    });

    // Health check endpoint
    this.app.get('/api/auth/health', (req: any, res: any) => {
      res.json({ 
        status: 'healthy', 
        service: 'Dyad Authentication Service',
        timestamp: new Date().toISOString()
      });
    });
  }

  public async start(port: number = 3001): Promise<void> {
    return new Promise((resolve) => {
      this.server = this.app.listen(port, () => {
        console.log(`Dyad Authentication server running on port ${port}`);
        resolve();
      });
    });
  }

  public async stop(): Promise<void> {
    return new Promise((resolve) => {
      if (this.server) {
        this.server.close(() => {
          console.log('Dyad Authentication server stopped');
          resolve();
        });
      } else {
        resolve();
      }
    });
  }

  public async close(): Promise<void> {
    await this.stop();
  }
}
