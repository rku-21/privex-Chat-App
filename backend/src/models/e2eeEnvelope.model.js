import mongoose from "mongoose";

const e2eeEnvelopeSchema = new mongoose.Schema({
  chatId: {
    type: String,
    required: true,
    index: true
  },
  messageClientId: {
    type: String,
    default: null,
    index: true
  },
  targetUserId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
    index: true
  },
  targetDeviceId: {
    type: Number,
    required: true
  },
  senderUserId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
    index: true
  },
  senderDeviceId: {
    type: Number,
    required: true
  },
  ciphertext: {
    type: String,
    required: true
  },
  messageType: {
    type: String,
    required: true
  },
  deliveryClass: {
    type: String,
    required: true
  },
  contentKind: {
    type: String,
    default: "message"
  },
  timestamp: {
    type: Number,
    required: true
  },
  recipientRegistrationId: {
    type: Number,
    default: null
  },
  delivered: {
    type: Boolean,
    default: false,
    index: true
  },
  deliveredAt: {
    type: Date,
    default: null
  },
  expiresAt: {
    type: Date,
    default: null
  },
}, { timestamps: true });

e2eeEnvelopeSchema.index({ targetUserId: 1, targetDeviceId: 1, delivered: 1, createdAt: 1 });

export default mongoose.model("E2EEEnvelope", e2eeEnvelopeSchema);
