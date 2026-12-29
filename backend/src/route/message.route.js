import express from 'express';
import {protectRoute} from '../middleware/auth.protectRoute.js';
import {rateLimit} from "distrilimit";
import {getAllUsers,searchUsers,getMessagesBetweenUsers,sendMessges, getUserById, markMessagesAsRead,getUnreadMessages, getMessagesSkip,deleteMessageById} from '../controllers/message.controller.js';
const router= express.Router();
router.use(protectRoute);

router.use(rateLimit({
     strategy:"sliding-window-log",
     windowSizeMs:200,
     capacity:10,

     keyGenerator:(req)=>{
        return req.user._id;

     }
}))

router.get("/users", getAllUsers);
router.get("/search",  searchUsers); // Search with pagination

router.get("/unreadmessages",getUnreadMessages);
router.post("/send/:id",sendMessges);
router.get("/user/:id", getUserById);
 // get user by id
router.post("/:id/read", markMessagesAsRead);
router.get("/:id", getMessagesBetweenUsers);
router.get("/skip/:id",getMessagesSkip);
router.delete("/:id", deleteMessageById);
export default router;


