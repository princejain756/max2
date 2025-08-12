const https = require('https');

async function testSMSOTP() {
  console.log('📱 Testing SMS OTP using TextBelt API...');
  
  const phoneNumber = '8005634678'; // Your number
  let formattedPhone = phoneNumber.replace(/\D/g, '');
  
  // Format for Indian number
  if (formattedPhone.length === 10 && formattedPhone.match(/^[6-9]/)) {
    formattedPhone = `+91${formattedPhone}`;
  }
  
  const otp = '123456';
  const otpMessage = `Your Dyad verification code is: ${otp}. This code expires in 5 minutes. Do not share this code.`;
  
  console.log(`📱 Formatted phone: ${formattedPhone}`);
  console.log(`📨 Message: ${otpMessage}`);
  
  try {
    const postData = JSON.stringify({
      phone: formattedPhone,
      message: otpMessage,
      key: 'textbelt'
    });

    const options = {
      hostname: 'textbelt.com',
      path: '/text',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(postData)
      }
    };

    const result = await new Promise((resolve, reject) => {
      const req = https.request(options, (res) => {
        let data = '';
        res.on('data', (chunk) => { data += chunk; });
        
        res.on('end', () => {
          console.log(`📡 Response Status: ${res.statusCode}`);
          try {
            const result = JSON.parse(data);
            console.log(`� Response:`, result);
            resolve(result);
          } catch (e) {
            console.log(`❌ Invalid JSON: ${data}`);
            resolve({ error: 'Invalid JSON' });
          }
        });
      });

      req.on('error', (error) => {
        console.log(`❌ Request error: ${error.message}`);
        reject(error);
      });

      req.write(postData);
      req.end();
    });
    
    if (result.success === true) {
      console.log(`✅ SMS sent successfully!`);
      console.log(`📋 Text ID: ${result.textId}`);
      console.log(`📊 Quota remaining: ${result.quotaRemaining}`);
      console.log(`📱 Check your phone for SMS!`);
    } else {
      console.log(`❌ SMS failed: ${result.error}`);
      if (result.quotaRemaining !== undefined) {
        console.log(`📊 Quota remaining: ${result.quotaRemaining}`);
      }
    }

  } catch (error) {
    console.error(`❌ Error: ${error.message}`);
  }
}

testSMSOTP();
