const { Schema, model } = require("mongoose");

const OAuthTokenSchema = new Schema({
  user: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
  provider: { type: String, required: true },
  access_token: { type: String, required: true },
  refresh_token: { type: String },
  scope: { type: String },
  token_type: { type: String },
  expiry_date: { type: Date },
}, { timestamps: true });

OAuthTokenSchema.index({ user: 1, provider: 1 }, { unique: true });

module.exports = model("OAuthToken", OAuthTokenSchema);
