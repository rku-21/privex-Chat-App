import mongoose from "mongoose";

const messageSchema = new mongoose.Schema({
  chatId: {
    type: String,
    required: true,
    index: true
  },
  senderId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
  },
  text: {
    type: String,
    trim: true
  },
  encryptionKind: {
    type: String,
    enum: ["legacy", "e2ee"],
    default: "legacy",
    index: true,
  },
  e2ee: {
    protocolVersion: { type: Number, default: null },
    clientMessageId: { type: String, default: null, index: true },
    envelopes: {
      type: [{
        envelopeId: { type: String, default: null },
        targetUserId: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
        targetDeviceId: { type: Number },
        senderUserId: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
        senderDeviceId: { type: Number },
        ciphertext: { type: String },
        messageType: { type: String },
        deliveryClass: { type: String },
        timestamp: { type: Number },
      }],
      default: [],
    },
  },
  image: {
    type: String,
  },
  video: {
    type: String,
  },
  read: {
    type: Boolean,
    default: false,
  },
  status: {
    type: String,
    enum:["sent","delivered","seen"],
    default:"sent",
    index:true,
  }
}, { timestamps: true });


messageSchema.index({ chatId: 1, createdAt: -1 });
messageSchema.index({ chatId: 1, read: 1 });

const Message = mongoose.model("Message", messageSchema);

export default Message;
