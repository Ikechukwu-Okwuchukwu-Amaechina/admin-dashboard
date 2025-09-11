const mongoose = require('mongoose');

// Test MongoDB connection
async function testConnection() {
  try {
    const uri = process.env.MONGODB_URI || 'mongodb://localhost:27017/admin-dashboard';
    console.log('Attempting to connect to MongoDB at:', uri);
    
    await mongoose.connect(uri);
    console.log('✅ MongoDB connection successful!');
    
    // Test basic operations
    const collections = await mongoose.connection.db.listCollections().toArray();
    console.log('Available collections:', collections.map(c => c.name));
    
    await mongoose.disconnect();
    console.log('✅ MongoDB disconnection successful!');
    
  } catch (error) {
    console.error('❌ MongoDB connection failed:', error.message);
    console.log('\n📝 To fix this:');
    console.log('1. Make sure MongoDB is installed and running');
    console.log('2. Check if MongoDB service is started');
    console.log('3. Verify the MONGODB_URI in your .env file');
    console.log('4. For local development, try: mongod --dbpath ./data/db');
  }
}

if (require.main === module) {
  require('dotenv').config();
  testConnection();
}

module.exports = testConnection;
