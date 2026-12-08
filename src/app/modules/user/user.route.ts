import express from "express";
import auth from "../../middlewares/auth";
import validateRequest from "../../middlewares/validateRequest";
import { UserController } from "./user.controller";
import { UserValidation } from "./user.validation";

const router = express.Router();

router.get(
	"/me",
	auth("CITIZEN", "COLLECTOR", "ADMIN"),
	UserController.getMyProfile,
);

router.patch(
	"/me",
	auth("CITIZEN", "COLLECTOR", "ADMIN"),
	validateRequest(UserValidation.updateProfileSchema),
	UserController.updateMyProfile,
);

router.patch(
	"/me/avatar",
	auth("CITIZEN", "COLLECTOR", "ADMIN"),
	validateRequest(UserValidation.updateAvatarSchema),
	UserController.updateMyAvatar,
);

router.get("/", auth("ADMIN"), UserController.getAllUsers);

router.patch(
	"/:id/status",
	auth("ADMIN"),
	validateRequest(UserValidation.updateStatusSchema),
	UserController.updateUserStatus,
);

export const UserRoutes = router;
