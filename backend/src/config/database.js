const mongoose = require('mongoose');
const { config } = require('./env');

mongoose.set('strictQuery', true);

async function connectDatabase(uri = config.mongoUri, dbName = config.dbName) {
  await mongoose.connect(uri, { dbName, serverSelectionTimeoutMS: 15000 });
  return mongoose.connection;
}

async function disconnectDatabase() {
  await mongoose.disconnect();
}

module.exports = { connectDatabase, disconnectDatabase };
