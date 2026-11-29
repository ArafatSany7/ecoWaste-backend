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
	const payload = {
		firstName: raw.firstName?.trim() || undefined,
		lastName: raw.lastName?.trim() || undefined,
		phone: raw.phone?.trim() || undefined,
		defaultAddress: raw.defaultAddress?.trim() || undefined,
	};
	const data = {
		...(payload.firstName ? { firstName: payload.firstName } : {}),
		...(payload.lastName ? { lastName: payload.lastName } : {}),
		...(payload.phone ? { phone: payload.phone } : {}),
	};

	if (role === "CITIZEN") {
		const address = payload.defaultAddress
			? { defaultAddress: payload.defaultAddress }
			: {};
		await prisma.citizenProfile.upsert({
			where: { userId },
			update: { ...data, ...address },
			create: {
				userId,
				firstName: payload.firstName ?? "",
				lastName: payload.lastName ?? "",
				phone: payload.phone ?? "",
				defaultAddress: payload.defaultAddress ?? "",
			},
		});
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
	if (avatarUrl && !UploadService.isAvatarUrl(avatarUrl)) {
		throw new AppError(400, "Profile photos must be uploaded through EcoWaste");
	}
	await prisma.user.update({ where: { id: userId }, data: { avatarUrl } });
	return getMyProfile(userId);
};

export const UserService = { getMyProfile, updateMyProfile, updateMyAvatar };
