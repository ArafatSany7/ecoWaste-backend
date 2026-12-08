import { z } from "zod";

const optionalText = (min: number, max: number, label: string) =>
	z
		.string()
		.trim()
		.max(max, `${label} must be at most ${max} characters`)
		.refine(
			(v) => v === "" || v.length >= min,
			`${label} must be at least ${min} characters`,
		)
		.optional();

const updateProfileSchema = z.object({
	body: z
		.object({
			firstName: z
				.string()
				.trim()
				.min(1, "First name can't be empty")
				.max(50, "First name must be at most 50 characters")
				.optional(),
			lastName: z
				.string()
				.trim()
				.min(1, "Last name can't be empty")
				.max(50, "Last name must be at most 50 characters")
				.optional(),
			phone: z
				.string()
				.trim()
				.refine(
					(v) => v === "" || /^\+?[0-9\s-]{6,20}$/.test(v),
					"Enter a valid phone number",
				)
				.optional(),
			defaultAddress: optionalText(3, 200, "Address"),
		})
		.strict(),
});

const updateAvatarSchema = z.object({
	body: z.object({ avatarUrl: z.url().max(500).nullable() }).strict(),
});

const updateStatusSchema = z.object({
	body: z
		.object({
			status: z.enum(["ACTIVE", "BLOCKED"], {
				message: "Status must be ACTIVE or BLOCKED",
			}),
		})
		.strict(),
});

export const UserValidation = {
	updateProfileSchema,
	updateAvatarSchema,
	updateStatusSchema,
};
