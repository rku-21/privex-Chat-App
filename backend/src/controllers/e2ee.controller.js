import crypto from "crypto";
import mongoose from "mongoose";
import E2EEDevice from "../models/e2eeDevice.model.js";
import E2EEPreKey from "../models/e2eePreKey.model.js";
import E2EEEnvelope from "../models/e2eeEnvelope.model.js";
import Message from "../models/message.model.js";
import Friendship from "../models/friendShip.model.js";
import { io } from "../lib/socket.js";
import { getUserSockets } from "../lib/redisPresence.js";

const hashToken = (token) =>
  crypto.createHash("sha256").update(String(token)).digest("hex");

const isFriend = async (userId, otherUserId) =>
  !!await Friendship.findOne({
    $or: [
      { userId, friendId: otherUserId, status: "accepted" },
      { userId: otherUserId, friendId: userId, status: "accepted" },
    ],
  });

const canReadAccountKeys = async (userId, targetUserId) =>
  String(userId) === String(targetUserId) || isFriend(userId, targetUserId);

export const registerDevice = async (req, res) => {
  try {
    const { deviceToken, deviceName, deviceType } = req.body;
    if (!deviceToken || typeof deviceToken !== "string" || deviceToken.length < 24) {
      return res.status(400).json({ message: "Invalid device token" });
    }
    const userId = req.user._id;
    const tokenHash = hashToken(deviceToken);

    let device = await E2EEDevice.findOne({
      userId,
      deviceTokenHash : tokenHash,
      revokedAt : null,
    })

    if (device) {
      device.lastSeenAt = new Date();
      if (deviceName) device.deviceName = String(deviceName).slice(0, 80);
      if (deviceType) device.deviceType = deviceType;

      await device.save();

      return res.status(200).json({
        deviceId: device.deviceId,
        registered: true
      });
    }

    const usedIds = await E2EEDevice.find({ userId, revokedAt: null }).distinct("deviceId");
    const used = new Set(usedIds);
    let deviceId = 1;
    while (used.has(deviceId) && deviceId < 5) deviceId++;
    if (used.has(deviceId)) {
      return res.status(409).json({
        message: "Maximum of 5 E2EE devices reached"
      });
    }

    device = await E2EEDevice.create({
      userId,
      deviceId,
      deviceTokenHash: tokenHash,
      deviceName: deviceName ? String(deviceName).slice(0, 80) : "Web browser",
      deviceType: ["mobile", "desktop", "tablet", "web"].includes(deviceType) ? deviceType : "web",
      lastSeenAt: new Date(),
    });
    res.status(201).json({ deviceId: device.deviceId, registered: true });
  } catch (error) {
    console.error("E2EE device registration failed:", error);
    res.status(500).json({ message: "Failed to register E2EE device" });
  }
};

export const listDevices = async (req, res) => {
  const userId = req.user._id;

  const devices = await E2EEDevice.find({
    userId,
    revokedAt: null,
    registered: true
  }).select("deviceId deviceName deviceType registered enabled linked createdAt linkedAt lastSeenAt")
    .lean();

  const formattedDevices = devices.map((d)=> {
    return {...d,
      linked : d.deviceId !==1
    }
  })
  res.status(200).json({
    devices : formattedDevices
  })
};

export const getUserDevices = async (req, res) => {
  const targetUserId = req.params.userId;
  if (!mongoose.Types.ObjectId.isValid(targetUserId)) return res.status(400).json({
     message: "Invalid user ID"
    });

  if (!await canReadAccountKeys(req.user._id, targetUserId)) return res.status(403).json({
    message: "Devices are restricted to friends"
    });

  const devices = await E2EEDevice.find({
    userId: targetUserId,
    revokedAt: null,
    registered: true,
    enabled: true
  })
    .select("deviceId deviceName deviceType registered enabled linked createdAt linkedAt")
    .lean();

  const formattedDevices = devices.map((d)=> {
    return {...d,
         linked : devices.linked !==1
    }
  })
  res.status(200).json({
     devices : formattedDevices,
  });
};

export const removeDevice = async (req, res) => {
  const deviceId = Number(req.params.deviceId);

  if (!Number.isInteger(deviceId) || deviceId < 1 || deviceId > 5) {

    return res.status(400).json({
       message: "Invalid device ID"
    });
  }
  const device = await E2EEDevice.findOneAndUpdate(
    { userId: req.user._id, deviceId },
    { $set: { revokedAt: new Date(), enabled: false, registered: false } },
    { new: true }
  );
  if (!device) return res.status(404).json({
     message: "Device not found"
  });
  await E2EEPreKey.deleteMany({ userId: req.user._id, deviceId });
  await E2EEEnvelope.deleteMany({ targetUserId: req.user._id, targetDeviceId: deviceId });
  res.status(200).json({ removed: true, deviceId });
};

export const provisionIdentity = async (req, res) => {
  try {
    const { deviceId, identity } = req.body;
    if (!identity || !identity.version || !identity.x25519PublicKey || !identity.ed25519PublicKey) {
      return res.status(400).json({
        message: "Invalid identity"
      });
    }
    const device = await E2EEDevice.findOne({
      userId: req.user._id,
      deviceId: Number(deviceId),
      revokedAt: null,
    });
    if (!device) return res.status(404).json({
      message: "Device not found"
    });

    device.identity = identity;
    await device.save();
    res.status(200).json({ provisioned: true });
  } catch (error) {
    console.error("E2EE identity provisioning failed:", error);
    res.status(500).json({ message: "Failed to provision identity" });
  }
};

export const getIdentity = async (req, res) => {
  const targetUserId = req.params.userId;
  if (!mongoose.Types.ObjectId.isValid(targetUserId)) return res.status(400).json({
     message: "Invalid user ID"
  });

  if (!await canReadAccountKeys(req.user._id, targetUserId)) return res.status(403).json({
    message: "Prekeys are restricted to friends"
  });

  const devices = await E2EEDevice.find({
    userId: targetUserId,
    revokedAt: null,
    enabled: true
  });
  const formattedDevices = devices.filter((d)=> d.identity).map((d)=>{
    return {
      deviceId: d.deviceId,
      identity : d.identity,
    }
  })
  res.status(200).json({
    identities:formattedDevices,
  });
};

export const uploadPreKeys = async (req, res) => {
  try {
    const { deviceId, keys, identityType = "aci" } = req.body;
    if (!Array.isArray(keys) || keys.length > 500) {
      return res.status(400).json({
        message: "Invalid prekey batch"
      });
    }
    const device = await E2EEDevice.findOne({
      userId: req.user._id,
      deviceId: Number(deviceId),
      revokedAt: null,
    });
    if (!device) return res.status(404).json({
      message: "Device not found"
    });

    const supportedTypes = new Set([
      "ecPreKey",
      "ecSignedPreKey",
      "kemOneTimePreKey",
      "kemLastResortPreKey",
    ]);
    const operations = keys
      .filter((key) => supportedTypes.has(key.type))
      .map((key) => ({
        updateOne: {
          filter: {
            userId: req.user._id,
            deviceId: Number(deviceId),
            identityType,
            type: key.type,
            keyId: Number(key.keyId),
          },
          update: {
            $set: {
              publicKey: String(key.publicKey),
              signature: key.signature ? String(key.signature) : null,
              consumed: false,
              consumedAt: null,
            },
          },
          upsert: true,
        },
      }));
    if (operations.length) await E2EEPreKey.bulkWrite(operations);
    res.status(200).json({
      uploaded: keys.length
    });
  } catch (error) {
    console.error("E2EE prekey upload failed:", error);
    res.status(500).json({ message: "Failed to upload prekeys" });
  }
};

export const getPreKeyInventory = async (req, res) => {
  const targetUserId = req.params.userId;
  const deviceId = Number(req.params.deviceId);

  if (!mongoose.Types.ObjectId.isValid(targetUserId)) return res.status(400).json({
    message: "Invalid user ID"
  });

  const isOwnAccount = String(req.user._id) === String(targetUserId);

  if (!isOwnAccount && !await isFriend(req.user._id, targetUserId)) {
    return res.status(403).json({
      message:"Prekeys are restricted to friends"
    });
  }
  if (isOwnAccount) {
    const ownedDevice = await E2EEDevice.exists({
      userId: req.user._id,
      deviceId,
      revokedAt: null,
    });
    if (!ownedDevice) return res.status(404).json({
       message: "Device not found"
    });
  }
  const identityType = req.query.identityType || "aci";
  const ecSigned = await E2EEPreKey.findOne({
     userId: targetUserId,
     deviceId, identityType,
     type: "ecSignedPreKey"
  }).sort({ keyId: -1 });

  const kemLast = await E2EEPreKey.findOne({
     userId: targetUserId,
     deviceId, identityType,
     type: "kemLastResortPreKey"
  }).sort({ keyId: -1 });

  const ecCount = await E2EEPreKey.countDocuments({
    userId: targetUserId,
    deviceId, identityType,
    type: "ecPreKey",
    consumed: false
  });
  const kemCount = await E2EEPreKey.countDocuments({
    userId: targetUserId,
    deviceId, identityType,
    type: "kemOneTimePreKey",
    consumed: false
  });
  const metadata = (key) => key ? {
    keyId: key.keyId,
    createdAt: key.createdAt.getTime(),
    expiresAt: key.expiresAt ? key.expiresAt.getTime() : 0,
    publicKey: key.publicKey
  } : null;

  res.status(200).json({
    ecSignedPreKey: metadata(ecSigned),
    kemLastResortPreKey: metadata(kemLast),
    ecOneTimePreKeyCount: ecCount,
    kemOneTimePreKeyCount: kemCount,
  });
};

export const fetchPreKeyBundle = async (req, res) => {
  const { userId: targetUserId, deviceId, identityType = "aci" } = req.body;

  if (!mongoose.Types.ObjectId.isValid(targetUserId)) return res.status(400).json({
     message: "Invalid user ID"
  });
  if (!await canReadAccountKeys(req.user._id, targetUserId)) return res.status(403).json({
    message: "Prekeys are restricted to friends"
  });

  const device = await E2EEDevice.findOne({
    userId: targetUserId,
    deviceId: Number(deviceId),
    revokedAt: null,
    enabled: true
  });

  if (!device || !device.identity) return res.status(404).json({
    message: "Device or identity not found"
  });

  const signed = await E2EEPreKey.findOne({
    userId: targetUserId,
    deviceId: Number(deviceId),
    identityType,
    type: "ecSignedPreKey"
  }).sort({ keyId: -1 });

  if (!signed) return res.status(404).json({
    message: "Signed prekey not found"
  });

  const ecKey = await E2EEPreKey.findOneAndUpdate(
    { userId: targetUserId,
      deviceId: Number(deviceId),
      identityType,
      type: "ecPreKey",
      consumed: false
    },
    { $set: { consumed: true, consumedAt: new Date() } },
    { sort: { keyId: 1 }, new: true }
  );

  const kemKey = await E2EEPreKey.findOneAndUpdate(
    { userId: targetUserId,
      deviceId: Number(deviceId),
      identityType,
      type: "kemOneTimePreKey",
      consumed: false
    },
    { $set: { consumed: true, consumedAt: new Date() } },
    { sort: { keyId: 1 }, new: true }
  );
  const kemLast = await E2EEPreKey.findOne({
    userId: targetUserId,
    deviceId: Number(deviceId),
    identityType,
    type: "kemLastResortPreKey"
  }).sort({ keyId: -1 });

  res.status(200).json({
    registrationId: device.registrationId || 1,
    deviceId: device.deviceId,
    identity: device.identity,
    ecSignedPreKey: {
      keyId: signed.keyId,
      publicKey: signed.publicKey,
      signature: signed.signature,
    },
    ecOneTimePreKey: ecKey ? { keyId: ecKey.keyId, publicKey: ecKey.publicKey } : null,
    kemLastResortPreKey: kemLast ? { keyId: kemLast.keyId, publicKey: kemLast.publicKey, signature: kemLast.signature } : null,
    kemOneTimePreKey: kemKey ? { keyId: kemKey.keyId, publicKey: kemKey.publicKey, signature: kemKey.signature } : null,
  });
};

export const clearStaleKemPreKeys = async (req, res) => {
  const { deviceId } = req.body;

  const device = await E2EEDevice.findOne({
    userId: req.user._id,
    deviceId: Number(deviceId),
    revokedAt: null
  });

  if (!device) return res.status(404).json({
    message: "Device not found"
  });

  const result = await E2EEPreKey.deleteMany({
    userId: req.user._id,
    deviceId: Number(deviceId),
    type: "kemOneTimePreKey",
    consumed: false
  });

  res.status(200).json({ cleared: result.deletedCount });
};

export const submitEnvelope = async (req, res) => {
  const envelope = req.body;

  if (!envelope || typeof envelope !== "object") return res.status(400).json({
    message: "Invalid envelope"
  });

  if (!mongoose.Types.ObjectId.isValid(envelope.targetUserId) || !mongoose.Types.ObjectId.isValid(envelope.senderUserId)) {
    return res.status(400).json({
      message: "Invalid envelope identities"
    });
  }
  if (String(envelope.senderUserId) !== String(req.user._id)) {
    return res.status(403).json({
      message: "Cannot submit an envelope for another sender"
    });
  }
  if (!Number.isInteger(envelope.targetDeviceId) || !Number.isInteger(envelope.senderDeviceId)) {
    return res.status(400).json({
      message: "Invalid device ID"
    });
  }
  if (typeof envelope.ciphertext !== "string" || envelope.ciphertext.length > 200000) {
    return res.status(400).json({
      message: "Invalid ciphertext"
    });
  }

  const senderDevice = await E2EEDevice.findOne({
    userId: req.user._id,
    deviceId: envelope.senderDeviceId,
    revokedAt: null
  });

  if (!senderDevice) return res.status(403).json({
    message: "Sender device is not registered"
  });
  if (!await isFriend(req.user._id, envelope.targetUserId)) return res.status(403).json({
    message: "Encrypted messages are restricted to friends"
  });

  const targetDevice = await E2EEDevice.findOne({
    userId: envelope.targetUserId,
    deviceId: envelope.targetDeviceId,
    revokedAt: null,
    enabled: true
  });
  if (!targetDevice) return res.status(404).json({
    message: "Target device not found"
  });

  const chatId = [String(req.user._id), String(envelope.targetUserId)].sort().join("_");
  const envelopeId = crypto.randomUUID();
  let record = await E2EEEnvelope.create({
    chatId,
    messageClientId: envelope.clientMessageId || null,
    targetUserId: envelope.targetUserId,
    targetDeviceId: envelope.targetDeviceId,
    senderUserId: req.user._id,
    senderDeviceId: envelope.senderDeviceId,
    ciphertext: envelope.ciphertext,
    messageType: envelope.messageType,
    deliveryClass: envelope.deliveryClass,
    contentKind: envelope.contentKind || "message",
    timestamp: envelope.timestamp,
    recipientRegistrationId: envelope.recipientRegistrationId || null,
  });

  const messageEnvelope = {
    envelopeId: record._id.toString(),
    targetUserId: envelope.targetUserId,
    targetDeviceId: envelope.targetDeviceId,
    senderUserId: req.user._id,
    senderDeviceId: envelope.senderDeviceId,
    ciphertext: envelope.ciphertext,
    messageType: envelope.messageType,
    deliveryClass: envelope.deliveryClass,
    timestamp: envelope.timestamp,
  };

  if (envelope.clientMessageId) {
    await Message.updateOne(
      { "e2ee.clientMessageId": envelope.clientMessageId },
      { $set: { status: "sent" }, $push: { "e2ee.envelopes": messageEnvelope } },
      { upsert: false }
    );
  }
  const existing = envelope.clientMessageId
    ? await Message.findOne({ "e2ee.clientMessageId": envelope.clientMessageId })
    : null;
  if (!existing) {
    await Message.create({
      chatId,
      senderId: req.user._id,
      encryptionKind: "e2ee",
      e2ee: {
        protocolVersion: 15,
        clientMessageId: envelope.clientMessageId || envelopeId,
        envelopes: [messageEnvelope],
      },
      status: "sent",
    });
  }

  const socketEnvelope = { ...envelope, id: record._id.toString(), serverTimestamp: record.createdAt.getTime() };
  const targetSocketIds = await getUserSockets(envelope.targetUserId);
  for (const socketId of targetSocketIds) io.to(socketId).emit("e2ee-envelope", socketEnvelope);

  res.status(201).json({
    messageId: record._id.toString(),
    serverTimestamp: record.createdAt.getTime(),
    duplicate: false,
  });
};

export const getPendingEnvelopes = async (req, res) => {
  const deviceId = Number(req.params.deviceId);

  const device = await E2EEDevice.findOne({
    userId: req.user._id,
    deviceId,
    revokedAt: null,
    enabled: true
  });

  if (!device) return res.status(404).json({
    message: "Device not found"
  });

  const pending = await E2EEEnvelope.find({
    targetUserId: req.user._id,
    targetDeviceId: deviceId,
    delivered: false,
  }).sort({ createdAt: 1 }).limit(200);

  res.status(200).json({
    envelopes: pending.map((record) => ({
      id: record._id.toString(),
      targetUserId: record.targetUserId.toString(),
      targetDeviceId: record.targetDeviceId,
      senderUserId: record.senderUserId.toString(),
      senderDeviceId: record.senderDeviceId,
      ciphertext: record.ciphertext,
      messageType: record.messageType,
      deliveryClass: record.deliveryClass,
      contentKind: record.contentKind,
      timestamp: record.timestamp,
      recipientRegistrationId: record.recipientRegistrationId,
      serverTimestamp: record.createdAt.getTime(),
    })),
  });
};

export const markEnvelopeDelivered = async (req, res) => {
  const envelopeId = req.params.envelopeId;

  if (!mongoose.Types.ObjectId.isValid(envelopeId)) {
    return res.status(400).json({
      message: "Invalid envelope ID"
    });
  }
  const envelope = await E2EEEnvelope.findOneAndUpdate(
    { _id: envelopeId, targetUserId: req.user._id },
    { $set: { delivered: true,
      deliveredAt: new Date(),
      expiresAt: new Date(Date.now() + 86400000)
    } },
    { new: true }
  );
  if (!envelope) return res.status(404).json({
    message: "Envelope not found"
  });
  res.status(200).json({ marked: true });
};

export const getMetadata = async (req, res) => {
  res.status(200).json({
    protocolVersion: 15,
    maxEnvelopeBytes: 200000,
    maxDevicesPerUser: 5,
  });
};
