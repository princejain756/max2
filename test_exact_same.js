const https = require('https');
const { URLSearchParams } = require('url');

async function testExactSameCall() {
  console.log('🧪 Testing with exact same parameters as Electron app...');
  
  const apiKey = '43880477afc831236063dbad1c74097417b28f4b';
  const userId = 'Maninfinwa';
  const wabaNumber = '8310516955'; // Corrected: without +91 prefix
  const testPhone = '918005634678';
  
  // Generate a test OTP like the app does
  const otp = Math.floor(100000 + Math.random() * 900000).toString();
  const testMessage = `🔐 Your Dyad verification code is: ${otp}\n\nThis code will expire in 5 minutes. Do not share this code with anyone for your security.\n\n- Dyad Team`;

  try {
    const params = new URLSearchParams();
    params.append('userid', userId);
    params.append('msg', testMessage);
    params.append('wabaNumber', wabaNumber);
    params.append('mobile', testPhone);
    params.append('sendMethod', 'quick');
    params.append('msgType', 'text');
    params.append('output', 'json');

    const postData = params.toString();

    console.log('📱 Message content:', testMessage);
    console.log('📱 Sending with exact same data as app:', {
      userid: userId,
      wabaNumber: wabaNumber,
      mobile: testPhone,
      sendMethod: 'quick',
      msgType: 'text',
      output: 'json'
    });

    const options = {
      hostname: 'theultimate.io',
      path: '/WAApi/send',
      method: 'POST',
      headers: {
        'apikey': apiKey,
        'Content-Type': 'application/x-www-form-urlencoded',
        'Content-Length': Buffer.byteLength(postData)
      }
    };

    const req = https.request(options, (res) => {
      console.log('📱 API Response Status:', res.statusCode);
      
      let data = '';
      res.on('data', (chunk) => {
        data += chunk;
      });
      
      res.on('end', () => {
        console.log('📱 API Response Body (raw):', data);
        
        try {
          const jsonResult = JSON.parse(data);
          console.log('📱 API Response Body (parsed):', jsonResult);
          console.log('📱 Transaction ID:', jsonResult.transactionId);
        } catch (e) {
          console.log('📱 Response is not valid JSON');
        }
      });
    });

    req.on('error', (error) => {
      console.error('❌ Error testing Blue Tick API:', error);
    });

    req.write(postData);
    req.end();

  } catch (error) {
    console.error('❌ Error testing Blue Tick API:', error);
  }
}

testExactSameCall();
