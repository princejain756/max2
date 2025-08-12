const https = require('https');
const { URLSearchParams } = require('url');

async function testBlueTickAPI() {
  console.log('🧪 Testing Blue Tick WhatsApp API...');
  
  const apiKey = '43880477afc831236063dbad1c74097417b28f4b';
  const userId = 'Maninfinwa';
  const wabaNumber = '918310516955';
  const testPhone = '918005634678'; // Your number with country code
  const testMessage = '🧪 Test OTP: 123456\n\nThis is a test message from Dyad authentication system.\n\n- Dyad Team';

  try {
    // Create form data
    const params = new URLSearchParams();
    params.append('userid', userId);
    params.append('msg', testMessage);
    params.append('wabaNumber', wabaNumber);
    params.append('mobile', testPhone);
    params.append('sendMethod', 'quick');
    params.append('msgType', 'text');
    params.append('output', 'json');

    const postData = params.toString();

    console.log('📱 Sending test message with data:', {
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
      console.log('📱 API Response Headers:', res.headers);
      
      let data = '';
      res.on('data', (chunk) => {
        data += chunk;
      });
      
      res.on('end', () => {
        console.log('📱 API Response Body (raw):', data);
        
        try {
          const jsonResult = JSON.parse(data);
          console.log('📱 API Response Body (parsed):', jsonResult);
        } catch (e) {
          console.log('📱 Response is not valid JSON');
        }

        if (res.statusCode === 200) {
          console.log('✅ Test API call successful!');
        } else {
          console.log('❌ Test API call failed');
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

testBlueTickAPI();
