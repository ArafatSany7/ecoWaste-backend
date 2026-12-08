import AppError from "../../errors/AppError";
import prisma from "../../lib/prisma";
import { UploadService } from "../upload/upload.service";

export interface UpdateProfilePayload {
	firstName?: string;
	lastName?: string;
	phone?: string;
	defaultAddress?: string;
}

const getMyProfile = async (userId: string) => {
	const user = await prisma.user.findUnique({
		where: { id: userId },
		include: {
			citizenProfile: true,
			collectorProfile: {
				include: { serviceZone: { select: { id: true, name: true } } },
			},
		},
	});

	if (!user || user.isDeleted) {
		throw new AppError(404, "User not found");
	}

	const citizen = user.citizenProfile;
	const collector = user.collectorProfile;
	const profile = citizen ?? collector;

	return {
		id: user.id,
		email: user.email,
		role: user.role,
		status: user.status,
		avatarUrl: user.avatarUrl,
		firstName: profile?.firstName ?? null,
		lastName: profile?.lastName ?? null,
		phone: profile?.phone || null,
		defaultAddress: citizen?.defaultAddress || null,
		zone: collector?.serviceZone ?? null,
		isAvailable: collector?.isAvailable ?? null,
		canEditProfile: user.role !== "ADMIN",
	};
};

const updateMyProfile = async (
	userId: string,
	role: string,
	raw: UpdateProfilePayload,
) => {
	// A missing key means "leave unchanged". An empty phone or address means
	// "clear it". Names can't be cleared (the validator rejects empty names).
	const firstName = raw.firstName?.trim() || undefined;
	const lastName = raw.lastName?.trim() || undefined;
	const phone = raw.phone?.trim();
	const defaultAddress = raw.defaultAddress?.trim();

	const data = {
		...(firstName !== undefined ? { firstName } : {}),
		...(lastName !== undefined ? { lastName } : {}),
		...(phone !== undefined ? { phone } : {}),
	};

	if (role === "CITIZEN") {
		const address = defaultAddress !== undefined ? { defaultAddress } : {};
		const exists = await prisma.citizenProfile.findUnique({
			where: { userId },
			select: { id: true },
		});
		if (exists) {
			await prisma.citizenProfile.update({
				where: { userId },
				data: { ...data, ...address },
			});
		} else {
			if (!firstName || !lastName) {
				throw new AppError(
					400,
					"Add your first and last name to set up your profile",
				);
			}
			await prisma.citizenProfile.create({
				data: {
					userId,
					firstName,
					lastName,
					phone: phone ?? "",
					defaultAddress: defaultAddress ?? "",
				},
			});
		}
	} else if (role === "COLLECTOR") {
		const exists = await prisma.collectorProfile.findUnique({
			where: { userId },
			select: { id: true },
		});
		if (!exists) {
			throw new AppError(404, "Collector profile not found");
		}
		await prisma.collectorProfile.update({ where: { userId }, data });
	} else {
		throw new AppError(400, "Admin accounts don't have a profile to edit");
	}

	return getMyProfile(userId);
};

const updateMyAvatar = async (userId: string, avatarUrl: string | null) => {
	if (avatarUrl && !UploadService.isOwnAvatarUrl(avatarUrl, userId)) {
		throw new AppError(400, "Profile photos must be uploaded through EcoWaste");
	}
	const previous = await prisma.user.findUnique({
		where: { id: userId },
		select: { avatarUrl: true },
	});
	await prisma.user.update({ where: { id: userId }, data: { avatarUrl } });
	await UploadService.removeOldAvatar(previous?.avatarUrl ?? null, avatarUrl);
	return getMyProfile(userId);
};

// Admin list: one flat row per account, newest first.
const getAllUsers = async () => {
	const users = await prisma.user.findMany({
		where: { isDeleted: false },
		orderBy: { createdAt: "desc" },
		include: {
			citizenProfile: true,
			collectorProfile: {
				include: { serviceZone: { select: { id: true, name: true } } },
			},
		},
	});

	return users.map((user) => {
		const profile = user.citizenProfile ?? user.collectorProfile;
		return {
			id: user.id,
			email: user.email,
			role: user.role,
			status: user.status,
			avatarUrl: user.avatarUrl,
			firstName: profile?.firstName ?? null,
			lastName: profile?.lastName ?? null,
			phone: profile?.phone || null,
			zone: user.collectorProfile?.serviceZone ?? null,
			createdAt: user.createdAt,
		};
	});
};

const updateUserStatus = async (
	adminId: string,
	targetId: string,
	status: "ACTIVE" | "BLOCKED",
	ipAddress?: string,
) => {
	if (adminId === targetId) {
		throw new AppError(400, "You can't change your own account status");
	}
	const target = await prisma.user.findUnique({
		where: { id: targetId },
		select: { role: true, status: true, isDeleted: true },
	});
	if (!target || target.isDeleted) {
		throw new AppError(404, "User not found");
	}
	if (target.role === "ADMIN") {
		throw new AppError(400, "Admin accounts can't be blocked here");
	}
	if (target.status === status) {
		return { id: targetId, status };
	}

	await prisma.$transaction([
		prisma.user.update({ where: { id: targetId }, data: { status } }),
		prisma.auditLog.create({
			data: {
				actorId: adminId,
				action: status === "BLOCKED" ? "BLOCK_USER" : "UNBLOCK_USER",
				entity: "User",
				entityId: targetId,
				previousValue: { status: target.status },
				newValue: { status },
				ipAddress: ipAddress || null,
			},
		}),
	]);
	return { id: targetId, status };
};

export const UserService = {
	getMyProfile,
	updateMyProfile,
	updateMyAvatar,
	getAllUsers,
	updateUserStatus,
};
