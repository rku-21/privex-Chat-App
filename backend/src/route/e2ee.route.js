import express from "express";
import { protectRoute } from "../middleware/auth.protectRoute.js";
import {
  registerDevice,
  removeDevice,
  listDevices,
  provisionIdentity,
  getIdentity,
  uploadPreKeys,
  getPreKeyInventory,
  fetchPreKeyBundle,
  submitEnvelope,
  getPendingEnvelopes,
  markEnvelopeDelivered,
  clearStaleKemPreKeys,
  getMetadata,
  getUserDevices,
} from "../controllers/e2ee.controller.js";

const router = express.Router();
router.use(protectRoute);

router.get("/devices", listDevices);
router.get("/devices/:userId", getUserDevices);
router.post("/devices/register", registerDevice);
router.delete("/devices/:deviceId", removeDevice);
router.post("/identity/provision", provisionIdentity);
router.get("/identity/:userId", getIdentity);
router.post("/prekeys", uploadPreKeys);
router.get("/prekeys/inventory/:userId/:deviceId", getPreKeyInventory);
router.post("/prekeys/fetch", fetchPreKeyBundle);
router.post("/prekeys/clear-stale-kem", clearStaleKemPreKeys);
router.post("/envelopes", submitEnvelope);
router.get("/envelopes/pending/:deviceId", getPendingEnvelopes);
router.post("/envelopes/:envelopeId/delivered", markEnvelopeDelivered);
router.get("/metadata", getMetadata);

export default router;
