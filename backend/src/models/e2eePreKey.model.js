import mongoose from "mongoose";

const e2eePreKeySchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
    index: true
  },
  deviceId: {
    type: Number,
    required: true,
    index: true
  },
  identityType: {
    type: String,
    enum: ["aci", "pni"],
    default: "aci"
  },
  type: {
    type: String,
    enum: ["ecPreKey", "ecSignedPreKey", "kemOneTimePreKey", "kemLastResortPreKey"],
    required: true,
  },
  keyId: {
    type: Number,
    required: true
  },
  publicKey: {
    type: String,
    required: true
  },
  signature: {
    type: String,
    default: null
  },
  consumed: {
    type: Boolean,
    default: false,
    index: true
  },
  consumedAt: {
    type: Date,
    default: null
  },
  expiresAt: {
    type: Date,
    default: null
  },
}, { timestamps: true });

e2eePreKeySchema.index(
  { userId: 1, deviceId: 1, identityType: 1, type: 1, keyId: 1 },
  { unique: true }
);

export default mongoose.model("E2EEPreKey", e2eePreKeySchema);
