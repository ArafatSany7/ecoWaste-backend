import crypto from "node:crypto";
import config from "../../config";
import AppError from "../../errors/AppError";

export const PROOF_FOLDER = "ecowaste/proofs";
export const AVATAR_FOLDER = "ecowaste/avatars";

type SignedParams = Record<string, string | number | boolean>;

const cloudinaryCredentials = () => {
	const { cloud_name, api_key, api_secret } = config.cloudinary;
	if (!cloud_name || !api_key || !api_secret) {
		throw new AppError(503, "Photo upload isn't configured on the server");
	}
	return { cloud_name, api_key, api_secret };
};

// Cloudinary signs every param except file/api_key, sorted by name.
const sign = (params: SignedParams, apiSecret: string) => {
	const toSign = Object.keys(params)
		.sort()
		.map((k) => `${k}=${params[k]}`)
		.join("&");
	return crypto
		.createHash("sha1")
		.update(toSign + apiSecret)
		.digest("hex");
};

const createProofUploadSignature = () => {
	const { cloud_name, api_key, api_secret } = cloudinaryCredentials();
	const timestamp = Math.floor(Date.now() / 1000);
	const params = { folder: PROOF_FOLDER, timestamp };
	return {
		cloudName: cloud_name,
		apiKey: api_key,
		...params,
		signature: sign(params, api_secret),
	};
};

const avatarPublicId = (userId: string) => `${AVATAR_FOLDER}/${userId}`;

// Each user has one fixed avatar asset. A new upload replaces it, so old
// photos never pile up and nobody can sign an upload into another user's slot.
const createAvatarUploadSignature = (userId: string) => {
	const { cloud_name, api_key, api_secret } = cloudinaryCredentials();
	const timestamp = Math.floor(Date.now() / 1000);
	const params = {
		invalidate: true,
		overwrite: true,
		public_id: avatarPublicId(userId),
		timestamp,
	};
	return {
		cloudName: cloud_name,
		apiKey: api_key,
		publicId: params.public_id,
		overwrite: params.overwrite,
		invalidate: params.invalidate,
		timestamp,
		signature: sign(params, api_secret),
	};
};

// Returns the asset's public_id for an image hosted on this cloud, or null.
const cloudinaryPublicId = (url: string) => {
	const cloud = config.cloudinary.cloud_name;
	if (!cloud) return null;
	try {
		const u = new URL(url);
		const prefix = `/${cloud}/image/upload/`;
		if (
			u.protocol !== "https:" ||
			u.hostname !== "res.cloudinary.com" ||
			!u.pathname.startsWith(prefix)
		) {
			return null;
		}
		const rest = u.pathname
			.slice(prefix.length)
			.replace(/^v\d+\//, "")
			.replace(/\.[a-z0-9]+$/i, "");
		return rest ? decodeURIComponent(rest) : null;
	} catch {
		return null;
	}
};

const isProofPhotoUrl = (url: string) =>
	cloudinaryPublicId(url)?.startsWith(`${PROOF_FOLDER}/`) ?? false;

const isOwnAvatarUrl = (url: string, userId: string) =>
	cloudinaryPublicId(url) === avatarPublicId(userId);

// Best effort: a failed delete must not fail the user's request.
const destroyImage = async (publicId: string) => {
	try {
		const { cloud_name, api_key, api_secret } = cloudinaryCredentials();
		const timestamp = Math.floor(Date.now() / 1000);
		const params = { invalidate: true, public_id: publicId, timestamp };
		const body = new URLSearchParams({
			public_id: publicId,
			invalidate: "true",
			timestamp: String(timestamp),
			api_key,
			signature: sign(params, api_secret),
		});
		const res = await fetch(
			`https://api.cloudinary.com/v1_1/${cloud_name}/image/destroy`,
			{ method: "POST", body },
		);
		if (!res.ok) {
			console.error(
				`Cloudinary destroy failed for ${publicId}: HTTP ${res.status}`,
			);
		}
	} catch (err) {
		console.error(`Cloudinary destroy failed for ${publicId}`, err);
	}
};

// Deletes a previous avatar if it was ours and is no longer the current one.
const removeOldAvatar = async (
	previousUrl: string | null,
	currentUrl: string | null,
) => {
	if (!previousUrl) return;
	const previousId = cloudinaryPublicId(previousUrl);
	if (!previousId?.startsWith(`${AVATAR_FOLDER}/`)) return;
	if (currentUrl && cloudinaryPublicId(currentUrl) === previousId) return;
	await destroyImage(previousId);
};

export const UploadService = {
	createProofUploadSignature,
	createAvatarUploadSignature,
	isProofPhotoUrl,
	isOwnAvatarUrl,
	removeOldAvatar,
};
