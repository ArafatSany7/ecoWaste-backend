import crypto from "node:crypto";
import config from "../../config";
import AppError from "../../errors/AppError";

export const PROOF_FOLDER = "ecowaste/proofs";
export const AVATAR_FOLDER = "ecowaste/avatars";

const createUploadSignature = (folder: string) => {
	const { cloud_name, api_key, api_secret } = config.cloudinary;
	if (!cloud_name || !api_key || !api_secret) {
		throw new AppError(503, "Photo upload isn't configured on the server");
	}
	const timestamp = Math.floor(Date.now() / 1000);
	const toSign = `folder=${folder}&timestamp=${timestamp}`;
	const signature = crypto
		.createHash("sha1")
		.update(toSign + api_secret)
		.digest("hex");
	return {
		cloudName: cloud_name,
		apiKey: api_key,
		folder,
		timestamp,
		signature,
	};
};

const isCloudinaryImageIn = (url: string, folder: string) => {
	const cloud = config.cloudinary.cloud_name;
	if (!cloud) return false;
	try {
		const u = new URL(url);
		return (
			u.protocol === "https:" &&
			u.hostname === "res.cloudinary.com" &&
			u.pathname.startsWith(`/${cloud}/image/upload/`) &&
			u.pathname.includes(`/${folder}/`)
		);
	} catch {
		return false;
	}
};

const createProofUploadSignature = () => createUploadSignature(PROOF_FOLDER);
const createAvatarUploadSignature = () => createUploadSignature(AVATAR_FOLDER);
const isProofPhotoUrl = (url: string) => isCloudinaryImageIn(url, PROOF_FOLDER);
const isAvatarUrl = (url: string) => isCloudinaryImageIn(url, AVATAR_FOLDER);

export const UploadService = {
	createProofUploadSignature,
	createAvatarUploadSignature,
	isProofPhotoUrl,
	isAvatarUrl,
};
