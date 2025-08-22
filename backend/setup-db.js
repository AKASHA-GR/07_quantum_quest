const fs = require('fs');
const path = require('path');

console.log('🔧 GitScribe Flow Database Setup');
console.log('================================');

// Check if .env file exists
const envPath = path.join(__dirname, '.env');
const envExists = fs.existsSync(envPath);

if (!envExists) {
    console.log('📝 Creating .env file...');
    
    const envContent = `# MongoDB Connection
# Option 1: MongoDB Atlas (Recommended)
# Sign up at https://www.mongodb.com/atlas and get your connection string
MONGODB_URI=mongodb+srv://username:password@cluster.mongodb.net/gitscribe?retryWrites=true&w=majority

# Option 2: Local MongoDB (if installed)
# MONGODB_URI=mongodb://127.0.0.1:27017/gitscribe

# Server Configuration
PORT=3001
NODE_ENV=development

# Frontend URL
FRONTEND_URL=http://localhost:8080

# JWT Secret (for future authentication)
JWT_SECRET=your-super-secret-jwt-key-change-this-in-production
`;

    fs.writeFileSync(envPath, envContent);
    console.log('✅ .env file created successfully!');
    console.log('');
    console.log('📋 Next steps:');
    console.log('1. Edit the .env file and replace the MONGODB_URI with your actual connection string');
    console.log('2. For MongoDB Atlas:');
    console.log('   - Go to https://www.mongodb.com/atlas');
    console.log('   - Create a free account');
    console.log('   - Create a new cluster');
    console.log('   - Get your connection string from the "Connect" button');
    console.log('   - Replace username:password with your actual credentials');
    console.log('3. For local MongoDB:');
    console.log('   - Install MongoDB Community Server');
    console.log('   - Start the MongoDB service');
    console.log('   - Use the local connection string');
    console.log('');
    console.log('🚀 After setting up the connection string, run: npm run dev');
} else {
    console.log('✅ .env file already exists');
    console.log('📝 Make sure your MONGODB_URI is correctly configured');
}

console.log('');
console.log('🔗 MongoDB Atlas Setup Guide:');
console.log('1. Visit: https://www.mongodb.com/atlas');
console.log('2. Create a free account');
console.log('3. Create a new cluster (free tier)');
console.log('4. Click "Connect" and choose "Connect your application"');
console.log('5. Copy the connection string and update your .env file');
console.log('6. Replace <password> with your database user password');
