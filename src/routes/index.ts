import { Router } from "express";
import {
  adminUserRouter,
  authTokenRouter,
  donorRouter,
  userRouter,
} from "../modules/identity/user.routes.ts";
import { donationRouter } from "../modules/donation/donation.routes.ts";
import { fundingRouter } from "../modules/funding/funding.routes.ts";
import { adminRouter } from "../modules/admin/admin.routes.ts";
import { chatRouter } from "../modules/chat/chat.routes.ts";

const router = Router();

router.use('/auth', authTokenRouter);
router.use('/users', userRouter);
router.use('/donors', donorRouter);
router.use('/donation-requests', donationRouter);
router.use('/fundings', fundingRouter);
router.use('/admin/users', adminUserRouter);
router.use('/admin', adminRouter);
router.use('/chats', chatRouter);

export default router;
