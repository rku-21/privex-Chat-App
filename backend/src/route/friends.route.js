import express from "express";
import { protectRoute } from "../middleware/auth.protectRoute.js";
import {
	getAllrequests,
	getAllsendRequest,
	getAllfriends,
	friendRequestSend,
	removeRequest,
	friendRejected,
	friendRequestAccept,
} from "../controllers/friends.contorller.js";

const router = express.Router();
router.use(protectRoute)

// Keep static routes first and dynamic routes later.
router.get("/requests", getAllrequests);
router.get("/send" , getAllsendRequest);
router.get("/", getAllfriends);
router.post("/send/:id",  friendRequestSend);
router.delete("/cancel/:id", removeRequest);
router.delete("/remove/:id", friendRejected);
router.post("/accept/:id", friendRequestAccept);

export default router;