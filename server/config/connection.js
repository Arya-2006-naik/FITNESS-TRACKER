const mongoose = require("mongoose");

mongoose.set("strictQuery", false);

mongoose.connect(process.env.MONGODB_URI || "mongodb://localhost/fitness-tracker", {
  useNewUrlParser: true,
  useUnifiedTopology: true,
}, err => {
  if (err) {
    console.error('MongoDB connection error:', err.message);
    return;
  }
  console.log('Connected to MongoDB!')
}

);

module.exports = mongoose.connection;
