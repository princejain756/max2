const https = require('https');
const { URLSearchParams } = require('url');

async function testSimpleMessage() {
  console.log('🧪 Testing with simple message...');
  
  const apiKey = '43880477afc831236063dbad1c74097417b28f4b';
  const userId = 'Maninfinwa';
  const wabaNumber = '918310516955';
  const testPhone = '918005634678';
  
  // Very simple message without emojis or special formatting
  const simpleMessage = 'Hello! This is a test message from Dyad. Your code is 123456.';

  try {
    const params = new URLSearchParams();
    params.append('userid', userId);
    params.append('msg', simpleMessage);
    params.append('wabaNumber', wabaNumber);
    params.append('mobile', testPhone);
    params.append('sendMethod', 'quick');
    params.append('msgType', 'text');
    params.append('output', 'json');

    const postData = params.toString();

    console.log('📱 Simple message:', simpleMessage);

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
        console.log('📱 API Response:', data);
        
        try {
          const jsonResult = JSON.parse(data);
          console.log('📱 Transaction ID:', jsonResult.transactionId);
          console.log('📱 Status:', jsonResult.status);
          console.log('📱 Reason:', jsonResult.reason);
          
          if (jsonResult.status === 'success') {
            console.log('✅ API call successful! Check your WhatsApp now.');
            console.log('💡 If you still don\'t receive it, the issue is likely:');
            console.log('   1. WhatsApp Business number needs verification');
            console.log('   2. Message template needs approval'); 
            console.log('   3. Account setup with Blue Tick service');
          }
        } catch (e) {
          console.log('📱 Response is not valid JSON');
        }
      });
    });

    req.on('error', (error) => {
      console.error('❌ Error:', error);
    });

    req.write(postData);
    req.end();

  } catch (error) {
    console.error('❌ Error:', error);
  }
}

testSimpleMessage();
