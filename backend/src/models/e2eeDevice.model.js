import mongoose from "mongoose";

const e2eeDeviceSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
    index: true
  },
  deviceId: {
    type: Number,
    required: true,
    min: 1,
    max: 5
  },
  deviceTokenHash: {
    type: String,
    required: true,
    index: true
  },
  registrationId: {
    type: Number,
    default: null
  },
  deviceType: {
    type: String,
    enum: ["mobile", "desktop", "tablet", "web"],
    default: "web"
  },
  deviceName: {
    type: String,
    default:
    "Web browser"
  },
  identity: {
    type: mongoose.Schema.Types.Mixed,
    default: null
  },
  registered: {
    type: Boolean,
    default: true
  },
  enabled: {
    type: Boolean,
    default: true
  },
  revokedAt: {
    type: Date,
    default: null
  },
  lastSeenAt: {
    type: Date,
    default: null
  },
}, { timestamps: true });

e2eeDeviceSchema.index({ userId: 1, deviceId: 1 }, { unique: true });
e2eeDeviceSchema.index({ userId: 1, deviceTokenHash: 1 }, { unique: true });

export default mongoose.model("E2EEDevice", e2eeDeviceSchema);
