import type { Request, Response } from "express";
import catchAsync from "../../utils/catchAsync";
import sendResponse from "../../utils/sendResponse";
import { UserService } from "./user.service";

const getMyProfile = catchAsync(async (req: Request, res: Response) => {
	const result = await UserService.getMyProfile(req.user.userId);
	res.setHeader("Cache-Control", "no-store");
	sendResponse(res, {
		statusCode: 200,
		success: true,
		message: "Profile retrieved successfully",
		data: result,
	});
});

const updateMyProfile = catchAsync(async (req: Request, res: Response) => {
	const result = await UserService.updateMyProfile(
		req.user.userId,
		req.user.role,
		req.body,
	);
	sendResponse(res, {
		statusCode: 200,
		success: true,
		message: "Profile updated successfully",
		data: result,
	});
});

const updateMyAvatar = catchAsync(async (req: Request, res: Response) => {
	const result = await UserService.updateMyAvatar(
		req.user.userId,
		req.body.avatarUrl,
	);
	sendResponse(res, {
		statusCode: 200,
		success: true,
		message: result.avatarUrl
			? "Profile photo updated"
			: "Profile photo removed",
		data: result,
	});
});

const getAllUsers = catchAsync(async (_req: Request, res: Response) => {
	const result = await UserService.getAllUsers();
	res.setHeader("Cache-Control", "no-store");
	sendResponse(res, {
		statusCode: 200,
		success: true,
		message: "Users retrieved successfully",
		data: result,
	});
});

const updateUserStatus = catchAsync(async (req: Request, res: Response) => {
	const result = await UserService.updateUserStatus(
		req.user.userId,
		String(req.params.id),
		req.body.status,
		req.ip,
	);
	sendResponse(res, {
		statusCode: 200,
		success: true,
		message: result.status === "BLOCKED" ? "User blocked" : "User unblocked",
		data: result,
	});
});

export const UserController = {
	getMyProfile,
	updateMyProfile,
	updateMyAvatar,
	getAllUsers,
	updateUserStatus,
};
